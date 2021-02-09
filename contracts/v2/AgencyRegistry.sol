pragma solidity ^0.6.1;

import "../Ownable.sol";
import "./BuildingBlocksV2.sol";

/// @title A registry for all known Agencies
/// @author Parity Team <admin@parity.io>
/// @notice This contract includes a list of all the agencies, with associated
/// method to register, unregister and edit agencies, as well as query the current
/// list.
contract AgencyRegistry is Ownable {
    // Representation of a known Agency,
    // the address of the corresponding Ledger and its name
    struct Agency {
        bool active;
        uint index;
        address ledger;
        string name;
    }

    // List of all known Agency IDs
    string[] private agencies_list;
    // Mapping of Agency ID to an Agency struct
    mapping(string => Agency) private agencies_map;

    /*********************************/
    /********* AGENCY EVENTS *********/
    /*********************************/

    event AgencyEdited(string agency_id, address ledger, string name);
    event AgencyRegistered(string agency_id, address ledger, string name);
    event AgencyUnregistered(string agency_id);

    /************************************/
    /********* AGENCY MODIFIERS *********/
    /************************************/

    /// @notice Ensures that the given Agency ID relates to an active
    /// Agency in the Registry, and that the sender is whether the contract's
    /// owner (to prevent name squatting) or an adming of the actual Agency Ledger
    modifier only_agency_admin (string memory id) {
        require(agencies_map[id].active, CustomErrors.ERROR_NOT_ACTIVE);

        if (!isOwner()) {
            address ledger = agencies_map[id].ledger;
            require(BuildingBlocksV2(ledger).isAdmin(msg.sender), CustomErrors.ERROR_NOT_AUTHORISED);
        }
        _;
    }

    /// @notice Ensures that the sender is an admin of one of the registered
    /// agencies, or the main contract owner
    /// @dev This goes through the whole Agencies list, but it should have a limited
    /// number of items.
    modifier only_agencies_admins () {
        if (!isOwner()) {
            bool is_admin = false;
            for (uint i = 0; i < agencyLen(); i += 1) {
                (address ledger,) = agencyGet(agencyAt(i));
                if (BuildingBlocksV2(ledger).isAdmin(msg.sender)) {
                    is_admin = true;
                    break;
                }
            }
            require(is_admin, CustomErrors.ERROR_NOT_AUTHORISED);
        }
        _;
    }

    /********************************/
    /********* VIEW METHODS *********/
    /********************************/

    /// @notice Return the ID of the Agency at the given index
    /// @param index The position of the Agency in the list
    /// @return The ID of the Agency
    function agencyAt (uint index) public view returns (string memory) {
        require(index < agencies_list.length, CustomErrors.ERROR_INVALID_ARRAY_INDEX);
        return agencies_list[index];
    }

    /// @notice Return the agency's info for the given ID, if any.
    /// @param id The ID of the Agency to return
    /// @return The address of the Agency's ledger and its name
    function agencyGet (string memory id) public view returns (address, string memory) {
        Agency storage agency = agencies_map[id];
        return (agency.ledger, agency.name);
    }

    /// @notice Returns the number of registered agencies
    /// @return The number of registered agencies
    function agencyLen () public view returns (uint) {
        return agencies_list.length;
    }

    /*********************************/
    /********* OWNER METHODS *********/
    /*********************************/

    /// @notice Register an Agency at the given ID with the given info.
    /// This will fail if there is already an active Agency with the given ID.
    /// Only the main contract Owner can register an Agency.
    /// @dev It emits an `AgencyRegistered(string agency_id, address ledger)` event;
    /// it fails with and `ALREADY_ACTIVE_AGENCY` error.
    /// @param id The ID of the Agency to register
    /// @param name The name of the Agency to register
    /// @param ledger The address of the Agency's Ledger
    function registerAgency (string calldata id, address ledger, string calldata name)
        external
        only_owner
    {
        require(!agencies_map[id].active, CustomErrors.ERROR_ALREADY_REGISTERED);

        uint index = agencies_list.length;
        agencies_list.push(id);
        agencies_map[id] = Agency({
            active: true,
            index: index,
            ledger: ledger,
            name: name
        });

        emit AgencyRegistered(id, ledger, name);
    }

    /**********************************/
    /********* ADMINS METHODS *********/
    /**********************************/

    /// @notice Edit an already registered Agency, setting the given
    /// Ledger address. This method is restricted to a contract's admin
    /// or the Owner of the Agency's Ledger.
    /// @dev It emits an `AgencyEdited(string agency_id, address ledger)` event;
    /// it fails with and `INACTIVE_AGENCY` or `NOT_AGENCY_ADMIN` error.
    /// @param id The ID of the Agency to edit
    /// @param name The new name of the Agency to edit
    /// @param ledger The new address of the Agency's Ledger
    function editAgency (string calldata id, address ledger, string calldata name)
        external
        only_agency_admin(id)
    {
        agencies_map[id].ledger = ledger;
        agencies_map[id].name = name;
        emit AgencyEdited(id, ledger, name);
    }

    /// @notice Unregisters an Agency. This method is restricted to a contract's admin
    /// or the Owner of the Agency's Ledger.
    /// @dev It emits an `AgencyUnregistered(string agency_id)` event;
    /// it fails with and `INACTIVE_AGENCY` or `NOT_AGENCY_ADMIN` error.
    /// @param id The ID of the Agency to unregister
    function unregisterAgency (string calldata id)
        external
        only_agency_admin(id)
    {
        uint index = agencies_map[id].index;
        string memory last_id = agencies_list[agencies_list.length - 1];

        // Put the last ID in place of the one being deleted
        agencies_list[index] = last_id;
        agencies_list.pop();
        // Update the index of the moved address
        agencies_map[last_id].index = index;

        delete agencies_map[id];
        emit AgencyUnregistered(id);
    }
}
