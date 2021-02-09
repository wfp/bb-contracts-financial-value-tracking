pragma solidity ^0.6.1;

import "./AgencyRegistry.sol";

/// @title A registry for all known Beneficiaries
/// @author Parity Team <admin@parity.io>
/// @notice This contract includes a list of all the beneficiaries, with associated
/// method to register, unregister and edit them, as well as query the current
/// list.
contract BeneficiaryRegistry is AgencyRegistry {
    // Representation of a known Beneficiary,
    // the address of the corresponding Proxy Contract
    struct Beneficiary {
        bool active;
        uint index;
        address proxy;
    }

    // List of all known Beneficiary IDs
    string[] private beneficiaries_list;
    // Mapping of Beneficiary ID to a Beneficiary struct
    mapping(string => Beneficiary) private beneficiaries_map;

    /**************************************/
    /********* BENEFICIARY EVENTS *********/
    /**************************************/

    event BeneficiaryEdited(string beneficiary_id, address proxy);
    event BeneficiaryRegistered(string beneficiary_id, address proxy);
    event BeneficiaryUnregistered(string beneficiary_id);

    /// @notice Ensures that this action can only be performed against
    /// active Beneficiaries
    modifier only_active_beneficiary (string memory id) {
        require(beneficiaries_map[id].active, CustomErrors.ERROR_NOT_ACTIVE);
        _;
    }

    /********************************/
    /********* VIEW METHODS *********/
    /********************************/

    /// @notice Return the ID of the Beneficiary at the given index
    /// @param index The position of the Beneficiary in the list
    /// @return The ID of the Beneficiary
    function beneficiaryAt (uint index) external view returns (string memory) {
        return beneficiaries_list[index];
    }

    /// @notice Return the Beneficiary's info for the given ID, if any.
    /// @param id The ID of the Beneficiary to return
    /// @return The address of the Beneficiary's proxy contract
    function beneficiaryGet (string calldata id) external view returns (address) {
        return beneficiaries_map[id].proxy;
    }

    /// @notice Returns the number of registered Beneficiaries
    /// @return The number of registered Beneficiaries
    function beneficiaryLen () external view returns (uint) {
        return beneficiaries_list.length;
    }

    /*********************************/
    /********* ADMIN METHODS *********/
    /*********************************/

    /// @notice Register an Beneficiary at the given ID with the given info.
    /// This will fail if there is already an active Beneficiary with the given ID.
    /// @dev It should emit an `BeneficiaryRegistered(string beneficiary_id, address proxy)` event;
    /// it can fail with and `ERROR_ALREADY_REGISTERED` error.
    /// @param id The ID of the Beneficiary to register
    /// @param proxy The address of the Beneficiary's Proxy Contract
    function registerBeneficiary (string calldata id, address proxy)
        external
        only_agencies_admins
    {
        require(!beneficiaries_map[id].active, CustomErrors.ERROR_ALREADY_REGISTERED);

        uint index = beneficiaries_list.length;
        beneficiaries_list.push(id);
        beneficiaries_map[id] = Beneficiary({
            active: true,
            index: index,
            proxy: proxy
        });

        emit BeneficiaryRegistered(id, proxy);
    }

    /// @notice Edit an already registered Beneficiary, setting the given
    /// Proxy Contract address. This method is restricted to the contract's admins.
    /// @dev It should emit a `BeneficiaryEdited(string beneficiary_id, address proxy)` event;
    /// it can fail with and `ERROR_NOT_ACTIVE` error.
    /// @param id The ID of the Beneficiary to edit
    /// @param proxy The new address of the Beneficiary's Proxy Contract
    function editBeneficiary (string calldata id, address proxy)
        external
        only_active_beneficiary(id)
        only_agencies_admins
    {
        beneficiaries_map[id].proxy = proxy;
        emit BeneficiaryEdited(id, proxy);
    }

    /// @notice Unregisters an Beneficiary. This method is restricted to the contract's admins.
    /// @dev It should emit an `BeneficiaryUnregistered(string beneficiary_id)` event;
    /// it can fails with and `ERROR_NOT_ACTIVE`.
    /// @param id The ID of the Beneficiary to unregister
    function unregisterBeneficiary (string calldata id)
        external
        only_active_beneficiary(id)
        only_agencies_admins
    {
        uint index = beneficiaries_map[id].index;
        string memory last_id = beneficiaries_list[beneficiaries_list.length - 1];

        // Put the last ID in place of the one being deleted
        beneficiaries_list[index] = last_id;
        beneficiaries_list.pop();
        // Update the index of the moved address
        beneficiaries_map[last_id].index = index;

        delete beneficiaries_map[id];
        emit BeneficiaryUnregistered(id);
    }
}
