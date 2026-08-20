// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./interfaces/IOrganizationFactory.sol";
import "./interfaces/ISystemRegistrar.sol";
import "./Organization.sol";

contract OrganizationFactory is IOrganizationFactory {
	ISystemRegistrar private immutable _registrar;

	constructor(address _sysRegistrar) {
		_registrar = ISystemRegistrar(_sysRegistrar);
	}

	function registrar() public view returns (address) {
		return address(_registrar);
	}

	/**
	 * @dev Ensures that the caller is a user admin of the System Registrar
	 */
	modifier onlyAdminManager() {
		require(_registrar.accessControl().isAdminManager(msg.sender), "OrganizationFactory: not a manager admin");
		_;
	}

	function newOrganization(bytes32 label) public override onlyAdminManager {
		Organization org = new Organization(registrar(), msg.sender);
		_registrar.registerOrganization(label, address(org));
		emit OrganizationCreated(address(org), label);
	}
}
