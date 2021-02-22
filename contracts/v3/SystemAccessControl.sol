// SPDX-License-Identifier: BSD-2
pragma solidity ^0.7.0;

import "@openzeppelin/contracts/contracts/access/AccessControl.sol";


contract SystemRoles {
    bytes32 public constant SUPER_ADMIN_ROLE = keccak256("SUPER_ADMIN_ROLE");
}

contract SystemAccessControl is AccessControl, SystemRoles {
}
