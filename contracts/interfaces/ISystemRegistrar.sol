// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "../ens/interfaces/ENS.sol";
import "../SystemAccessControl.sol";
import "./ITokenFactory.sol";
import "./IWalletFactory.sol";
import "./IOrganizationFactory.sol";

/**
 * @notice The System Registrar interface
 */
interface ISystemRegistrar {
	/**
	 * @dev Emitted when Id gets registered.
	 */
	event IdRegistered(bytes32 indexed id, address indexed org, address indexed accountId);

	/**
	 * @notice Returns the current SystemAccessControl contract. Throws if it's not set.
	 * @return The SystemAccessControl address.
	 */
	function accessControl() external view returns (SystemAccessControl);

	/**
	 * @notice Returns the current TokenFactory contract. Throws if it's not set.
	 * @return The TokenFactory address.
	 */
	function tokenFactory() external view returns (ITokenFactory);

	/**
	 * @notice Returns the current WalletFactory contract. Throws if it's not set.
	 * @return The WalletFactory address.
	 */
	function walletFactory() external view returns (IWalletFactory);

	/**
	 * @notice Returns the instance of the current system's OrganizationFactory contract
	 */
	function organizationFactory() external view returns (IOrganizationFactory);

	/**
	 * @notice Returns the address associated with the specified node
	 * @param node The specified node.
	 * @return The associated address.
	 */
	function addr(bytes32 node) external view returns (address);

	/**
	 * @notice Returns the instance of the current ENS contract
	 */
	function ens() external view returns (ENS);

	/**
	 * @notice Returns the address of the given node's resolver
	 * @param node The specified node.
	 * @return The registered resolver address.
	 */
	function resolver(bytes32 node) external view returns (address);

	/**
	 * @dev Gives Registrar control to other address
	 */
	function setApprovalForAll(address operator, bool approved) external;

	/**
	 * @dev Register a contract at the specified address with the specified label
	 * The contract address will be available at `label.contracts`
	 * @param label The hash of the label specifying the subnode.
	 * @param contractAddress The address of the contract to register.
	 */
	function registerContract(bytes32 label, address contractAddress) external;

	/**
	 * @dev Register an organization at the specified address with the specified label
	 * The contract address will be available at `label.org`
	 * Adds address to organization list
	 * @param label The hash of the label specifying the subnode.
	 * @param orgAddress The address of the organization to register.
	 */
	function registerOrganization(bytes32 label, address orgAddress) external;

	/**
	 * @dev Creates a new label on any designated registrar
	 * Does not set address
	 * Will be resolved at non hashed label.node
	 * Only proper admin for resolver can call this method
	 */
	function registerRecord(bytes32 label, bytes32 node) external;

	/**
	 * @dev registers an account to an id for an org
	 * Only proper org admin can call this
	 * Also if first time using id for org will log it
	 * Will check all orgs if blank array, or can check targeted orgs
	 */
	function registerId(
		bytes32 id,
		address org,
		address account,
		address[] memory orgs
	) external;

	/**
	 * @dev returns all the orgs of the system
	 */
	function getAllOrgs() external view returns (address[] memory);

	/**
	 * @dev returns the address related to the id for every org
	 * orgs left blank will run for all orgs, or targeted amount
	 */
	function getIdForEveryOrg(address[] memory orgs, bytes32 id)
		external
		view
		returns (address[] memory, address[] memory);

	/**
	 * @dev returns all ids in the system
	 * from and to set to 0 will return all ids
	 */
	function getAllIds(uint256 from, uint256 to) external view returns (bytes32[] memory);

	/**
	 * @dev returns the Id and the associated orgs it is listed in and the addresses related to said orgs
	 * orgs left blank will run for all orgs, or targeted amount
	 */
	function getAllIdsForOrg(
		uint256 fromId,
		uint256 toId,
		address[] memory orgs
	)
		external
		view
		returns (
			bytes32[] memory,
			address[][] memory,
			address[][] memory
		);

	/**
	 * @dev gets an organization address from an index in an array
	 */
	function getOrganizationAt(uint256 index) external view returns (address);

	/**
	 * @dev returns the length of the organization array
	 */
	function getOrganizationLength() external view returns (uint256);
}
