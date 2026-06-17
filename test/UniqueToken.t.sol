// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./TestSetup.t.sol";
import "@openzeppelin/contracts/token/ERC721/utils/ERC721Holder.sol";

/// @notice Tests for UniqueToken functionality
contract UniqueTokenTest is TestSetup {
    UniqueToken public token;
    ProxyWallet public wallet;
    uint256 constant TOKEN_NFT_ID = 1;

    function setUp() public override {
        super.setUp();
        token = new UniqueToken("test", "test", address(org), true);
        org.authorizeTransfer(bytes32(0), bytes32(0));
        wallet = new ProxyWallet();
    }

    /// @dev organization() returns correct address
    function test_organization() public view {
        assertEq(token.organization(), address(org));
    }

    /// @dev validity() returns (0,0)
    function test_validity() public view {
        (uint256 validFrom, uint256 validUntil) = token.validity();
        assertEq(validFrom, 0);
        assertEq(validUntil, 0);
    }

    /// @dev mint/burn work, update global accounting
    function test_mintAndBurn() public {
        // Mint
        vm.expectEmit(true, true, true, false, address(token));
        emit IERC721.Transfer(address(0), alice, TOKEN_NFT_ID);
        token.mint(alice, TOKEN_NFT_ID);

        (uint256 minted, uint256 burned) = token.globalAccounting();
        assertEq(minted, 1);
        assertEq(burned, 0);
        assertEq(token.balanceOf(alice), 1);

        // Burn
        vm.expectEmit(true, true, true, false, address(token));
        emit IERC721.Transfer(alice, address(0), TOKEN_NFT_ID);
        token.burn(TOKEN_NFT_ID);

        (minted, burned) = token.globalAccounting();
        assertEq(minted, 1);
        assertEq(burned, 1);
        assertEq(token.balanceOf(alice), 0);
    }

    /// @dev setTokenURI works
    function test_setTokenURI() public {
        token.mint(alice, TOKEN_NFT_ID);
        token.setTokenURI(TOKEN_NFT_ID, "ipfs://test");
        assertEq(token.tokenURI(TOKEN_NFT_ID), "ipfs://test");
    }

    /// @dev transferFrom works when transferable
    function test_transferFrom() public {
        token.mint(bob, TOKEN_NFT_ID);

        vm.prank(bob);
        token.transferFrom(bob, alice, TOKEN_NFT_ID);

        assertEq(token.balanceOf(alice), 1);
        assertEq(token.balanceOf(bob), 0);
    }

    /// @dev safeTransferFrom works to ERC721Holder (ProxyWallet)
    function test_safeTransferFromToERC721Holder() public {
        token.mint(alice, TOKEN_NFT_ID);

        vm.prank(alice);
        token.safeTransferFrom(alice, address(wallet), TOKEN_NFT_ID);

        assertEq(token.balanceOf(address(wallet)), 1);
    }

    /// @dev metadata can be set
    function test_setMetadata() public {
        bytes32 meta = keccak256("test");

        vm.expectEmit(false, false, false, true, address(token));
        emit IUniqueToken.MetadataChange(meta);
        token.setMetadata(meta);

        assertEq(token.metadata(), meta);
    }

    /// @dev changeOrganization works
    function test_changeOrganization() public {
        token.changeOrganization(alice);
        assertEq(token.organization(), alice);
    }
}

/// @notice Tests for UniqueToken failure cases
contract UniqueTokenFailuresTest is TestSetup {
    UniqueToken public token;
    uint256 constant TOKEN_NFT_ID = 1;

    function setUp() public override {
        super.setUp();
        token = new UniqueToken("test", "test", address(org), true);
    }

    /// @dev non-admin cant mint
    function test_revert_nonAdminMint() public {
        vm.prank(alice);
        vm.expectRevert("unauthorized");
        token.mint(alice, TOKEN_NFT_ID);
    }

    /// @dev non-admin cant burn
    function test_revert_nonAdminBurn() public {
        token.mint(alice, TOKEN_NFT_ID);

        vm.prank(alice);
        vm.expectRevert("unauthorized");
        token.burn(TOKEN_NFT_ID);
    }

    /// @dev non-admin cant setTokenURI
    function test_revert_nonAdminSetTokenURI() public {
        token.mint(alice, TOKEN_NFT_ID);

        vm.prank(alice);
        vm.expectRevert("unauthorized");
        token.setTokenURI(TOKEN_NFT_ID, "test");
    }

    /// @dev non-admin cant setMetadata
    function test_revert_nonAdminSetMetadata() public {
        vm.prank(alice);
        vm.expectRevert("unauthorized");
        token.setMetadata(keccak256("test"));
    }

    /// @dev paused blocks operations
    function test_revert_pausedBlocks() public {
        token.mint(alice, TOKEN_NFT_ID);
        org.pause();

        vm.expectRevert("paused");
        token.mint(bob, 2);

        vm.expectRevert("paused");
        token.burn(TOKEN_NFT_ID);

        vm.prank(alice);
        vm.expectRevert("paused");
        token.transferFrom(alice, bob, TOKEN_NFT_ID);

        vm.expectRevert("paused");
        token.setTokenURI(TOKEN_NFT_ID, "test");
    }

    /// @dev non-transferable reverts on transfer
    function test_revert_nonTransferable() public {
        UniqueToken nonTransferable = new UniqueToken("test", "test", address(org), false);
        nonTransferable.mint(alice, TOKEN_NFT_ID);

        vm.prank(alice);
        vm.expectRevert("UniqueToken: not transferable");
        nonTransferable.transferFrom(alice, bob, TOKEN_NFT_ID);
    }

    /// @dev zero address org reverts
    function test_revert_zeroAddressOrg() public {
        vm.expectRevert("Organization address cannot be the zero address.");
        new UniqueToken("error", "error", address(0), false);
    }
}
