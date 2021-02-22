pragma solidity ^0.6.1;

import "./AgencyRegistry.sol";

/// @title A registry for all known Tokens
/// @author Parity Team <admin@parity.io>
/// @notice This contract includes a list of all the Tokens
contract TokenRegistry is AgencyRegistry {
    // Representation of a Token: it's name,
    // base
    struct Token {
        bool active;
        uint index;
        string name;
        uint base;
    }

    // A list of all registered Token IDs
    string[] private tokens_list;
    // A mapping of a Token ID to a Token struct
    mapping(string => Token) private tokens_map;

    /********************************/
    /********* TOKEN EVENTS *********/
    /********************************/

    event TokenEdited(string token_id, string name, uint base);
    event TokenRegistered(string token_id, string name, uint base, address sender);
    event TokenUnregistered(string token_id);

    modifier only_active_token(string memory token_id) {
        require(tokens_map[token_id].active, CustomErrors.ERROR_NOT_ACTIVE);
        _;
    }

    /********************************/
    /********* VIEW METHODS *********/
    /********************************/

    /// @notice Return the ID of the Token at the given index
    /// @param index The position of the Token in the list
    /// @return token_id The ID of the Token
    function tokenAt (uint index) external view returns(string memory token_id) {
        return tokens_list[index];
    }

    /// @notice Return the Token's info for the given ID, if any.
    /// @param token_id The ID of the Token to return
    /// @return name The Token's name
    /// @return base The Token's base
    function tokenGet (string calldata token_id)
        external
        view
        returns(string memory name, uint base)
    {
        Token memory m_token = tokens_map[token_id];
        return (m_token.name, m_token.base);
    }

    /// @notice Returns the number of registered Tokens
    /// @return The number of registered Tokens
    function tokenLen () external view returns(uint) {
        return tokens_list.length;
    }

    /**********************************/
    /********* PUBLIC METHODS *********/
    /**********************************/

    /// @notice Register a Token at the given ID with the given info.
    /// This will fail if there is already an active Token with the given ID.
    /// Only one of the agency admins can perform this action.
    /// @dev It emits an `TokenRegistered(string token_id, string name, uint base, address sender)`
    /// event; it fails with and `ALREADY_ACTIVE_TOKEN` error.
    /// @param token_id The ID of the Token to register
    /// @param name The display name of the Token
    /// @param base The base for the given token (number of decimals)
    function registerToken(string calldata token_id, string calldata name, uint base)
        external
        only_agencies_admins
    {
        require(!tokens_map[token_id].active, CustomErrors.ERROR_ALREADY_REGISTERED);

        uint index = tokens_list.length;
        tokens_list.push(token_id);
        tokens_map[token_id] = Token({
            active: true,
            index: index,
            name: name,
            base: base
        });

        emit TokenRegistered(token_id, name, base, msg.sender);
    }

    /***************************************/
    /********* TOKEN ADMIN METHODS *********/
    /***************************************/

    /// @notice Edit an already registered Token, setting the given
    /// name and base. This method is restricted to the contract's owner or one of the Agencies'
    /// admin.
    /// @dev It emits an `TokenEdited(string token_id, string name, uint base)` event;
    /// it fails with and `INACTIVE_TOKEN` or `NOT_AGENCY_ADMIN` error.
    /// @param token_id The ID of the Token to edit
    /// @param name The new display name of the Token
    /// @param base The new base for the given token (number of decimals)
    function editToken(string calldata token_id, string calldata name, uint base)
        external
        only_agencies_admins
        only_active_token(token_id)
    {
        tokens_map[token_id].name = name;
        tokens_map[token_id].base = base;

        emit TokenEdited(token_id, name, base);
    }

    /// @notice Unregisters a Token. This method is restricted to the contract's owner
    /// or one of the Agencies' admin.
    /// @dev It emits a `TokenUnregistered(string token_id)` event;
    /// it fails with and `INACTIVE_TOKEN` or `NOT_AGENCY_ADMIN` error.
    /// @param token_id The ID of the Token to unregister
    function unregisterToken(string calldata token_id)
        external
        only_agencies_admins
        only_active_token(token_id)
    {
        uint index = tokens_map[token_id].index;
        string memory last_id = tokens_list[tokens_list.length - 1];

        // Put the last token_id in place of the one being deleted
        tokens_list[index] = last_id;
        tokens_list.pop();
        // Update the index of the moved token_id
        tokens_map[last_id].index = index;

        delete tokens_map[token_id];

        emit TokenUnregistered(token_id);
    }
}
