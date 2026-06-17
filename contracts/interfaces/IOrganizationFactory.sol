// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

/**
 * The Organization Factory interface
 * This contract should be used to create new Organization contracts, and register them in the SystemRegistrar
 */
interface IOrganizationFactory {
	/**
	 * @dev Emitted when a new Organization is created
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
