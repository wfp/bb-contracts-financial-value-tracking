pragma solidity ^0.6.1;


contract BuildingBlocksV1 {
    // Specific emitted events
    event AdminAccess(address indexed _recipient, address indexed _author, uint256 _value, string _type);

    event AddedAuthorised(address _authorized);
    event AddedVendor(address _vendor);
    event RemovedAuthorised(address _authorized);
    event RemovedVendor(address _vendor);

    event ErrNotAuthorised(address indexed _sender);
    event ErrNotBeneficiary(address indexed _sender);
    event ErrNotOwner(address indexed _sender);
    event ErrNotVendor(address indexed _sender);

    event ErrNotOpen(address indexed _from, address indexed _to, uint256 _value, string _type);
    event ErrClosed(address indexed _from, address indexed _to, uint256 _value, string _type);

    event AddedVendorBalance(address indexed _vendor, uint256 _value, string _type);
    event TopUp(address indexed _recipient, address indexed _author, uint256 _value, string _type);
    event TopUpBatch(address _beneficiary1);
    event ReclaimedVendorBalance(address indexed _vendor, uint256 _value, string _type);
    event Unloaded(address indexed _beneficiary, uint256 _value, string _type);

    event Reversed(address indexed _beneficiary, address indexed _author, uint256 _value, string _type);
    event Transfer(address indexed _from, address indexed _to, uint256 _value, string _type);

    event ErrInsufficient(address indexed _from, address indexed _to, uint256 _value, string _type);
    event NotEnoughResources(address _sender, uint _amount, string _type);

    event Deprecated();

    // SubAccount represents an account balance and
    // associated metadata
    struct SubAccount {
        // Amount of tokens in this subaccount
        uint amount;
        // Mapping of metadata
        mapping(uint => bytes32) meta;
    }

    struct Account {
        // Optional identifier
        string identifier;
        // Time before which account cannot be spent from
        uint openTime;
        // Time after which account cannot be spent from
        uint closeTime;
        // Global account's metadata
        mapping (uint => bytes32) meta;
        // Key is a string denoting the name of the sub account 'cash', 'food' etc..
        mapping (string => SubAccount) balances;
    }

    // An address that is used to store the dest contract in dispatcher.sol
    address public dest;
    // Address of Owner
    address private _owner;
    // Accounts and their authorisations
    mapping (address => bool) private authorised;
    // Beneficiary Accounts
    mapping (address => Account) private beneficiaries;
    // Vendor Accounts
    mapping (address => Account) private vendors;
    // Contract deprecation
    bool private _deprecated = false;

    // Checks that only the owner can perform this action
    modifier only_owner() {
        if (msg.sender == _owner) {
            _;
        } else {
            emit ErrNotOwner(msg.sender);
        }
    }

    // Checks that only authorised accounts can perform this action
    modifier only_authorised() {
        if (authorised[msg.sender] || msg.sender == _owner) {
            _;
        } else {
            emit ErrNotAuthorised(msg.sender);
        }
    }

    // Checks that only vendor accounts can perform this action
    modifier only_vendor() {
        if (vendors[msg.sender].meta[0] == bytes32(uint256(1))) {
            _;
        } else {
            emit ErrNotVendor(msg.sender);
        }
    }

    constructor() public {
        _owner = msg.sender;
    }

    // Deprecate the contract. CANNOT BE REVERTED!
    function deprecate() external only_owner returns(bool) {
        _deprecated = true;
        emit Deprecated();
    }

    // Returns a balance of the beneficiary given an address and a _type (food/cash etc..)
    function getBalance(address _beneficiary, string calldata _type)
        external
        view
        returns(uint o_balance)
    {
        return beneficiaries[_beneficiary].balances[_type].amount;
    }

    // Returns the open time of beneficiaries balance
    function getOpenTime(address _beneficiary) external view returns(uint o_openTime) {
        return beneficiaries[_beneficiary].openTime;
    }

    // Returns the current expiry time of the beneficiaries balance
    function getExpiry(address _beneficiary) external view returns(uint o_closeTime) {
        return beneficiaries[_beneficiary].closeTime;
    }

    // Returns vendor balances when passed an address and a purchase type.
    function getVendorAccountBalances(address _vendor, string calldata _type)
        external
        view
        returns(uint o_amount)
    {
        return vendors[_vendor].balances[_type].amount;
    }

    // Returns true if address _query is vendor
    function getVendor(address _query) external view returns(bool _isVendor) {
        if (vendors[_query].meta[0] == bytes32(uint256(1))) {
            return true;
        }
    }

    // Returns the owner of the contract
    function getOwner() external view returns(address o_owner) {
        return _owner;
    }

    // Returns true if address is on the authorised list
    function getAuthorised(address _account)
        external
        view
        returns(bool o_isAuthorised)
    {
        bool auth = authorised[_account];
        return auth;
    }

    // Spends the beneficiarys balance if they have entitlements that are currently spendable
    function spendBalance(address _vendor, uint _amount, string calldata _type)
        external
        returns(bool o_success)
    {
        Account storage beneficiary = beneficiaries[msg.sender];
        /* solium-disable-next-line security/no-block-members */
        uint now_time = block.timestamp;

        if (beneficiary.openTime > now_time) {
            emit ErrNotOpen(msg.sender, _vendor, _amount, _type);
            return false;
        }
        if (beneficiary.closeTime <= now_time) {
            emit ErrClosed(msg.sender, _vendor, _amount, _type);
            return false;
        }
        if (beneficiary.balances[_type].amount < _amount) {
            emit ErrInsufficient(msg.sender, _vendor, _amount, _type);
            return false;
        }
        beneficiary.balances[_type].amount -= _amount;
        vendors[_vendor].balances[_type].amount += _amount;
        emit Transfer(msg.sender,_vendor,_amount,_type);
        return true;
    }

    // Used by beneficiary to unload money from his account
    function unload (uint _amount, string calldata _type)
        external
        returns (bool o_succcess)
    {
        if (beneficiaries[msg.sender].balances[_type].amount >= _amount) {
            beneficiaries[msg.sender].balances[_type].amount -= _amount;
            emit Unloaded(msg.sender, _amount, _type);
            return true;
        } else {
            emit NotEnoughResources(msg.sender, _amount, _type);
        }
    }

    // Used by vendor to reclaim his balance
    function reclaimVendorBalance(uint _amount, string calldata _type)
        external
        only_vendor
        returns (bool o_succcess)
    {
        if (vendors[msg.sender].balances[_type].amount >= _amount) {
            vendors[msg.sender].balances[_type].amount -= _amount;
            emit ReclaimedVendorBalance(msg.sender, _amount, _type);
            return true;
        } else {
            emit NotEnoughResources(msg.sender, _amount, _type);
        }
    }

    // Send money from vendor to beneficiary
    function reverse(address _beneficiary, uint _amount, string calldata _type)
        external
        only_vendor
        returns (bool o_succcess)
    {
        if (vendors[msg.sender].balances[_type].amount >= _amount) {
            vendors[msg.sender].balances[_type].amount -= _amount;
            beneficiaries[_beneficiary].balances[_type].amount += _amount;
            emit Reversed(_beneficiary, msg.sender, _amount, _type);
            return true;
        } else {
            emit NotEnoughResources(msg.sender, _amount, _type);
        }
    }

    // This initialises a new account or re-activates an old account with a new start time
    // and a new expiry time for the balances. This should be done every time a new cycle begins.
    // balances which expired in previous cycles will be rolled into the new balance.
    function topUpCycle(
        address _beneficiary, uint _amount,
        string calldata _type, uint _newStart,
        uint _newExpire
    )
        external
        only_authorised
        returns(bool o_success)
    {
        Account storage beneficiary = beneficiaries[_beneficiary];
        beneficiary.openTime = _newStart;
        beneficiary.closeTime = _newExpire;
        beneficiary.balances[_type].amount += _amount;
        emit TopUp(_beneficiary, msg.sender, _amount, _type);
        return true;
    }

    function topUpBatch(
        address[] calldata _beneficiaries, uint[] calldata _amounts,
        string calldata _type, uint _newStart, uint _newExpire
    )
        external
        only_authorised
        returns(bool o_success)
    {
        for (uint i = 0; i < _beneficiaries.length; i++) {
            Account storage beneficiary = beneficiaries[_beneficiaries[i]];
            beneficiary.openTime = _newStart;
            beneficiary.closeTime = _newExpire;
            beneficiary.balances[_type].amount += _amounts[i];
        }
        emit TopUpBatch(_beneficiaries[0]);
        return true;
    }

    // A 'super' function which allows you to set the beneficiary account balances,
    // start date, and expiry to any value.
    function admin(
        address _beneficiary, uint _newAmount,
        string calldata _type,
        uint _newStart, uint _newExpire
    )
        external
        only_authorised
        returns(bool o_success)
    {
        Account storage beneficiary = beneficiaries[_beneficiary];
        beneficiary.openTime = _newStart;
        beneficiary.closeTime = _newExpire;
        beneficiary.balances[_type].amount = _newAmount;
        emit AdminAccess(_beneficiary, msg.sender, _newAmount, _type);
        return true;
    }

    // Add a balance to vendor by WFP
    function addVendorBalance(address _vendor, uint _amount, string calldata _type)
        external
        only_authorised
        returns (bool o_succcess)
    {
        vendors[_vendor].balances[_type].amount += _amount;
        emit AddedVendorBalance(_vendor, _amount, _type);
        return true;
    }

    // Adds an address to the list of authorised addresses
    function addAuthorised(address _authorised)
        external
        only_owner
        returns(bool o_success)
    {
        authorised[_authorised] = true;
        return true;
    }

    function removeAuthorised(address _authorised)
        external
        only_owner
        returns(bool o_success)
    {
        authorised[_authorised] = false;
        emit RemovedAuthorised(_authorised);
        return true;
    }

    // Reversal Functions
    // Adds an address to a pre-approved list which makes available certain functions.
    function addVendor(address _vendor)
        external
        only_authorised
        returns(bool o_success)
    {
        vendors[_vendor].meta[0] = bytes32(uint256(1));
        emit AddedVendor(_vendor);
        return true;
    }

    // Removes an address from a list
    function removeVendor(address _vendor)
        external
        only_authorised
        returns(bool o_success)
    {
        vendors[_vendor].meta[0] = bytes32(0);
        emit RemovedVendor(_vendor);
        return true;
    }
}
