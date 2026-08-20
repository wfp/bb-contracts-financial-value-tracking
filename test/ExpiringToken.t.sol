// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./TestSetup.t.sol";

/// @notice Tests for ExpiringToken functionality
contract ExpiringTokenTest is TestSetup {
    ExpiringToken public token;
    uint8 constant DECIMALS = 2;
    uint256 constant AMOUNT = 10 ** 8;
    uint256 constant ONE_DAY = 86400;

    uint256 validFrom;
    uint256 validUntil;

    function setUp() public override {
        super.setUp();
        validFrom = block.timestamp;
        validUntil = block.timestamp + ONE_DAY;

        token = new ExpiringToken("test", "test", DECIMALS, address(org), validFrom, validUntil);
        org.authorizeTransfer(bytes32(0), bytes32(0));
    }

    /// @dev validity() returns configured dates
    function test_validity() public view {
        (uint256 vFrom, uint256 vUntil) = token.validity();
        assertEq(vFrom, validFrom);
        assertEq(vUntil, validUntil);
    }

    /// @dev isValid() returns true when in range
    function test_isValid() public view {
        assertTrue(token.isValid());
    }

    /// @dev mint/burn work when valid, with accounting
    function test_mintAndBurnWhenValid() public {
        // Mint
        vm.expectEmit(true, true, false, true, address(token));
        emit IERC20.Transfer(address(0), alice, AMOUNT);
        token.mint(alice, AMOUNT);
        assertEq(token.balanceOf(alice), AMOUNT);

        (int256 gm, int256 gb) = token.globalAccounting();
        assertEq(gm, int256(AMOUNT));
        assertEq(gb, 0);

        // Burn
        vm.expectEmit(true, true, false, true, address(token));
        emit IERC20.Transfer(alice, address(0), AMOUNT);
        token.burn(alice, AMOUNT);
        assertEq(token.balanceOf(alice), 0);

        (gm, gb) = token.globalAccounting();
        assertEq(gm, int256(AMOUNT));
        assertEq(gb, int256(AMOUNT));
    }

    /// @dev transfer fails when expired
    function test_revert_transferWhenExpired() public {
        token.mint(alice, AMOUNT);

        // Warp past expiry
        vm.warp(validUntil + 1);
        assertFalse(token.isValid());

        // Mint still works when expired (no validity check on mint)
        token.mint(alice, AMOUNT);

        // Transfer fails
        vm.prank(alice);
        vm.expectRevert("ExpiringToken: token is not valid");
        token.transfer(owner, AMOUNT);
    }

    /// @dev updateValidity works, emits UpdatedValidity
    function test_updateValidity() public {
        uint256 newUntil = validUntil + ONE_DAY;

        vm.expectEmit(false, false, false, true, address(token));
        emit IExpiringToken.UpdatedValidity(validUntil, newUntil);
        token.updateValidity(validUntil, newUntil);

        (uint256 vFrom, uint256 vUntil) = token.validity();
        assertEq(vFrom, validUntil);
        assertEq(vUntil, newUntil);
    }

    /// @dev transfer works after extending validity
    function test_transferAfterExtendingValidity() public {
        token.mint(alice, AMOUNT);

        // Warp past expiry
        vm.warp(validUntil + 1);
        assertFalse(token.isValid());

        // Extend validity
        token.updateValidity(validFrom, validUntil + ONE_DAY);
        assertTrue(token.isValid());

        // Transfer works now
        vm.prank(alice);
        token.transfer(owner, AMOUNT);
        assertEq(token.balanceOf(owner), AMOUNT);
    }

    /// @dev non-admin cant updateValidity
    function test_revert_nonAdminCantUpdateValidity() public {
        vm.prank(alice);
        vm.expectRevert("ERC20: caller is not authorized");
        token.updateValidity(validFrom, validUntil + ONE_DAY);
    }

    /// @dev invalid validFrom reverts
    function test_revert_invalidValidFrom() public {
        vm.expectRevert("ExpiringToken: valid from is invalid");
        token.updateValidity(0, validUntil);
    }

    /// @dev invalid validUntil reverts (validUntil <= validFrom)
    function test_revert_invalidValidUntil() public {
        vm.expectRevert("ExpiringToken: valid until is too early");
        token.updateValidity(validUntil, validFrom);
    }
}
