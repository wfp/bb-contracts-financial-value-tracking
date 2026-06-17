// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "forge-std/Test.sol";
import "../contracts/SystemAccessControl.sol";

/// @notice Tests for SystemAccessControl role setup
contract SystemAccessControlTest is Test {
    SystemAccessControl public ac;
    address public deployer;

    function setUp() public {
        deployer = address(this);
        ac = new SystemAccessControl(deployer);
    }

    /// @dev Constructor sets up deployer as ADMIN_MANAGER_ROLE
    function test_deployerHasAdminManagerRole() public view {
        assertTrue(ac.hasRole(ac.ADMIN_MANAGER_ROLE(), deployer));
    }

    /// @dev ADMIN_MANAGER_ROLE is its own admin
    function test_adminManagerRoleIsSelfAdmin() public view {
        assertEq(ac.getRoleAdmin(ac.ADMIN_MANAGER_ROLE()), ac.ADMIN_MANAGER_ROLE());
    }

    /// @dev USER_ADMIN role admin is ADMIN_MANAGER_ROLE
    function test_userAdminRoleAdminIsAdminManager() public view {
        assertEq(ac.getRoleAdmin(ac.USER_ADMIN()), ac.ADMIN_MANAGER_ROLE());
    }
}
