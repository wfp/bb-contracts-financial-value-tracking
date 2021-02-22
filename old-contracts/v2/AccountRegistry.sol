pragma solidity ^0.6.1;

import "./AgencyRegistry.sol";

/// @title A registry for all known Accounts
/// @author Parity Team <admin@parity.io>
/// @notice This contract includes a list of all the accounts, with associated
/// method to register, unregister and edit them, as well as query the current
/// list.
contract AccountRegistry is AgencyRegistry {
    // Representation of a known Account,
    // the address of the corresponding Proxy Contract and metadata
    struct Account {
        bool active;
        uint index;
        address proxy;
        mapping(string => string) metadata;
    }

    // List of all known Account IDs, per account type
    mapping(string => string[]) private accounts_list;
    // Mapping of Account ID to an Account struct, for each account type
    mapping(string => mapping(string => Account)) private accounts_map;

    /**************************/
    /********* EVENTS *********/
    /**************************/

    event AccountEdited(string account_type, string account_id, address proxy);
    event AccountEditedMetadata(string account_type, string account_id, string metadata_key);
    event AccountRegistered(string account_type, string account_id, address proxy);
    event AccountUnregistered(string account_type, string account_id);

    /// @notice Ensures that this action can only be performed against
    /// active Accounts
    modifier only_active_account (string memory account_type, string memory account_id) {
        require(accounts_map[account_type][account_id].active, CustomErrors.ERROR_NOT_ACTIVE);
        _;
    }

    /********************************/
    /********* VIEW METHODS *********/
    /********************************/

    /// @notice Return the ID of the Account at the given index
    /// @param account_type The type of the account (eg. "vendor")
    /// @param index The position of the Account in the list
    /// @return The ID of the Account
    function accountAt (string calldata account_type, uint index) external view returns (string memory) {
        return accounts_list[account_type][index];
    }

    /// @notice Return the Account's info for the given ID, if any.
    /// @param account_type The type of the account (eg. "vendor")
    /// @param account_id The ID of the Account to return
    /// @return The address of the Account's proxy contract
    function accountGet (string calldata account_type, string calldata account_id) external view returns (address) {
        return accounts_map[account_type][account_id].proxy;
    }

    /// @notice Return the Account's metadata at the given key.
    /// @param account_type The type of the account (eg. "vendor")
    /// @param account_id The ID of the Account to return
    /// @param metadata_key The key of the metadata to fetch
    /// @return metadata_value The value of the metadata at the given key
    function accountGetMetadata (
        string calldata account_type,
        string calldata account_id,
        string calldata metadata_key
    )
        external
        view
        returns (string memory metadata_value)
    {
        return accounts_map[account_type][account_id].metadata[metadata_key];
    }

    /// @notice Returns the number of registered Accounts
    /// @param account_type The type of the account (eg. "vendor")
    /// @return The number of registered Accounts
    function accountLen (string calldata account_type) external view returns (uint) {
        return accounts_list[account_type].length;
    }

    /*********************************/
    /********* ADMIN METHODS *********/
    /*********************************/

    /// @notice Register an Account at the given ID with the given info.
    /// This will fail if there is already an active Account with the given ID.
    /// @dev It should emit an `AccountRegistered(string account_type, string account_id, address proxy)` event;
    /// it can fail with and `ERROR_ALREADY_REGISTERED` error.
    /// @param account_type The type of the account (eg. "vendor")
    /// @param account_id The ID of the Account to register
    /// @param proxy The address of the Account's Proxy Contract
    function registerAccount (string calldata account_type, string calldata account_id, address proxy)
        external
        only_agencies_admins
    {
        require(!accounts_map[account_type][account_id].active, CustomErrors.ERROR_ALREADY_REGISTERED);

        uint index = accounts_list[account_type].length;
        accounts_list[account_type].push(account_id);
        accounts_map[account_type][account_id] = Account({
            active: true,
            index: index,
            proxy: proxy
        });

        emit AccountRegistered(account_type, account_id, proxy);
    }

    /// @notice Edit an already registered Account, setting the given
    /// Proxy Contract address. This method is restricted to the contract's admins.
    /// @dev It should emit a `AccountEdited(string account_type, string account_id, address proxy)` event;
    /// it can fail with and `ERROR_NOT_ACTIVE` error.
    /// @param account_type The type of the account (eg. "vendor")
    /// @param account_id The ID of the Account to edit
    /// @param proxy The new address of the Account's Proxy Contract
    function editAccount (string calldata account_type, string calldata account_id, address proxy)
        external
        only_active_account(account_type, account_id)
        only_agencies_admins
    {
        accounts_map[account_type][account_id].proxy = proxy;
        emit AccountEdited(account_type, account_id, proxy);
    }

    /// @notice Edit the metadata at the given key for an active account
    /// @param account_type The type of the account (eg. "vendor")
    /// @param account_id The ID of the Account to edit
    /// @param metadata_key The key of the metadata to edit
    /// @param metadata_value The value of the metadata to edit
    function editAccountMetadata (
        string calldata account_type,
        string calldata account_id,
        string calldata metadata_key,
        string calldata metadata_value
    )
        external
        only_active_account(account_type, account_id)
        only_agencies_admins
    {
        accounts_map[account_type][account_id].metadata[metadata_key] = metadata_value;
        emit AccountEditedMetadata(account_type, account_id, metadata_key);
    }

    /// @notice Unregisters an Account. This method is restricted to the contract's admins.
    /// @dev It should emit an `AccountUnregistered(string account_type, string account_id)` event;
    /// it can fails with and `ERROR_NOT_ACTIVE`.
    /// @param account_type The type of the account (eg. "vendor")
    /// @param account_id The ID of the Account to unregister
    function unregisterAccount (string calldata account_type, string calldata account_id)
        external
        only_active_account(account_type, account_id)
        only_agencies_admins
    {
        uint index = accounts_map[account_type][account_id].index;
        string memory last_id = accounts_list[account_type][accounts_list[account_type].length - 1];

        // Put the last ID in place of the one being deleted
        accounts_list[account_type][index] = last_id;
        accounts_list[account_type].pop();
        // Update the index of the moved address
        accounts_map[account_type][last_id].index = index;

        delete accounts_map[account_type][account_id];
        emit AccountUnregistered(account_type, account_id);
    }
}
