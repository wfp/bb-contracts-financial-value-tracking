pragma solidity ^0.6.1;
pragma experimental ABIEncoderV2;

import "../SafeMath.sol";
import "./TokensLib.sol";
import "../Ownable.sol";
import "./Errors.sol";


contract BuildingBlocksV2 is Ownable, TokensLib {
    // using TokensLib for *;
    using SafeMath for *;

    event TopUp(bytes32 indexed cluster_id, uint accounts_count);
    event Reclaimed(address indexed account, bytes32 indexed tx_id, uint value, string token_id);

    event AdjustedUp(address indexed original_sender, address indexed original_recipient, bytes32 indexed tx_id, uint _value, string _type);
    event AdjustedDown(address indexed original_sender, address indexed original_recipient, bytes32 indexed tx_id, uint _value, string _type);
    event Transfer(address indexed _from, address indexed _to, bytes32 indexed tx_id, uint _value, string _type);
    event TokenValidityUpdated(address indexed account, string token_id, bytes32 cluster_id, uint valid_from, uint valid_until);

    event MergedTokensByTx(address indexed account, string token_id, bytes32 indexed cluster_id, bytes32 indexed tx_id, uint total_merged);
    event MergedTokens(address indexed account, string token_id, bytes32 indexed cluster_id, bytes32 indexed tx_id, uint total_merged);
    event CleanedClusters(address indexed account, string token_id, uint clusters_count, uint total_cleaned);
    event ResetClusters(address indexed account, string token_id, uint clusters_count, uint total_cleared);

    event LockedAccount(address indexed account, uint valid_from, uint valid_until);
    event UnlockedAccount(address indexed account);

    event AddedAuthorised(address _account);
    event AddedBeneficiary(address _account);
    event AddedVendor(address _account);
    event RemovedAuthorised(address _account);
    event RemovedBeneficiary(address _account);
    event RemovedVendor(address _account);
    event UpdatedTransferValidity(TransferType transfer_type, bool validity);

    event Deprecated();

    /// Emitted when an admin freezes the contract
    event Frozen();
    /// Emitted when an admin unfreezes the contract
    event Unfrozen();

    /// Emitted when an admin enables/disables the accounts version checks
    event CheckingAccountsVersion();
    event IgnoringAccountsVersion();

    /// Different kinds of accounts
    /// Always keep `Other` first, since it will
    /// have a value of `0`, which is the default for
    /// non-existing account
    enum AccountKind {
        // Default value of an account (first field of the enum)
        Other,
        // Beneficiary ; can be set by admins, or is set on first top-up
        Beneficiary,
        // Vendor ; must be set by admin
        Vendor,
        // Authorised ; must be set by owner
        Authorised
    }

    /// Describes which transfers are considered valid
    enum TransferType {
        /// From Beneficiary to Vendor
        BeneficiaryToVendor,
        /// From Vendor to Beneficiary
        VendorToBeneficiary,
        /// From Beneficiary to Beneficiary
        BeneficiaryToBeneficiary,
        /// From Vendor to Vendor
        VendorToVendor
    }

    /// Representation of an account
    struct Account {
        /// The type of the account
        AccountKind kind;
        /// Mapping of a token-type to a Tokens list
        mapping (string => TokensLib.Tokens) tokens;
        /// Whether the account is time locked (default: false)
        bool time_locked;
        /// Date from which the account can be used (if `time_locked == true`)
        uint128 valid_from;
        /// Date until which the account can be used (if `time_locked == true`)
        uint128 valid_until;
        /// Control the version of the account (incrementing numbers starting at 0)
        uint version;
    }

    /// Representation of the contract's accounting
    struct LedgerAccounting {
        // Total number of tokens minted, during top-ups
        uint total_minted;
        // Total number of tokens reclaimed
        uint total_reclaimed;
        // Total number of tokens cleaned
        uint total_cleaned;
        // Total number of tokens reset
        uint total_reset;
    }

    /// When frozen, the contract cannot be used anymore
    bool public frozen;
    /// Mapping of all the existing accounts
    mapping (address => Account) internal _accounts;
    /// Mapping of all the tokens groups
    TokensLib.TokenGroups internal _token_groups;
    /// Contract deprecation
    bool internal _deprecated = false;
    /// Controls whether the accounts' version should be checked or not
    bool internal _check_accounts_version = false;
    /// Controls whether admins can add other admins
    bool internal _authorisation_restriced = false;
    /// Contract's accounting per token type
    mapping(string => LedgerAccounting) internal _accounting;
    /// Keep track of which transfers are valid
    mapping(uint => bool) internal _valid_transfers;

    /// Check whether the contract is currently active or not
    modifier only_active_contract() {
        require(!_deprecated, CustomErrors.ERROR_DEPRECATED_CONTRACT);
        require(!frozen, CustomErrors.ERROR_FROZEN_CONTRACT);
        _;
    }

    // Checks that the given account is of type `Other`
    modifier only_other(address account) {
        require(_accounts[account].kind == AccountKind.Other, CustomErrors.ERROR_ACCOUNT_NOT_OTHER);
        _;
    }

    // Checks that only authorised accounts can perform this action, or is the
    // contract owner
    modifier only_admin {
        require(isAdmin(msg.sender), CustomErrors.ERROR_NOT_ADMIN);
        _;
    }

    // Checks that the account is a beneficiary
    modifier only_beneficiary(address account) {
        require(isBeneficiary(account), CustomErrors.ERROR_ACCOUNT_NOT_BENEFICIARY);
        _;
    }

    // Checks that only vendor accounts can perform this action
    modifier only_vendor(address account) {
        require(isVendor(account), CustomErrors.ERROR_ACCOUNT_NOT_VENDOR);
        _;
    }

    /// Checks that the given account is whether unlocked, or
    /// valid at the current date
    modifier only_open_account(address account) {
        require(
            !_accounts[account].time_locked ||
            (_accounts[account].valid_from <= getTime() && getTime() <= _accounts[account].valid_until),
            CustomErrors.ERROR_ACCOUNT_LOCKED
        );
        _;
    }

    /// Checks that the given account version is valid (if the check is enabled)
    modifier only_valid_account(address account, uint version) {
        if (_check_accounts_version) {
            require(_accounts[account].version == version, CustomErrors.ERROR_INVALID_ACCOUNT_VERSION);
        }
        _;
    }

    /// Checks that the transfer is valid, according to the sender and recipient
    modifier only_valid_transfer(address sender, address recipient) {
        {
        AccountKind sender_kind = _accounts[sender].kind;
        AccountKind recipient_kind = _accounts[recipient].kind;
        // B -> B
        if ((sender_kind == AccountKind.Beneficiary) && (recipient_kind == AccountKind.Beneficiary)) {
            require(_valid_transfers[uint(TransferType.BeneficiaryToBeneficiary)], CustomErrors.ERROR_INVALID_TRANSFER);
        // B -> V
        } else if ((sender_kind == AccountKind.Beneficiary) && (recipient_kind == AccountKind.Vendor)) {
            require(_valid_transfers[uint(TransferType.BeneficiaryToVendor)], CustomErrors.ERROR_INVALID_TRANSFER);
        // V -> V
        } else if ((sender_kind == AccountKind.Vendor) && (recipient_kind == AccountKind.Vendor)) {
            require(_valid_transfers[uint(TransferType.VendorToVendor)], CustomErrors.ERROR_INVALID_TRANSFER);
        // V -> B
        } else if ((sender_kind == AccountKind.Vendor) && (recipient_kind == AccountKind.Beneficiary)) {
            require(_valid_transfers[uint(TransferType.VendorToBeneficiary)], CustomErrors.ERROR_INVALID_TRANSFER);
        } else {
            revert(CustomErrors.ERROR_INVALID_TRANSFER);
        }
        }
        _;
    }

    /*******************************/
    /********* CONSTRUCTOR *********/
    /*******************************/

    constructor() public {
        // Initially set the transfers from B to V as valid
        _valid_transfers[uint(TransferType.BeneficiaryToVendor)] = true;
    }

    /********************************/
    /********* VIEW METHODS *********/
    /********************************/

    /// Useful function returns the current time according to the node.
    function getTime() public virtual view returns(uint o_time) {
        /* solium-disable-next-line security/no-block-members */
        return block.timestamp;
    }

    /// Returns the total number of tokens minted and the total number of tokens reclaimed
    function getAccounting(string calldata token_id)
        external
        view
        returns (LedgerAccounting memory)
    {
        return _accounting[token_id];
    }

    /// Returns wheter the given account is _time_ locked or not
    function isAccountLocked(address account)
        external
        view
        returns (bool)
    {
        return _accounts[account].time_locked;
    }

    /// Returns whether the account is marked as Authorised or not
    function isAuthorised(address account) public view returns (bool) {
        return _accounts[account].kind == AccountKind.Authorised;
    }

    /// Returns whether the account is marked as Authorised or is the Owner
    function isAdmin(address account) public view returns (bool) {
        return isAuthorised(account) || account == getOwner();
    }

    /// Returns whether the account is marked as Beneficiary or not
    function isBeneficiary(address account) public view returns (bool) {
        return _accounts[account].kind == AccountKind.Beneficiary;
    }

    /// Returns whether the account is marked as Vendor or not
    function isVendor(address account) public view returns (bool) {
        return _accounts[account].kind == AccountKind.Vendor;
    }

    /// Returns whether admins can add other admins
    function isAuthorisationRestricted() external view returns (bool) {
        return _authorisation_restriced;
    }

    function isTransferValid(TransferType transfer_type) external view returns (bool) {
        return _valid_transfers[uint(transfer_type)];
    }

    /// Returns whether the contract is checking for the accounts' version
    function isCheckingAccountsVersion() external view returns(bool) {
        return _check_accounts_version;
    }

    /// Returns whether the contract is deprecated or not
    function isDeprecated() external view returns(bool) {
        return _deprecated;
    }

    /// Returns the total value of tokens (valid and expired)
    function getBalance(address account, string memory token_id)
        public
        view
        returns (uint)
    {
        // Return the account's balance *checking the expiry dates*
        return uint(_balance(account, token_id, _get_none_check()));
    }

    /// Returns the total value of valid tokens
    function getValidBalance(address account, string memory token_id)
        public
        view
        returns (uint)
    {
        // Return the account's balance *checking the expiry dates*
        return _balance(account, token_id, _get_validity_check());
    }

    /// Returns the account validity boundaries as the
    /// tupple (valid_from, valid_to)
    function getAccountValidity(address account)
        external
        view
        returns (uint, uint)
    {
        return (_accounts[account].valid_from, _accounts[account].valid_until);
    }

    /// Returns the current account's version
    function getAccountVersion(address account)
        external
        view
        returns (uint)
    {
        return _accounts[account].version;
    }

    /************************************/
    /********* SPENDING METHODS *********/
    /************************************/

    /// Spend a balance by iterating through the token clusters trying to order them
    /// by the given array of clusters ID (bytes32[])
    function spendBalance(
        address vendor,
        uint128 amount,
        string memory token_id,
        bytes32 tx_id,
        bytes32[] memory cluster_ids,
        uint account_version
    )
        public
        only_active_contract
        only_valid_transfer(msg.sender, vendor)
        only_open_account(msg.sender)
        only_valid_account(msg.sender, account_version)
        returns(bool)
    {
        {
        TokensLib.Tokens storage sender_tokens = _accounts[msg.sender].tokens[token_id];
        TokensLib.Tokens storage recipient_tokens = _accounts[vendor].tokens[token_id];

        TokensLib.TransferOptions memory transfer_options = _get_check_validity_transfer_options(amount, tx_id);

        TokensLib.partial_transfer_from(
            sender_tokens,
            recipient_tokens,
            _token_groups,
            transfer_options,
            cluster_ids
        );

        require(transfer_options.value == 0, CustomErrors.ERROR_NOT_ENOUGH_FUNDS);
        }
        _inc_account_version(msg.sender);
        _inc_account_version(vendor);

        emit Transfer(msg.sender, vendor, tx_id, amount, token_id);
        return true;
    }

    /// Reclaim the requested amount of tokens from the given list of
    /// cluster ids
    function reclaim(
        uint128 amount,
        string memory token_id,
        bytes32 tx_id,
        bytes32[] memory cluster_ids,
        uint account_version
    )
        public
        only_active_contract
        only_open_account(msg.sender)
        only_valid_account(msg.sender, account_version)
        returns (bool o_succcess)
    {
        {
        TokensLib.Tokens storage sender_tokens = _accounts[msg.sender].tokens[token_id];
        TokensLib.Tokens storage recipient_tokens = _accounts[address(0x0)].tokens[token_id];

        TokensLib.TransferOptions memory transfer_options = _get_no_check_transfer_options(amount, tx_id);

        TokensLib.partial_transfer_from(
            sender_tokens,
            recipient_tokens,
            _token_groups,
            transfer_options,
            cluster_ids
        );

        require(transfer_options.value == 0, CustomErrors.ERROR_NOT_ENOUGH_FUNDS);
        }
        _inc_account_version(msg.sender);
        _accounting[token_id].total_reclaimed = _accounting[token_id].total_reclaimed.add(amount);

        emit Reclaimed(msg.sender, tx_id, amount, token_id);
        return true;
    }

    /**************************************/
    /********* ADJUSTMENT METHODS *********/
    /**************************************/

    // Adjust Up a previous transaction, sending more funds from
    // the original sender's account to the recipient
    function adjustUp(
        address original_sender,
        address original_recipient,
        uint128 amount,
        string memory token_id,
        bytes32 tx_id,
        TokensLib.AdjustmentLookup memory lookup
    )
        public
        only_active_contract
    {
        /// Check that it is sent from an authorised account, or from the original sender of the transfer
        require(
            isAdmin(msg.sender) || msg.sender == original_sender,
            CustomErrors.ERROR_NOT_AUTHORISED
        );
        {
        TokensLib.Tokens storage sender_tokens = _accounts[original_sender].tokens[token_id];
        TokensLib.Tokens storage recipient_tokens = _accounts[original_recipient].tokens[token_id];

        TokensLib.TransferOptions memory transfer_options = _get_check_validity_transfer_options(amount, tx_id);

        TokensLib.adjust_up(
            sender_tokens,
            recipient_tokens,
            _token_groups,
            transfer_options,
            lookup
        );

        require(transfer_options.value == 0, CustomErrors.ERROR_NOT_ENOUGH_FUNDS);
        }
        _inc_account_version(original_sender);
        _inc_account_version(original_recipient);

        emit AdjustedUp(original_sender, original_recipient, tx_id, amount, token_id);
    }

    // Adjust Down a previous transaction, sending back some funds from
    // the original recipient's account back to the sender
    function adjustDown(
        address original_sender,
        address original_recipient,
        uint128 amount,
        string memory token_id,
        bytes32 tx_id,
        TokensLib.AdjustmentLookup memory lookup
    )
        public
        only_active_contract
    {
        /// Check that it is sent from an authorised account, or from the original recipient of the transfer
        require(
            isAdmin(msg.sender) || msg.sender == original_recipient,
            CustomErrors.ERROR_NOT_AUTHORISED
        );
        {
        TokensLib.Tokens storage sender_tokens = _accounts[original_sender].tokens[token_id];
        TokensLib.Tokens storage recipient_tokens = _accounts[original_recipient].tokens[token_id];

        TokensLib.TransferOptions memory transfer_options = _get_no_check_transfer_options(amount, tx_id);

        TokensLib.adjust_down(
            sender_tokens,
            recipient_tokens,
            transfer_options,
            lookup
        );

        require(transfer_options.value == 0, CustomErrors.ERROR_NOT_ENOUGH_FUNDS);
        }
        _inc_account_version(original_sender);
        _inc_account_version(original_recipient);

        emit AdjustedDown(original_sender, original_recipient, tx_id, amount, token_id);
    }

    /************************************/
    /********* CLEANING METHODS *********/
    /************************************/

    /// Clean the given list of Clusters, which should be found at the given
    /// indexes. `check_validity` can be used to enable cleaning expired tokens
    /// It emits an event for each cleaned Cluster
    function cleanClusters(
        address account,
        uint account_version,
        string memory token_id,
        bytes32[] memory cluster_ids,
        uint[] memory cluster_indexes,
        bool check_validity
    )
        public
        only_active_contract
        only_admin
        only_valid_account(account, account_version)
    {
        TokensLib.Tokens storage tokens = _accounts[account].tokens[token_id];
        // Ensure that the list of indexes and list of IDs have the same length
        require(cluster_ids.length == cluster_indexes.length, CustomErrors.ERROR_MIXED_ARRAY_LENGTHS);

        uint total = 0;
        uint clusters_len = tokens.cluster_ids.length;
        uint last_index;
        for (uint i = cluster_indexes.length; i > 0; i -= 1) {
            uint cluster_index = cluster_indexes[i - 1];
            bytes32 cluster_id = cluster_ids[i - 1];
            // Ensure that the given list of indexes is sorted ascending (skipping the first value)
            if (i < cluster_indexes.length) {
                require(cluster_index < last_index, CustomErrors.ERROR_UNSORTED_ARRAY);
            }
            // Ensure that the cluster index is valid
            require(cluster_index < clusters_len, CustomErrors.ERROR_INVALID_ARRAY_INDEX);
            // Ensure that the given index matches the given cluster ID
            require(tokens.cluster_ids[cluster_index] == cluster_id, CustomErrors.ERROR_INVALID_CLUSTER);
            // Clean the cluster and emit the event
            TokensLib.TokenCheck memory check = check_validity
                ? _get_validity_check()
                : _get_none_check();
            total += TokensLib.clean_cluster_at(tokens, _token_groups, check, cluster_index);
            last_index = cluster_index;
        }

        _inc_account_version(account);
        _accounting[token_id].total_cleaned = _accounting[token_id].total_cleaned.add(total);
        emit CleanedClusters(account, token_id, cluster_ids.length, total);
    }

    /// Remove all tokens from the given account for Clusters at the given
    /// indexes
    function resetClusters(
        address account,
        uint account_version,
        string memory token_id,
        bytes32[] memory cluster_ids,
        uint[] memory cluster_indexes
    )
        public
        only_active_contract
        only_admin
        only_valid_account(account, account_version)
    {
        TokensLib.Tokens storage tokens = _accounts[account].tokens[token_id];
        // Ensure that the list of indexes and list of IDs have the same length
        require(cluster_ids.length == cluster_indexes.length, CustomErrors.ERROR_MIXED_ARRAY_LENGTHS);

        uint total = 0;
        uint clusters_len = tokens.cluster_ids.length;
        uint last_index;
        for (uint i = cluster_indexes.length; i > 0; i -= 1) {
            uint cluster_index = cluster_indexes[i - 1];
            bytes32 cluster_id = cluster_ids[i - 1];
            // Ensure that the given list of indexes is sorted ascending (skipping the first value)
            if (i < cluster_indexes.length) {
                require(cluster_index < last_index, CustomErrors.ERROR_UNSORTED_ARRAY);
            }
            // Ensure that the cluster index is valid
            require(cluster_index < clusters_len, CustomErrors.ERROR_INVALID_ARRAY_INDEX);
            // Ensure that the given index matches the given cluster ID
            require(tokens.cluster_ids[cluster_index] == cluster_id, CustomErrors.ERROR_INVALID_CLUSTER);
            // Reset the cluster
            total += TokensLib.remove_cluster(tokens, cluster_index);
            last_index = cluster_index;
        }

        _inc_account_version(account);
        _accounting[token_id].total_reset = _accounting[token_id].total_reset.add(total);
        emit ResetClusters(account, token_id, cluster_ids.length, total);
    }

    /// Merges all the tokens of the given cluster, setting the tx_id as asked
    /// The expected Tx ID of each tokens should be provided in `tokens_tx_id`
    /// The token indexes list *must be* sorted!
    function mergeTokens(
        address account,
        uint account_version,
        string memory token_id,
        bytes32 cluster_id,
        bytes32 next_tx_id,
        uint[] memory tokens_indexes,
        bytes32[] memory tokens_tx_id
    )
        public
        only_active_contract
        only_admin
        only_valid_account(account, account_version)
    {
        TokensLib.Tokens storage tokens = _accounts[account].tokens[token_id];
        uint total_merged = TokensLib.merge_tokens(tokens, cluster_id, next_tx_id, tokens_indexes, tokens_tx_id);

        _inc_account_version(account);
        emit MergedTokens(account, token_id, cluster_id, next_tx_id, total_merged);
    }

    /**********************************/
    /********* TOP-UP METHODS *********/
    /**********************************/

    /// Top-up a list of accounts with the given
    /// token amounts
    /// Accounts should whether be all Vendors or
    /// all Beneficiary/Other
    function topUp(
        address[] memory accounts,
        uint128[] memory amounts,
        string memory token_id,
        uint128 valid_from,
        uint128 valid_until,
        bytes32 cluster_id,
        bytes memory metadata
    )
        public
        only_active_contract
        only_admin
    {
        require(accounts.length == amounts.length, CustomErrors.ERROR_MIXED_ARRAY_LENGTHS);
        // Add the Token Cluster if not already set
        if (!_token_groups.list[cluster_id].is_valid) {
            _token_groups.list[cluster_id] = TokensLib.TokenGroup({
                valid_from: valid_from,
                valid_until: valid_until,
                is_valid: true,
                metadata: metadata
            });
        }

        // Find which kind of top-up this is, to avoid mixing vendors and beneficiaries
        AccountKind topup_kind = AccountKind.Other;
        uint total_minted = 0;

        for (uint256 i = 0; i < accounts.length; i += 1) {
            address account = accounts[i];
            // Check that the account is whether a Vendor or a Beneficiary
            // Otherwise, it should be Other and will be converted to a Beneficiary
            AccountKind account_kind = _accounts[account].kind;
            if ((account_kind != AccountKind.Beneficiary) && (account_kind != AccountKind.Vendor)){
                require(account_kind == AccountKind.Other, CustomErrors.ERROR_ACCOUNT_INVALID_TYPE);
                account_kind = AccountKind.Beneficiary;
                _accounts[account].kind = AccountKind.Beneficiary;
            }
            // The first account type should define the type for the whole list
            // Note that here `account_kind` is always whether Beneficiary or Vendor
            if (i == 0) {
                topup_kind = account_kind;
            }
            // Ensure that all accounts in the list are of the same kind
            require(account_kind == topup_kind, CustomErrors.ERROR_MIXED_ACCOUNTS_TYPES);
            // Add the token to the account
            TokensLib.append(
                _accounts[account].tokens[token_id],
                cluster_id,
                TokensLib.Token({
                    balance: amounts[i],
                    tx_id: bytes32(0)
                })
            );
            _inc_account_version(account);
            total_minted = total_minted.add(amounts[i]);
        }

        _accounting[token_id].total_minted = _accounting[token_id].total_minted.add(total_minted);
        emit TopUp(cluster_id, accounts.length);
    }

    /****************************************/
    /**** MODIFICATIONS OF ACCOUNT KINDS ****/
    /****************************************/

    function addAuthorised(address account)
        external
        only_active_contract
        only_other(account)
    {
        if (_authorisation_restriced) {
            require(isOwner(), CustomErrors.ERROR_NOT_OWNER);
        } else {
            require(isAdmin(msg.sender), CustomErrors.ERROR_NOT_ADMIN);
        }
        _accounts[account].kind = AccountKind.Authorised;
        emit AddedAuthorised(account);
    }

    function removeAuthorised(address account)
        external
        only_active_contract
    {
        if (_authorisation_restriced) {
            require(isOwner(), CustomErrors.ERROR_NOT_OWNER);
        } else {
            require(isAdmin(msg.sender), CustomErrors.ERROR_NOT_ADMIN);
        }
        // Check that the account was Authorised
        require(isAuthorised(account), CustomErrors.ERROR_ACCOUNT_INVALID_TYPE);
        _accounts[account].kind = AccountKind.Other;
        emit RemovedAuthorised(account);
    }

    function addVendor(address account)
        public
        only_active_contract
        only_admin
        only_other(account)
    {
        _accounts[account].kind = AccountKind.Vendor;
        emit AddedVendor(account);
    }

    function removeVendor(address account)
        external
        only_active_contract
        only_admin
        only_vendor(account)
    {
        _accounts[account].kind = AccountKind.Other;
        emit RemovedVendor(account);
    }

    function addBeneficiary(address account)
        external
        only_active_contract
        only_admin
        only_other(account)
    {
        _accounts[account].kind = AccountKind.Beneficiary;
        emit AddedBeneficiary(account);
    }

    function removeBeneficiary(address account)
        external
        only_active_contract
        only_admin
        only_beneficiary(account)
    {
        _accounts[account].kind = AccountKind.Other;
        emit RemovedBeneficiary(account);
    }

    /// Lock an account with the given validity time boundaries
    function lockAccount(address account, uint128 valid_from, uint128 valid_until)
        external
        only_active_contract
        only_admin
    {
        _accounts[account].time_locked = true;
        _accounts[account].valid_from = valid_from;
        _accounts[account].valid_until = valid_until;
        emit LockedAccount(account, valid_from, valid_until);
    }

    /// Unlock an account
    function unlockAccount(address account)
        external
        only_active_contract
        only_admin
    {
        _accounts[account].time_locked = false;
        _accounts[account].valid_from = 0;
        _accounts[account].valid_until = 0;
        emit UnlockedAccount(account);
    }

    /*********************************/
    /********* ADMIN METHODS *********/
    /*********************************/

    function updateTokenValidity(
        address account,
        string memory token_id,
        bytes32 cluster_id,
        uint128 valid_from,
        uint128 valid_until
    )
        public
        only_active_contract
        only_admin
    {
        TokensLib.update_validity(
            _token_groups,
            cluster_id,
            valid_from,
            valid_until
        );

        emit TokenValidityUpdated(account, token_id, cluster_id, valid_from, valid_until);
    }

    /// Check that the accounts' version matched when calling
    /// a writing method
    function checkAccountsVersion()
        external
        only_admin
    {
        _check_accounts_version = true;
        emit CheckingAccountsVersion();
    }

    /// Ignore the accounts' version
    function ignoreAccountsVersion()
        external
        only_admin
    {
        _check_accounts_version = false;
        emit IgnoringAccountsVersion();
    }

    /// Freezes the contract so that it cannot be used anymore.
    /// Can only be called by a contract's adming
    function freeze()
        external
        only_admin
    {
        frozen = true;
        emit Frozen();
    }

    /// Unfreezes the contract so that it can be used again.
    /// Can only be called by a contract's admin
    function unfreeze()
        external
        only_admin
    {
        frozen = false;
        emit Unfrozen();
    }

    /// Set a specific transfer type as valid or invalid
    function setTransferValidity(TransferType transfer_type, bool validity)
        external
        only_admin
    {
        // Transfers from beneficiary to vendors should always be valid
        require(transfer_type != TransferType.BeneficiaryToVendor, CustomErrors.ERROR_INVALID_TRANSFER_TYPE);
        _valid_transfers[uint(transfer_type)] = validity;
        emit UpdatedTransferValidity(transfer_type, validity);
    }

    /// Sets whether admins can add other admins or not
    /// Only the owner can call this method
    function setAuthorisationRestricted(bool value)
        external
        only_owner
    {
        _authorisation_restriced = value;
    }

    // Deprecate the contract. CANNOT BE REVERTED!
    function deprecate()
        external
        only_owner
        returns (bool)
    {
        _deprecated = true;
        emit Deprecated();
    }

    /************************************/
    /********* INTERNAL METHODS *********/
    /************************************/

    function _get_none_check()
        internal
        view
        returns (TokensLib.TokenCheck memory)
    {
        return TokensLib.TokenCheck({
            value: TokensLib.TokenCheckValue.None,
            time: uint(getTime())
        });
    }

    function _get_validity_check()
        internal
        view
        returns (TokensLib.TokenCheck memory)
    {
        return TokensLib.TokenCheck({
            value: TokensLib.TokenCheckValue.Validity,
            time: uint(getTime())
        });
    }

    function _get_check_validity_transfer_options(uint128 amount, bytes32 tx_id)
        internal
        view
        returns (TokensLib.TransferOptions memory)
    {
        return TokensLib.TransferOptions({
            check: _get_validity_check(),
            value: amount,
            tx_id: tx_id
        });
    }

    function _get_no_check_transfer_options(uint128 amount, bytes32 tx_id)
        internal
        view
        returns (TokensLib.TransferOptions memory)
    {
        return TokensLib.TransferOptions({
            check: _get_none_check(),
            value: amount,
            tx_id: tx_id
        });
    }

    /// Get the balance of the given account for the given token type
    /// conditionnaly checking for the expiry dates
    function _balance(
        address account,
        string memory token_id,
        TokensLib.TokenCheck memory check
    )
        internal
        view
        returns (uint)
    {
        return TokensLib.getBalance(
            _accounts[account].tokens[token_id],
            _token_groups,
            check
        );
    }

    /// Increments the account's version
    function _inc_account_version(address account) internal {
        _accounts[account].version = _accounts[account].version.add(1);
    }

    /***********************************/
    /********* DISPLAY METHODS *********/
    /***********************************/

    /// Returns the value of the Token Clusters from the given list of
    /// cluster ids
    function getTokenClusters(bytes32[] calldata cluster_ids)
        external
        view
        returns (
            uint[] memory valid_from,
            uint[] memory valid_until,
            bytes[] memory metadata
        )
    {
        valid_from = new uint[](cluster_ids.length);
        valid_until = new uint[](cluster_ids.length);
        metadata = new bytes[](cluster_ids.length);

        for (uint i = 0; i < cluster_ids.length; i += 1) {
            TokensLib.TokenGroup storage token_group = _token_groups.list[cluster_ids[i]];
            valid_from[i] = token_group.valid_from;
            valid_until[i] = token_group.valid_until;
            metadata[i] = token_group.metadata;
        }

        return (
            valid_from,
            valid_until,
            metadata
        );
    }

    /// Count the number of clusters available for the given account
    function countAccountClusters(
        address account,
        string calldata token_id
    )
        external
        view
        returns (uint)
    {
        return _accounts[account].tokens[token_id].cluster_ids.length;
    }

    /// Returns the account's cluster
    function getAccountCluster(
        address account,
        string calldata token_id,
        bytes32 cluster_id
    )
        external
        view
        returns (
            uint balance,
            uint version
        )
    {
        TokensLib.TokenCluster storage cluster = _accounts[account].tokens[token_id].clusters[cluster_id];
        uint cluster_balance = cluster.balance;
        uint cluster_versions = cluster.version;
        return (cluster_balance, cluster_versions);
    }

    /// Returns the list of the account's cluster ids with their associated balance
    /// Give an offset and a limit in case the account clusters is too big for a single
    /// call
    function getAccountClusters(
        address account,
        string calldata token_id,
        uint offset,
        uint limit
    )
        external
        view
        returns (
            bytes32[] memory cluster_ids,
            uint[] memory cluster_balances,
            uint[] memory cluster_versions
        )
    {
        bytes32[] storage account_cluster_ids = _accounts[account].tokens[token_id].cluster_ids;
        uint cluster_len = account_cluster_ids.length;

        if (cluster_len == 0 || limit == 0) {
            return (new bytes32[](0), new uint[](0), new uint[](0));
        }

        require(offset < cluster_len, CustomErrors.ERROR_INVALID_OFFSET);
        uint result_len = cluster_len - offset < limit ? cluster_len - offset : limit;

        cluster_ids = new bytes32[](result_len);
        cluster_balances = new uint[](result_len);
        cluster_versions = new uint[](result_len);

        for (uint i = 0; i < result_len; i += 1) {
            bytes32 cluster_id = account_cluster_ids[i + offset];
            cluster_ids[i] = cluster_id;
            cluster_balances[i] = _accounts[account].tokens[token_id].clusters[cluster_id].balance;
            cluster_versions[i] = _accounts[account].tokens[token_id].clusters[cluster_id].version;
        }

        return (cluster_ids, cluster_balances, cluster_versions);

    }

    /// Count the number of tokens for the given cluster
    function countAccountTokens(
        address account,
        string memory token_id,
        bytes32 cluster_id
    )
        public
        view
        returns (uint)
    {
        return _accounts[account].tokens[token_id].clusters[cluster_id].tokens.length;
    }

    /// Retrieve the tokens for the given cluster, with an offset and a limit
    function getAccountTokens(
        address account,
        string calldata token_id,
        bytes32 cluster_id,
        uint offset,
        uint limit
    )
        external
        view
        returns (
            bytes32[] memory tx_ids,
            uint[] memory balances
        )
    {
        TokensLib.Token[] storage tokens = _accounts[account].tokens[token_id].clusters[cluster_id].tokens;
        uint tokens_len = tokens.length;

        if (tokens_len == 0 || limit == 0) {
            return (new bytes32[](0), new uint[](0));
        }

        require(offset < tokens_len, CustomErrors.ERROR_INVALID_OFFSET);
        uint result_len = tokens_len - offset < limit ? tokens_len - offset : limit;

        tx_ids = new bytes32[](result_len);
        balances = new uint[](result_len);

        for (uint i = 0; i < result_len; i += 1) {
            tx_ids[i] = tokens[i + offset].tx_id;
            balances[i] = tokens[i + offset].balance;
        }

        return (tx_ids, balances);
    }
}
