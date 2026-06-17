// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./TestSetup.t.sol";

/// @notice Tests for TokenFactory functionality
contract TokenFactoryTest is TestSetup {
    uint8 constant DECIMALS = 2;
    uint256 constant ONE_DAY = 86400;

    function setUp() public override {
        super.setUp();
    }

    /// @dev newPerpetualToken deploys and registers token, emits PerpetualTokenCreated
    function test_newPerpetualToken() public {
        vm.expectEmit(true, false, false, false, address(tokenFactory));
        emit ITokenFactory.PerpetualTokenCreated(address(org), address(0), "TEST");

        tokenFactory.newPerpetualToken(TOKEN_ID, "Test Token", "TEST", DECIMALS, address(org));

        address tokenAddr = org.getTokenById(TOKEN_ID);
        assertTrue(tokenAddr != address(0));
        assertEq(BaseToken(tokenAddr).organization(), address(org));
        assertTrue(org.hasToken(tokenAddr));
    }

    /// @dev newUniqueToken deploys and registers, emits UniqueTokenCreated
    function test_newUniqueToken() public {
        vm.expectEmit(true, false, false, false, address(tokenFactory));
        emit ITokenFactory.UniqueTokenCreated(address(org), address(0), "UNIQ", false);

        tokenFactory.newUniqueToken(TOKEN_ID, "Unique Token", "UNIQ", address(org), false);

        address tokenAddr = org.getTokenById(TOKEN_ID);
        assertTrue(tokenAddr != address(0));
        assertEq(UniqueToken(tokenAddr).organization(), address(org));
        assertTrue(org.hasToken(tokenAddr));
    }

    /// @dev newExpiringToken deploys and registers, emits ExpiringTokenCreated, token isValid
    function test_newExpiringToken() public {
        uint256 validFrom = block.timestamp;
        uint256 validUntil = block.timestamp + ONE_DAY;

        vm.expectEmit(true, false, false, false, address(tokenFactory));
        emit ITokenFactory.ExpiringTokenCreated(address(org), address(0), "EXP", validFrom, validUntil);

        tokenFactory.newExpiringToken(TOKEN_ID, "Expiring Token", "EXP", DECIMALS, address(org), validFrom, validUntil);

        address tokenAddr = org.getTokenById(TOKEN_ID);
        assertTrue(tokenAddr != address(0));
        assertEq(BaseToken(tokenAddr).organization(), address(org));
        assertTrue(ExpiringToken(tokenAddr).isValid());
        assertTrue(org.hasToken(tokenAddr));
    }

    /// @dev non-org-admin cant create tokens
    function test_revert_nonOrgAdminCantCreatePerpetual() public {
        vm.prank(alice);
        vm.expectRevert("TokenFactory: not an organization admin");
        tokenFactory.newPerpetualToken(TOKEN_ID, "test", "test", DECIMALS, address(org));
    }

    function test_revert_nonOrgAdminCantCreateExpiring() public {
        vm.prank(alice);
        vm.expectRevert("TokenFactory: not an organization admin");
        tokenFactory.newExpiringToken(TOKEN_ID, "test", "test", DECIMALS, address(org), 1, 2);
    }

    function test_revert_nonOrgAdminCantCreateUnique() public {
        vm.prank(alice);
        vm.expectRevert("TokenFactory: not an organization admin");
        tokenFactory.newUniqueToken(TOKEN_ID, "test", "test", address(org), true);
    }
}
