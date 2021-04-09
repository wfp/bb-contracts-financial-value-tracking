// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "@openzeppelin/contracts/access/AccessControl.sol";

contract SystemRoles {
	bytes32 public constant ADMIN_MANAGER_ROLE = keccak256("ADMIN_MANAGER_ROLE");
	bytes32 public constant USER_ADMIN = keccak256("USER_ADMIN");
}

contract SystemAccessControl is AccessControl, SystemRoles {
	constructor(address initialAdmin) {
		// ADMIN_MANAGER users can add/remove other ADMIN_MANAGER users
		_setRoleAdmin(ADMIN_MANAGER_ROLE, ADMIN_MANAGER_ROLE);
		// ADMIN_MANAGER users can add/remove USER_ADMIN users
		_setRoleAdmin(USER_ADMIN, ADMIN_MANAGER_ROLE);
		// Contract creator is by default a ADMIN_MANAGER
		_setupRole(ADMIN_MANAGER_ROLE, initialAdmin);
	}

	/**
	 * @dev Returns whether the specified `account` is a UserAdmin
	 */
	function isUserAdmin(address account) public view returns (bool) {
		return hasRole(USER_ADMIN, account);
	}

	/**
	 * @dev Returns whether the specified `account` is a AdminManager
	 */
	function isAdminManager(address account) public view returns (bool) {
		return hasRole(ADMIN_MANAGER_ROLE, account);
	}
}
