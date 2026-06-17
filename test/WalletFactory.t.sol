// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./TestSetup.t.sol";

/// @notice Tests for WalletFactory functionality
contract WalletFactoryTest is TestSetup {
    bytes32 constant ROLE = keccak256("USER_ROLE");

    function setUp() public override {
        super.setUp();
        // Grant USER_ADMIN to owner so it can create wallets
        accessControl.grantRole(accessControl.USER_ADMIN(), owner);
    }

    /// @dev newWallet creates wallet, emits ProxyWalletCreated
    function test_newWallet() public {
        vm.expectEmit(false, true, false, false, address(walletFactory));
        emit IWalletFactory.ProxyWalletCreated(address(0), ROLE);

        walletFactory.newWallet(ROLE);
    }

    /// @dev registrar() returns correct address
    function test_registrar() public view {
        assertEq(walletFactory.registrar(), address(registrar));
    }

    /// @dev non-user-admin cant create wallet
    function test_revert_nonUserAdminCantCreate() public {
        vm.prank(alice);
        vm.expectRevert("WalletFactory: not a user admin");
        walletFactory.newWallet(ROLE);
    }
}
