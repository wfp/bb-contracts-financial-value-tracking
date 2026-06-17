// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./TestSetup.t.sol";

/// @notice Tests for ProxyWallet functionality
contract ProxyWalletTest is TestSetup {
    ProxyWallet public wallet;
    BaseToken public token;
    uint8 constant DECIMALS = 2;
    uint256 constant AMOUNT = 10 ** 8;

    function setUp() public override {
        super.setUp();
        wallet = new ProxyWallet();
        token = new BaseToken("test", "test", DECIMALS, address(org));
        org.authorizeTransfer(bytes32(0), bytes32(0));
    }

    /// @dev authorize/revoke work, emit events
    function test_authorizeAndRevoke() public {
        // Authorize
        vm.expectEmit(true, true, false, false, address(wallet));
        emit ProxyWallet.Authorized(address(org), owner);
        wallet.authorize(address(org), owner);

        assertTrue(wallet.isAuthorized(address(org), owner));

        // Revoke
        vm.expectEmit(true, true, false, false, address(wallet));
        emit ProxyWallet.Revoked(address(org), owner);
        wallet.revoke(address(org), owner);

        assertFalse(wallet.isAuthorized(address(org), owner));
    }

    /// @dev execute forwards call correctly
    function test_execute() public {
        wallet.authorize(address(org), owner);
        token.mint(address(wallet), AMOUNT);
        org.registerToken(address(token), TOKEN_ID);

        // Encode the transfer call
        bytes memory callData = abi.encodeCall(Organization.transfer, (alice, _toAddrArray(address(token)), _toUintArray(AMOUNT)));

        vm.expectEmit(true, false, false, true, address(wallet));
        emit ProxyWallet.Executed(address(org), callData);
        wallet.execute(address(org), callData);

        assertEq(token.balanceOf(alice), AMOUNT);
    }

    /// @dev isAuthorized returns correct state
    function test_isAuthorized() public view {
        assertFalse(wallet.isAuthorized(address(org), alice));
    }

    /// @dev non-org-admin cant authorize
    function test_revert_nonOrgAdminCantAuthorize() public {
        vm.prank(alice);
        vm.expectRevert("ProxyWallet: not an organization admin");
        wallet.authorize(address(org), owner);
    }

    /// @dev non-org-admin cant revoke
    function test_revert_nonOrgAdminCantRevoke() public {
        vm.prank(alice);
        vm.expectRevert("ProxyWallet: not an organization admin");
        wallet.revoke(address(org), owner);
    }

    /// @dev unauthorized cant execute
    function test_revert_unauthorizedCantExecute() public {
        vm.prank(alice);
        vm.expectRevert("ProxyWallet: sender unauthorized");
        wallet.execute(address(org), "0x00");
    }

    /// @dev non-contract address reverts
    function test_revert_nonContractAddress() public {
        vm.expectRevert("ProxyWallet: Invalid contract address");
        wallet.execute(alice, "0x00");
    }

    /// @dev execute bubbles up revert from target
    function test_revert_executeBubblesUpRevert() public {
        wallet.authorize(address(org), owner);
        token.mint(address(wallet), AMOUNT);
        // Don't register token, so org.transfer will fail with "unknown token"

        bytes memory callData = abi.encodeCall(Organization.transfer, (alice, _toAddrArray(address(token)), _toUintArray(AMOUNT)));

        vm.expectRevert("Organization: unknown token");
        wallet.execute(address(org), callData);
    }

    // Helpers
    function _toAddrArray(address a) internal pure returns (address[] memory) {
        address[] memory arr = new address[](1);
        arr[0] = a;
        return arr;
    }

    function _toUintArray(uint256 v) internal pure returns (uint256[] memory) {
        uint256[] memory arr = new uint256[](1);
        arr[0] = v;
        return arr;
    }
}
