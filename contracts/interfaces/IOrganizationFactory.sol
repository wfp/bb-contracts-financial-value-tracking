// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

/**
 * The Organization Factory interface
 * This contract should be used to create new Prganization contracts, and register them in the SystemRegistrar
 */
interface IOrganizationFactory {
	/**
	 * @dev Emitted when a new Prganization is created
	 */
	event OrganizationCreated(address indexed organization, bytes32 indexed label);

	/**
	 * @dev Creates a new Organization contract, registering this new account with the given
	 * label in the Registrar
	 *
	 * Requirements:
	 * - the caller must have the `ADMIN_MANAGER_ROLE` in the SystemRegistrar
	 */
	function newOrganization(bytes32 label) external;
}
