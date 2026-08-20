// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./TestSetup.t.sol";

/// @notice Tests for OrganizationFactory functionality
contract OrganizationFactoryTest is TestSetup {
    bytes32 constant LABEL = keccak256("NEW_ORG");

    function setUp() public override {
        super.setUp();
    }

    /// @dev newOrganization creates org, emits OrganizationCreated
    function test_newOrganization() public {
        vm.expectEmit(false, true, false, false, address(orgFactory));
        emit IOrganizationFactory.OrganizationCreated(address(0), LABEL);

        orgFactory.newOrganization(LABEL);

        // Verify it got registered
        assertEq(registrar.getOrganizationLength(), 2); // 1 from setUp + 1 new
    }

    /// @dev registrar() returns correct address
    function test_registrar() public view {
        assertEq(orgFactory.registrar(), address(registrar));
    }

    /// @dev non-admin-manager cant create org
    function test_revert_nonAdminManagerCantCreate() public {
        vm.prank(alice);
        vm.expectRevert("OrganizationFactory: not a manager admin");
        orgFactory.newOrganization(LABEL);
    }
}
