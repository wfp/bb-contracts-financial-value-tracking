// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./TestSetup.t.sol";

/// @notice Tests for BaseToken functionality
contract BaseTokenTest is TestSetup {
    BaseToken public token;
    uint8 constant DECIMALS = 2;
    uint256 constant AMOUNT = 10 ** 8;

    function setUp() public override {
        super.setUp();
        token = new BaseToken("test", "test", DECIMALS, address(org));
        // Authorize all transfers
        org.authorizeTransfer(bytes32(0), bytes32(0));
    }

    /// @dev organization() returns correct address
    function test_organization() public view {
        assertEq(token.organization(), address(org));
    }

    /// @dev validity() returns (0,0) for base token
    function test_validity() public view {
        (uint256 validFrom, uint256 validUntil) = token.validity();
        assertEq(validFrom, 0);
        assertEq(validUntil, 0);
    }

    /// @dev decimals() returns configured value
    function test_decimals() public view {
        assertEq(token.decimals(), DECIMALS);
    }

    /// @dev metadata can be set by admin, emits MetadataChange
    function test_setMetadata() public {
        string memory meta = "test-metadata";

        vm.expectEmit(false, false, false, true, address(token));
        emit IBaseToken.MetadataChange(meta);
        token.setMetadata(meta);

        assertEq(token.metadata(), meta);
    }

    /// @dev mint works, emits Transfer, updates accounting
    function test_mintAndBurn() public {
        // Mint
        vm.expectEmit(true, true, false, true, address(token));
        emit IERC20.Transfer(address(0), alice, AMOUNT);
        token.mint(alice, AMOUNT);

        assertEq(token.balanceOf(alice), AMOUNT);

        // Check accounting after mint
        (int256 globalMinted, int256 globalBurned) = token.globalAccounting();
        assertEq(globalMinted, int256(AMOUNT));
        assertEq(globalBurned, 0);

        // Burn
        vm.expectEmit(true, true, false, true, address(token));
        emit IERC20.Transfer(alice, address(0), AMOUNT);
        token.burn(alice, AMOUNT);

        assertEq(token.balanceOf(alice), 0);

        // Check accounting after burn
        (globalMinted, globalBurned) = token.globalAccounting();
        assertEq(globalMinted, int256(AMOUNT));
        assertEq(globalBurned, int256(AMOUNT));
    }

    /// @dev forceTransfer works for spend accounting
    function test_forceTransfer() public {
        uint256 half = AMOUNT / 2;
        token.mint(alice, AMOUNT);

        vm.expectEmit(true, true, false, true, address(token));
        emit IERC20.Transfer(alice, bob, half);
        token.forceTransfer(alice, bob, half, true, false);

        assertEq(token.balanceOf(alice), half);
        assertEq(token.balanceOf(bob), half);
    }

    /// @dev transferFrom works with approve
    function test_transferFromWithApprove() public {
        uint256 half = AMOUNT / 2;
        token.mint(alice, AMOUNT);
        token.forceTransfer(alice, bob, half, true, false);

        // Bob approves alice to spend
        vm.prank(bob);
        token.approve(alice, half);

        // Alice transfers from bob
        vm.prank(alice);
        token.transferFrom(bob, alice, half);

        assertEq(token.balanceOf(alice), AMOUNT);
        assertEq(token.balanceOf(bob), 0);
    }

    /// @dev accounting editing works (edit mode, setRoleAccounting, setGlobalAccounting)
    function test_editAccounting() public {
        token.edit(true);
        assertTrue(token.isEditing());

        bytes32 role = org.userRole(owner);

        vm.expectEmit(true, false, false, true, address(token));
        emit IBaseToken.RoleAccountingEdited(role, 1, 1, 1, 1, 1, 1);
        token.setRoleAccounting(role, 1, 1, 1, 1, 1, 1);

        vm.expectEmit(false, false, false, true, address(token));
        emit IBaseToken.GlobalAccountingEdited(1, 1);
        token.setGlobalAccounting(1, 1);

        (int256 gm, int256 gb) = token.globalAccounting();
        assertEq(gm, 1);
        assertEq(gb, 1);

        (int256 rm, int256 rb, int256 si, int256 so, int256 ai, int256 ao) = token.roleAccounting(role);
        assertEq(rm, 1);
        assertEq(rb, 1);
        assertEq(si, 1);
        assertEq(so, 1);
        assertEq(ai, 1);
        assertEq(ao, 1);
    }

    /// @dev changeOrganization works for admin manager
    function test_changeOrganization() public {
        token.changeOrganization(alice);
        assertEq(token.organization(), alice);
    }
}

/// @notice Tests for BaseToken failure cases
contract BaseTokenFailuresTest is TestSetup {
    BaseToken public token;
    uint8 constant DECIMALS = 2;
    uint256 constant AMOUNT = 10 ** 8;

    function setUp() public override {
        super.setUp();
        token = new BaseToken("test", "test", DECIMALS, address(org));
        org.authorizeTransfer(bytes32(0), bytes32(0));
    }

    /// @dev non-admin cant mint
    function test_revert_nonAdminMint() public {
        vm.prank(alice);
        vm.expectRevert("ERC20: caller is not authorized");
        token.mint(alice, 1);
    }

    /// @dev non-admin cant burn
    function test_revert_nonAdminBurn() public {
        vm.prank(alice);
        vm.expectRevert("ERC20: caller is not authorized");
        token.burn(alice, 1);
    }

    /// @dev transfer fails without authorization (revoke the wildcard auth)
    function test_revert_transferWithoutAuthorization() public {
        org.revokeTransfer(bytes32(0), bytes32(0));
        token.mint(alice, AMOUNT);

        vm.prank(alice);
        vm.expectRevert("ERC20: transfer is not authorized");
        token.transfer(bob, AMOUNT);
    }

    /// @dev paused blocks all operations
    function test_revert_pausedBlocks() public {
        org.pause();

        vm.expectRevert("paused");
        token.mint(alice, AMOUNT);

        vm.expectRevert("paused");
        token.burn(alice, AMOUNT);

        vm.expectRevert("paused");
        token.transfer(alice, AMOUNT);

        vm.expectRevert("paused");
        token.transferFrom(alice, bob, AMOUNT);

        vm.expectRevert("paused");
        token.forceTransfer(alice, bob, AMOUNT, true, false);
    }

    /// @dev editing requires editing state
    function test_revert_editingRequiresState() public {
        bytes32 role = keccak256("ROLE");
        vm.expectRevert("Token: not editing");
        token.setRoleAccounting(role, 0, 0, 0, 0, 0, 0);

        vm.expectRevert("Token: not editing");
        token.setGlobalAccounting(0, 0);
    }

    /// @dev non-admin cant setRoleAccounting/setGlobalAccounting even when editing
    function test_revert_nonAdminCantEditAccounting() public {
        token.edit(true);

        bytes32 role = keccak256("ROLE");
        vm.prank(alice);
        vm.expectRevert("ERC20: caller is not authorized");
        token.setRoleAccounting(role, 0, 0, 0, 0, 0, 0);

        vm.prank(alice);
        vm.expectRevert("ERC20: caller is not authorized");
        token.setGlobalAccounting(0, 0);
    }

    /// @dev non-admin-manager cant edit
    function test_revert_nonAdminManagerCantEdit() public {
        // Grant alice ORG_ADMIN_ROLE but not ORG_ADMIN_MANAGER_ROLE
        org.grantRole(org.ORG_ADMIN_ROLE(), alice);

        vm.prank(alice);
        vm.expectRevert("ERC20: caller is not authorized");
        token.edit(true);
    }

    /// @dev non-admin-manager cant changeOrganization
    function test_revert_nonAdminManagerCantChangeOrg() public {
        org.grantRole(org.ORG_ADMIN_ROLE(), alice);

        vm.prank(alice);
        vm.expectRevert("ERC20: caller is not authorized");
        token.changeOrganization(alice);
    }

    /// @dev non-admin cant setMetadata
    function test_revert_nonAdminCantSetMetadata() public {
        vm.prank(alice);
        vm.expectRevert("ERC20: caller is not authorized");
        token.setMetadata("test");
    }

    /// @dev zero address org deployment reverts
    function test_revert_zeroAddressOrg() public {
        vm.expectRevert("Organization address cannot be the zero address.");
        new BaseToken("error", "error", 2, address(0));
    }
}
