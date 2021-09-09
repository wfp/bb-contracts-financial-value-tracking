// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "@ensdomains/ens/contracts/ENS.sol";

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
	event IdRegistered(bytes32 indexed id, address indexed accountId);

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

	// Returns the instance of the current system's OrganiztionFactory contract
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

	// Gives Registar control to other address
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

	// Creates a new label on any designated registar
	// Does not set address
	// Will be resolved at non hashed label.node
	// Only proper admin for resolver can call this method
	function registerRecord(bytes32 label, bytes32 node) external;

	// registers an account to an id
	// Only proper admin for resolver can call this method
	function registerId(bytes32 id, address account) external;

	/**
	 * @dev gets an organization address from an index in an array
	 */
	function getOrganizationAt(uint256 index) external view returns (address);

	/**
	 * @dev returns the lengt of the organization array
	 */
	function getOrganizationLength() external view returns (uint256);
}
