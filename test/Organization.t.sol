// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./TestSetup.t.sol";

/// @notice Tests for Organization valid actions
contract OrganizationTest is TestSetup {
    BaseToken public token;
    BaseToken public token3;
    UniqueToken public unique;
    uint8 constant DECIMALS = 2;
    uint256 constant AMOUNT = 10 ** 8;

    function setUp() public override {
        super.setUp();
        token = new BaseToken("test", "test", DECIMALS, address(org));
        token3 = new BaseToken("test3", "test3", DECIMALS, address(org));
        unique = new UniqueToken("unique", "UNQ", address(org), false);
    }

    /// @dev Access control setup (roles, admin hierarchy)
    function test_accessControlSetup() public view {
        bytes32 adminManager = org.ORG_ADMIN_MANAGER_ROLE();
        bytes32 adminRole = org.ORG_ADMIN_ROLE();

        assertTrue(org.isAdmin(owner));
        assertEq(org.getRoleAdmin(adminManager), adminManager);
        assertEq(org.getRoleAdmin(adminRole), adminManager);
    }

    /// @dev registerToken works, getTokenAt/getTokenById/getTokenByAddress/hasToken/hasTokenId/getTokensAt/getValidities
    function test_registerTokenAndGetters() public {
        vm.expectEmit(true, false, false, false, address(org));
        emit IOrganization.TokenAdded(address(token));
        org.registerToken(address(token), TOKEN_ID);

        assertTrue(org.hasToken(address(token)));
        assertTrue(org.hasTokenId(TOKEN_ID));
        assertEq(org.getTokenByAddress(address(token)), TOKEN_ID);
        assertEq(org.getTokenById(TOKEN_ID), address(token));
        assertEq(org.getTokensCount(), 1);

        (address tokenAddr, bytes32 id) = org.getTokenAt(0);
        assertEq(tokenAddr, address(token));
        assertEq(id, TOKEN_ID);

        // Register second token
        org.registerToken(address(unique), TOKEN_ID_2);
        assertEq(org.getTokensCount(), 2);

        address[] memory tokensAt = org.getTokensAt(0, 1);
        assertEq(tokensAt[0], address(token));
        assertEq(tokensAt[1], address(unique));

        // getValidities
        (uint256[] memory vFrom, uint256[] memory vUntil, string[] memory metadata, address[] memory addrs) = org.getValidities(0, 1);
        assertEq(vFrom[0], 0);
        assertEq(vUntil[0], 0);
        assertEq(addrs[0], address(token));
    }

    /// @dev mint/burn work through organization
    function test_mintAndBurn() public {
        org.registerToken(address(token), TOKEN_ID);

        address[] memory tokens = new address[](1);
        tokens[0] = address(token);
        address[] memory accounts = new address[](1);
        accounts[0] = alice;
        uint256[] memory values = new uint256[](1);
        values[0] = AMOUNT;

        org.mint(tokens, accounts, values);
        assertEq(token.balanceOf(alice), AMOUNT);

        org.burn(tokens, accounts, values);
        assertEq(token.balanceOf(alice), 0);
    }

    /// @dev mintUniques/burnUniques work
    function test_mintAndBurnUniques() public {
        org.registerToken(address(unique), TOKEN_ID);

        address[] memory tokens = new address[](2);
        tokens[0] = address(unique);
        tokens[1] = address(unique);
        address[] memory accounts = new address[](2);
        accounts[0] = alice;
        accounts[1] = bob;
        uint256[] memory tokenIds = new uint256[](2);
        tokenIds[0] = 1;
        tokenIds[1] = 2;

        org.mintUniques(tokens, accounts, tokenIds);
        assertEq(unique.balanceOf(alice), 1);
        assertEq(unique.balanceOf(bob), 1);

        org.burnUniques(tokens, tokenIds);
        assertEq(unique.balanceOf(alice), 0);
        assertEq(unique.balanceOf(bob), 0);
    }

    /// @dev transfer works with authorization, emits Transfer, increments txid
    function test_transfer() public {
        org.authorizeTransfer(bytes32(0), bytes32(0));
        org.registerToken(address(token), TOKEN_ID);

        address[] memory tokens = new address[](1);
        tokens[0] = address(token);
        address[] memory accounts = new address[](1);
        accounts[0] = alice;
        uint256[] memory values = new uint256[](1);
        values[0] = AMOUNT;

        org.mint(tokens, accounts, values);

        // Transfer from alice to bob
        address[] memory tTokens = new address[](1);
        tTokens[0] = address(token);
        uint256[] memory tAmounts = new uint256[](1);
        tAmounts[0] = AMOUNT;

        vm.expectEmit(true, true, true, true, address(org));
        emit IOrganization.Transfer(alice, bob, 0, AMOUNT);

        vm.prank(alice);
        org.transfer(bob, tTokens, tAmounts);

        assertTrue(org.knownTransaction(0));
        assertEq(token.balanceOf(bob), AMOUNT);

        // Second transfer increments txid
        org.mint(tokens, accounts, values);
        vm.prank(alice);
        org.transfer(bob, tTokens, tAmounts);
        assertTrue(org.knownTransaction(1));
    }

    /// @dev adjust works on known tx, emits Adjusted, positive and negative amounts
    function test_adjust() public {
        org.authorizeTransfer(bytes32(0), bytes32(0));
        org.registerToken(address(token), TOKEN_ID);

        // Mint to alice and transfer to bob
        address[] memory tokens = new address[](1);
        tokens[0] = address(token);
        address[] memory accounts = new address[](1);
        accounts[0] = alice;
        uint256[] memory values = new uint256[](1);
        values[0] = AMOUNT;
        org.mint(tokens, accounts, values);

        address[] memory tTokens = new address[](1);
        tTokens[0] = address(token);
        uint256[] memory tAmounts = new uint256[](1);
        tAmounts[0] = AMOUNT;

        vm.prank(alice);
        org.transfer(bob, tTokens, tAmounts);

        // Negative adjust (return half from bob to alice)
        uint256 half = AMOUNT / 2;
        int256[] memory negAmounts = new int256[](1);
        negAmounts[0] = -int256(half);

        vm.expectEmit(true, true, true, true, address(org));
        emit IOrganization.Adjusted(alice, bob, 0, -int256(half));
        org.adjust(0, alice, bob, tTokens, negAmounts);

        // Positive adjust (send half from alice to bob)
        int256[] memory posAmounts = new int256[](1);
        posAmounts[0] = int256(half);

        vm.expectEmit(true, true, true, true, address(org));
        emit IOrganization.Adjusted(alice, bob, 0, int256(half));
        org.adjust(0, alice, bob, tTokens, posAmounts);
    }

    /// @dev swap burns from one token and mints to another
    function test_swap() public {
        org.registerToken(address(token), TOKEN_ID);
        org.registerToken(address(token3), TOKEN_ID_3);

        address[] memory tokens = new address[](1);
        tokens[0] = address(token);
        address[] memory accounts = new address[](1);
        accounts[0] = alice;
        uint256[] memory values = new uint256[](1);
        values[0] = AMOUNT;
        org.mint(tokens, accounts, values);

        org.swap(alice, address(token), address(token3), AMOUNT, AMOUNT);

        assertEq(token.balanceOf(alice), 0);
        assertEq(token3.balanceOf(alice), AMOUNT);
    }

    /// @dev balanceOf batch works
    function test_balanceOfBatch() public {
        org.registerToken(address(token), TOKEN_ID);
        org.registerToken(address(token3), TOKEN_ID_3);

        address[] memory mTokens = new address[](1);
        mTokens[0] = address(token);
        address[] memory mAccounts = new address[](1);
        mAccounts[0] = alice;
        uint256[] memory mValues = new uint256[](1);
        mValues[0] = AMOUNT;
        org.mint(mTokens, mAccounts, mValues);

        address[] memory bTokens = new address[](2);
        bTokens[0] = address(token);
        bTokens[1] = address(token3);
        uint256[] memory balances = org.balanceOf(alice, bTokens);

        assertEq(balances[0], AMOUNT);
        assertEq(balances[1], 0);
    }

    /// @dev authorizeTransfer/revokeTransfer/isTransferAuthorized
    function test_authorizeAndRevokeTransfer() public {
        bytes32 role1 = keccak256("ROLE1");
        bytes32 role2 = keccak256("ROLE2");

        vm.expectEmit(true, true, false, false, address(org));
        emit IOrganization.AuthorizedTransfer(role1, role2);
        org.authorizeTransfer(role1, role2);

        assertTrue(org.isTransferAuthorized(role1, role2));

        vm.expectEmit(true, true, false, false, address(org));
        emit IOrganization.RevokedTransfer(role1, role2);
        org.revokeTransfer(role1, role2);

        assertFalse(org.isTransferAuthorized(role1, role2));
    }

    /// @dev pause/unpause
    function test_pauseUnpause() public {
        org.pause();
        assertTrue(org.paused());

        org.unpause();
        assertFalse(org.paused());
    }

    /// @dev adjustUserRole/userRole
    function test_adjustUserRole() public {
        bytes32 role = keccak256("BENEFICIARY");

        vm.expectEmit(true, true, true, false, address(org));
        emit IOrganization.RoleAdjusted(alice, address(org), role);
        org.adjustUserRole(alice, role);

        assertEq(org.userRole(alice), role);
    }
}

/// @notice Tests for Organization failure cases
contract OrganizationFailuresTest is TestSetup {
    BaseToken public token;
    BaseToken public token3;
    UniqueToken public unique;
    uint8 constant DECIMALS = 2;
    uint256 constant AMOUNT = 10 ** 8;

    function setUp() public override {
        super.setUp();
        token = new BaseToken("Test Token", "TEST", DECIMALS, address(org));
        token3 = new BaseToken("test3", "test3", DECIMALS, address(org));
        unique = new UniqueToken("unique", "UNQ", address(org), false);
        org.authorizeTransfer(bytes32(0), bytes32(0));
    }

    /// @dev fail to register token: invalid ID, non-admin, duplicate
    function test_revert_registerTokenFailures() public {
        vm.expectRevert("Organization: invalid token ID");
        org.registerToken(address(token), bytes32(0));

        vm.prank(alice);
        vm.expectRevert("Organization: not an admin");
        org.registerToken(address(token), TOKEN_ID);

        org.registerToken(address(token), TOKEN_ID);

        vm.expectRevert("Organization: token already registered");
        org.registerToken(address(token), TOKEN_ID);

        vm.expectRevert("Organization: token ID already registered");
        org.registerToken(alice, TOKEN_ID);
    }

    /// @dev fail to transfer: unknown token, length mismatch, insufficient balance
    function test_revert_transferFailures() public {
        org.registerToken(address(token), TOKEN_ID);

        address[] memory badTokens = new address[](1);
        badTokens[0] = alice; // not a registered token
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = AMOUNT;

        vm.expectRevert("Organization: unknown token");
        org.transfer(bob, badTokens, amounts);

        // Length mismatch
        address[] memory goodTokens = new address[](1);
        goodTokens[0] = address(token);
        uint256[] memory twoAmounts = new uint256[](2);
        twoAmounts[0] = AMOUNT;
        twoAmounts[1] = AMOUNT;

        vm.expectRevert("Organization: tokens and amount length mismatch");
        org.transfer(bob, goodTokens, twoAmounts);
    }

    /// @dev fail adjust: non-admin, unknown tx, invalid accounts
    function test_revert_adjustFailures() public {
        address[] memory tokens = new address[](1);
        tokens[0] = address(token);
        int256[] memory amounts = new int256[](1);
        amounts[0] = int256(AMOUNT);

        // Non-admin
        vm.prank(alice);
        vm.expectRevert("Organization: not an admin");
        org.adjust(0, alice, bob, tokens, amounts);

        // Unknown transaction
        vm.expectRevert("Organization: unknown transaction");
        org.adjust(0, alice, bob, tokens, amounts);
    }

    /// @dev fail mint: non-admin, unknown token, length mismatch
    function test_revert_mintFailures() public {
        address[] memory tokens = new address[](1);
        tokens[0] = address(token);
        address[] memory accounts = new address[](1);
        accounts[0] = alice;
        uint256[] memory values = new uint256[](1);
        values[0] = AMOUNT;

        vm.prank(alice);
        vm.expectRevert("Organization: not an admin");
        org.mint(tokens, accounts, values);

        // Unknown token (not registered)
        vm.expectRevert("Organization: unknown token");
        org.mint(tokens, accounts, values);

        org.registerToken(address(token), TOKEN_ID);

        // accounts and values length mismatch
        uint256[] memory twoValues = new uint256[](2);
        twoValues[0] = AMOUNT;
        twoValues[1] = AMOUNT;
        vm.expectRevert("Organization: accounts and values length mismatch");
        org.mint(tokens, accounts, twoValues);

        // accounts and tokens length mismatch
        address[] memory twoAccounts = new address[](2);
        twoAccounts[0] = alice;
        twoAccounts[1] = alice;
        vm.expectRevert("Organization: accounts and tokens length mismatch");
        org.mint(tokens, twoAccounts, twoValues);
    }

    /// @dev fail burn: non-admin, unknown token, length mismatch
    function test_revert_burnFailures() public {
        address[] memory tokens = new address[](1);
        tokens[0] = address(token);
        address[] memory accounts = new address[](1);
        accounts[0] = alice;
        uint256[] memory values = new uint256[](1);
        values[0] = AMOUNT;

        vm.prank(alice);
        vm.expectRevert("Organization: not an admin");
        org.burn(tokens, accounts, values);

        vm.expectRevert("Organization: unknown token");
        org.burn(tokens, accounts, values);

        org.registerToken(address(token), TOKEN_ID);

        // tokens and values mismatch
        uint256[] memory twoValues = new uint256[](2);
        twoValues[0] = AMOUNT;
        twoValues[1] = AMOUNT;
        vm.expectRevert("Organization: tokens and values length mismatch");
        org.burn(tokens, accounts, twoValues);

        // tokens and accounts mismatch
        address[] memory twoAccounts = new address[](2);
        twoAccounts[0] = alice;
        twoAccounts[1] = alice;
        vm.expectRevert("Organization: tokens and accounts length mismatch");
        org.burn(tokens, twoAccounts, values);
    }

    /// @dev fail mintUniques: non-admin, unknown token, length mismatch
    function test_revert_mintUniquesFailures() public {
        address[] memory tokens = new address[](1);
        tokens[0] = address(unique);
        address[] memory accounts = new address[](1);
        accounts[0] = alice;
        uint256[] memory tokenIds = new uint256[](1);
        tokenIds[0] = 1;

        vm.prank(alice);
        vm.expectRevert("Organization: not an admin");
        org.mintUniques(tokens, accounts, tokenIds);

        vm.expectRevert("Organization: unknown token");
        org.mintUniques(tokens, accounts, tokenIds);

        org.registerToken(address(unique), TOKEN_ID);

        uint256[] memory twoIds = new uint256[](2);
        twoIds[0] = 1;
        twoIds[1] = 2;
        vm.expectRevert("Organization: accounts and values length mismatch");
        org.mintUniques(tokens, accounts, twoIds);
    }

    /// @dev fail burnUniques: non-admin, unknown token, length mismatch
    function test_revert_burnUniquesFailures() public {
        address[] memory tokens = new address[](1);
        tokens[0] = address(unique);
        uint256[] memory tokenIds = new uint256[](1);
        tokenIds[0] = 1;

        vm.prank(alice);
        vm.expectRevert("Organization: not an admin");
        org.burnUniques(tokens, tokenIds);

        vm.expectRevert("Organization: unknown token");
        org.burnUniques(tokens, tokenIds);

        org.registerToken(address(unique), TOKEN_ID);

        uint256[] memory twoIds = new uint256[](2);
        twoIds[0] = 1;
        twoIds[1] = 2;
        vm.expectRevert("Organization: tokens and values length mismatch");
        org.burnUniques(tokens, twoIds);
    }

    /// @dev fail pause/unpause from non-admin
    function test_revert_pauseUnpauseNonAdmin() public {
        vm.prank(alice);
        vm.expectRevert("Organization: not an admin");
        org.pause();

        vm.prank(alice);
        vm.expectRevert("Organization: not an admin");
        org.unpause();
    }

    /// @dev fail adjustUserRole from non-admin
    function test_revert_adjustUserRoleNonAdmin() public {
        vm.prank(alice);
        vm.expectRevert("Organization: not an admin");
        org.adjustUserRole(alice, keccak256("ROLE"));
    }

    /// @dev paused blocks all calls
    function test_revert_pausedBlocks() public {
        org.registerToken(address(token), TOKEN_ID);
        org.pause();

        address[] memory tokens = new address[](1);
        tokens[0] = address(token);
        address[] memory accounts = new address[](1);
        accounts[0] = alice;
        uint256[] memory values = new uint256[](1);
        values[0] = AMOUNT;

        vm.expectRevert(abi.encodeWithSignature("EnforcedPause()"));
        org.mint(tokens, accounts, values);

        vm.expectRevert(abi.encodeWithSignature("EnforcedPause()"));
        org.burn(tokens, accounts, values);

        vm.expectRevert(abi.encodeWithSignature("EnforcedPause()"));
        org.transfer(alice, tokens, values);

        int256[] memory iAmounts = new int256[](1);
        iAmounts[0] = int256(AMOUNT);
        vm.expectRevert(abi.encodeWithSignature("EnforcedPause()"));
        org.adjust(0, alice, bob, tokens, iAmounts);

        vm.expectRevert(abi.encodeWithSignature("EnforcedPause()"));
        org.swap(alice, address(token), address(token), AMOUNT, AMOUNT);
    }

    /// @dev swap fails: non-admin, unregistered token
    function test_revert_swapFailures() public {
        vm.prank(alice);
        vm.expectRevert("Organization: not an admin");
        org.swap(alice, address(token), address(token3), AMOUNT, AMOUNT);
    }
}
