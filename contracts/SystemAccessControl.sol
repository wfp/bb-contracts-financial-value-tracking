// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "@openzeppelin/contracts/access/AccessControl.sol";

contract SystemRoles {
	bytes32 public constant ADMIN_MANAGER_ROLE = keccak256("ADMIN_MANAGER_ROLE");
	bytes32 public constant USER_ADMIN = keccak256("USER_ADMIN");
}

contract SystemAccessControl is AccessControl, SystemRoles {
	constructor(address initialAdmin) {
		_setRoleAdmin(ADMIN_MANAGER_ROLE, ADMIN_MANAGER_ROLE);
		_setRoleAdmin(USER_ADMIN, ADMIN_MANAGER_ROLE);
		_grantRole(ADMIN_MANAGER_ROLE, initialAdmin);
	}

	function isUserAdmin(address account) public view returns (bool) {
		return hasRole(USER_ADMIN, account);
	}

	function isAdminManager(address account) public view returns (bool) {
		return hasRole(ADMIN_MANAGER_ROLE, account);
	}
}
