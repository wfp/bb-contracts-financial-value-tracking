// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "forge-std/Script.sol";
import "../contracts/ens/SystemRegistrar.sol";
import "../contracts/Organization.sol";
import "../contracts/tokens/BaseToken.sol";

/**
 * @notice Verification scripts for post-import/deployment health checks.
 *
 * Verifies on-chain state: organization registration, token registration,
 * account balances, and user roles.
 *
 * Environment variables:
 *   SYSTEM_REGISTRAR_ADDR - Address of the SystemRegistrar
 *   ORG_ADDR         - Address of the Organization to verify
 *
 *   For verifyBalances/verifyRoles, provide parallel arrays via env:
 *   ACCOUNTS   - Comma-separated list of account addresses
 *   TOKENS     - Comma-separated list of token addresses (for balances)
 *
 * Usage:
 *   # Verify organization is registered in the SystemRegistrar
 *   forge script script/Verify.s.sol --sig "verifyOrg()" --rpc-url $RPC
 *
 *   # Verify tokens are registered in the Organization
 *   forge script script/Verify.s.sol --sig "verifyTokens(address[])" "[0x...,0x...]" --rpc-url $RPC
 *
 *   # Verify account balances are non-zero
 *   forge script script/Verify.s.sol --sig "verifyBalances(address[],address[])" "[accounts]" "[tokens]" --rpc-url $RPC
 *
 *   # Verify accounts have roles assigned
 *   forge script script/Verify.s.sol --sig "verifyRoles(address[])" "[accounts]" --rpc-url $RPC
 *
 *   # Run all checks
 *   forge script script/Verify.s.sol --sig "verifyAll(address[],address[],address[])" "[tokens]" "[accounts]" "[balanceTokens]" --rpc-url $RPC
 */
contract Verify is Script {
    function _getRegistrar() internal view returns (SystemRegistrar) {
        return SystemRegistrar(vm.envAddress("SYSTEM_REGISTRAR_ADDR"));
    }

    function _getOrg() internal view returns (Organization) {
        return Organization(vm.envAddress("ORG_ADDR"));
    }

    /**
     * @notice Verify the Organization is registered in the SystemRegistrar at the expected index.
     */
    function verifyOrg() external view {
        SystemRegistrar registrar = _getRegistrar();
        Organization org = _getOrg();

        uint256 orgCount = registrar.getOrganizationLength();
        bool found = false;
        for (uint256 i = 0; i < orgCount; i++) {
            if (registrar.getOrganizationAt(i) == address(org)) {
                found = true;
                console.log("OK: Organization found at index", i);
                break;
            }
        }
        require(found, "FAIL: Organization not found in SystemRegistrar");
        console.log("Organization address:", address(org));
    }

    /**
     * @notice Verify that each token address is registered in the Organization with a valid ID.
     * @param tokens Array of token addresses to check.
     */
    function verifyTokens(address[] calldata tokens) external view {
        Organization org = _getOrg();

        for (uint256 i = 0; i < tokens.length; i++) {
            bytes32 id = org.getTokenByAddress(tokens[i]);
            address resolved = org.getTokenById(id);

            require(id != bytes32(0), "FAIL: token not registered");
            require(resolved == tokens[i], "FAIL: token address mismatch");

            console.log("OK: Token", tokens[i]);
        }
        console.log("All", tokens.length, "tokens verified");
    }

    /**
     * @notice Verify that accounts have non-zero balances for the given tokens.
     * @param accounts Array of account addresses.
     * @param tokens Array of token addresses (same length, checked pairwise).
     */
    function verifyBalances(address[] calldata accounts, address[] calldata tokens) external view {
        require(accounts.length == tokens.length, "accounts and tokens length mismatch");

        for (uint256 i = 0; i < accounts.length; i++) {
            uint256 balance = BaseToken(tokens[i]).balanceOf(accounts[i]);
            require(balance > 0, "FAIL: zero balance");

            // Verify account is a contract (proxy wallet)
            require(accounts[i].code.length > 0, "FAIL: account is not a contract (expected proxy)");

            console.log("OK: balance", balance, "for", accounts[i]);
        }
        console.log("All", accounts.length, "balances verified");
    }

    /**
     * @notice Verify that accounts have a non-zero role assigned in the Organization.
     * @param accounts Array of account addresses to check.
     */
    function verifyRoles(address[] calldata accounts) external view {
        Organization org = _getOrg();

        for (uint256 i = 0; i < accounts.length; i++) {
            bytes32 role = org.userRole(accounts[i]);
            require(role != bytes32(0), "FAIL: no role assigned");

            console.log("OK: role for", accounts[i]);
        }
        console.log("All", accounts.length, "roles verified");
    }

    /**
     * @notice Run all verifications in one call.
     * @param tokens Token addresses to verify registration.
     * @param roleAccounts Accounts to verify roles for.
     * @param balanceAccounts Accounts to verify balances for (paired with balanceTokens).
     * @param balanceTokens Token addresses paired with balanceAccounts.
     */
    function verifyAll(
        address[] calldata tokens,
        address[] calldata roleAccounts,
        address[] calldata balanceAccounts,
        address[] calldata balanceTokens
    ) external view {
        // 1. Verify org registration
        SystemRegistrar registrar = _getRegistrar();
        Organization org = _getOrg();
        uint256 orgCount = registrar.getOrganizationLength();
        bool found = false;
        for (uint256 i = 0; i < orgCount; i++) {
            if (registrar.getOrganizationAt(i) == address(org)) {
                found = true;
                break;
            }
        }
        require(found, "FAIL: Organization not in SystemRegistrar");
        console.log("OK: Organization verified");

        // 2. Verify tokens
        for (uint256 i = 0; i < tokens.length; i++) {
            bytes32 id = org.getTokenByAddress(tokens[i]);
            require(id != bytes32(0), "FAIL: token not registered");
            require(org.getTokenById(id) == tokens[i], "FAIL: token address mismatch");
        }
        console.log("OK:", tokens.length, "tokens verified");

        // 3. Verify roles
        for (uint256 i = 0; i < roleAccounts.length; i++) {
            require(org.userRole(roleAccounts[i]) != bytes32(0), "FAIL: no role assigned");
        }
        console.log("OK:", roleAccounts.length, "roles verified");

        // 4. Verify balances
        require(balanceAccounts.length == balanceTokens.length, "balance arrays mismatch");
        for (uint256 i = 0; i < balanceAccounts.length; i++) {
            require(BaseToken(balanceTokens[i]).balanceOf(balanceAccounts[i]) > 0, "FAIL: zero balance");
            require(balanceAccounts[i].code.length > 0, "FAIL: not a contract");
        }
        console.log("OK:", balanceAccounts.length, "balances verified");

        console.log("");
        console.log("=== All verifications passed ===");
    }
}
