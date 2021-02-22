pragma solidity ^0.6.1;

import "./BuildingBlocksV2.sol";
import "./Errors.sol";


/// @title A proxy for a Beneficiary account
/// @author Parity Team <admin@parity.io>
/// @notice This contract acts as a proxy for a beneficiary, so that
/// the same Ethereum address can be used across agencies for the same beneficiary.
contract BeneficiaryProxy is CustomErrors {
    // Representation of an Authorization for a given Agency contract
    struct Authorization {
        // Mapping of the authorized senders
        mapping (address => bool) senders_map;
        // List of the authorized senders
        address[] senders_list;
    }

    // Mapping from Agency's contract address to authorized account address
    mapping (address => Authorization) internal agencies;

    /// @notice Emitted when a new account is authorized
    /// sender for the given Agency.
    event Authorized(address agency, address account);
    /// @notice Emitted when an account have been revoked for the
    /// given Agency.
    event Revoked(address agency, address account);

    /// @notice Ensures that only an admin of the given agency address can
    /// perform this action.
    modifier only_agency_admin (address agency) {
        require(BuildingBlocksV2(agency).isAdmin(msg.sender), CustomErrors.ERROR_NOT_ADMIN);
        _;
    }

    /// @notice Ensures that only authorized senders can perform this action.
    modifier only_authorized (address agency) {
        require(isAuthorized(agency, msg.sender), CustomErrors.ERROR_NOT_AUTHORISED);
        _;
    }

    /// @notice Returns the number of authorized account for the given Agency.
    /// @param agency The address of the Agency's contract
    function authorizedCount (address agency) external view returns (uint256) {
        return agencies[agency].senders_list.length;
    }

    /// @notice Returns the address of the authorized sender at the given index position.
    /// @dev This is useful to list all the authorized senders.
    /// @param agency The address of the Agency's contract
    /// @param index The index of the account to return
    function authorizedAt (address agency, uint256 index) external view returns (address) {
        return agencies[agency].senders_list[index];
    }

    /// @notice Returns whether the given account is authorized for the given Agency.
    /// @param agency The address of the Agency's contract
    /// @param account The address of the (maybe) authorized sender.
    function isAuthorized (address agency, address account) public view returns (bool) {
        return agencies[agency].senders_map[account];
    }

    /// @notice Authorize for this Beneficiary the given account address
    /// as a sender for the given Agency contract.
    /// @dev Only an Agency's contract admin can perform this action.
    /// @param agency The address of the Agency's contract
    /// @param account The address of the authorized sender.
    function authorize (address agency, address account)
        external
        only_agency_admin(agency)
    {
        if (!isAuthorized(agency, account)) {
            agencies[agency].senders_map[account] = true;
            agencies[agency].senders_list.push(account);
            emit Authorized(agency, account);
        }
    }

    /// @notice Revoke the authorization for this Beneficiary the given account address
    /// as a sender for the given Agency contract.
    /// @dev Only an Agency's contract admin can perform this action.
    /// @param agency The address of the Agency's contract
    /// @param account The address of the authorized sender to revoke.
    function revoke (address agency, address account)
        external
        only_agency_admin(agency)
    {
        if (isAuthorized(agency, account)) {
            Authorization storage auth = agencies[agency];
            uint256 length = auth.senders_list.length;

            // If there is only one element, it must be the one to delete,
            // so no need to search for it
            if (length > 1) {
                uint256 index;
                // Find the index of the element to delete from the list
                for (index = 0; index < length; index += 1) {
                    if (auth.senders_list[index] == account) {
                        break;
                    }
                }

                // Put the last element of the list in place of the element to delete
                address last_account = auth.senders_list[length - 1];
                auth.senders_list[index] = last_account;
            }

            auth.senders_list.pop();
            auth.senders_map[account] = false;
            emit Revoked(agency, account);
        }
    }

    /***********************************************************************/
    /************  Implementing the Beneficiary proxy methods   ************/
    /***********************************************************************/

    /// @notice Calls the `spendBalance` method on the given Agency contract if
    /// the sender have been authorized.
    function spendBalance (
        address agency,
        address vendor,
        uint64 amount,
        string calldata token_id,
        bytes32 tx_id,
        bytes32[] calldata cluster_ids,
        uint account_version
    )
        external
        only_authorized(agency)
        returns (bool o_success)
    {
        return BuildingBlocksV2(agency)
            .spendBalance(vendor, amount, token_id, tx_id, cluster_ids, account_version);
    }

    /// @notice Calls the `reclaim` method on the given Agency contract.
    function reclaim (
        address agency,
        uint64 amount,
        string calldata token_id,
        bytes32 tx_id,
        bytes32[] calldata cluster_ids,
        uint account_version
    )
        external
        returns (bool o_success)
    {
        return BuildingBlocksV2(agency).reclaim(amount, token_id, tx_id, cluster_ids, account_version);
    }
}
