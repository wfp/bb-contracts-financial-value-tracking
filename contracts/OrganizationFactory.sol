// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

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
	modifier onlySuperAdmin() {
		require(_registrar.accessControl().isSuperAdmin(msg.sender), "OrganizationFactory: not a super admin");
		_;
	}

	function newOrganization(bytes32 label) public override onlySuperAdmin {
		Organization org = new Organization(registrar());
		_registrar.registerOrganization(label, address(org));
		emit OrganizationCreated(address(org), label);
	}
}
