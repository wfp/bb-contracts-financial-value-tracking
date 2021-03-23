// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "@openzeppelin/contracts/access/AccessControl.sol";


contract SystemRoles {
    bytes32 public constant SUPER_ADMIN_ROLE = keccak256("SUPER_ADMIN_ROLE");
	bytes32 public constant USER_ADMIN = keccak256("USER_ADMIN");
}

contract SystemAccessControl is AccessControl, SystemRoles {
	constructor(address initialAdmin) {
		// SUPER_ADMIN users can add/remove other SUPER_ADMIN users
		_setRoleAdmin(SUPER_ADMIN_ROLE, SUPER_ADMIN_ROLE);
		// SUPER_ADMIN users can add/remove USER_ADMIN users
		_setRoleAdmin(USER_ADMIN, SUPER_ADMIN_ROLE);
		// Contract creator is by default a SUPER_ADMIN
		_setupRole(SUPER_ADMIN_ROLE, initialAdmin);
	}

	/**
	 * @dev Returns whether the specified `account` is a UserAdmin
	 */
	function isUserAdmin(address account) public view returns (bool) {
		return hasRole(USER_ADMIN, account);
	}

	/**
	 * @dev Returns whether the specified `account` is a SuperAdmin
	 */
	function isSuperAdmin(address account) public view returns (bool) {
		return hasRole(SUPER_ADMIN_ROLE, account);
	}
}
