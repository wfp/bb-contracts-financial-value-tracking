// SPDX-License-Identifier: BSD-2
pragma solidity ^0.7.0;

import "@openzeppelin/contracts/access/AccessControl.sol";


contract SystemRoles {
    bytes32 public constant SUPER_ADMIN_ROLE = keccak256("SUPER_ADMIN_ROLE");
	bytes32 public constant USER_ADMIN = keccak256("USER_ADMIN");

}

contract SystemAccessControl is AccessControl, SystemRoles {
	constructor() {
		_setRoleAdmin(SUPER_ADMIN_ROLE, SUPER_ADMIN_ROLE);
		_setRoleAdmin(USER_ADMIN, SUPER_ADMIN_ROLE);

		_setupRole(SUPER_ADMIN_ROLE, msg.sender);
	}
}
