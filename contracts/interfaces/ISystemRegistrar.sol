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
	 * @notice Returns the role associated with the specified account
	 * @param account The specified account.
	 * @return The associated role.
	 */
	function role(address account) external view returns (bytes32);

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
	 * @dev Register an account with the specified address, with the specified role.
	 * @param account The address of the account to register.
	 * @param newRole The role of the account to register.
	 */
	function registerAccount(address account, bytes32 newRole) external;

	/**
	 * @dev Register an organization at the specified address with the specified label
	 * The contract address will be available at `label.org`
	 * @param label The hash of the label specifying the subnode.
	 * @param orgAddress The address of the organization to register.
	 */
	function registerOrganization(bytes32 label, address orgAddress) external;

	// Creates a new label on any designated registar
	// Does not set address
	// Will be resolved at non hashed label.node
	// Only proper admin for resolver can call this method
	function registerRecord(bytes32 label, bytes32 node) external;
}
