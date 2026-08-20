// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "forge-std/Script.sol";
import "../contracts/ens/SystemRegistrar.sol";
import "../contracts/Organization.sol";
import "../contracts/OrganizationFactory.sol";
import "../contracts/TokenFactory.sol";
import "../contracts/WalletFactory.sol";
import "../contracts/ProxyWallet.sol";
import "../contracts/tokens/ExpiringToken.sol";

/**
 * @notice Stress test script for the FVTT system.
 *
 * Deploys the full system, creates proxy wallets, mints tokens, and
 * sends a configurable number of transfers to measure gas usage.
 *
 * Environment variables:
 *   WALLETS      - Number of proxy wallets to create (default: 5)
 *   TRANSACTIONS - Number of transfers per wallet (default: 100)
 *
 * Usage:
 *   forge script script/StressTest.s.sol --rpc-url $RPC --broadcast
 */
contract StressTest is Script {
    bytes32 constant BENEFICIARY_ROLE = keccak256("BENEFICIARY");
    bytes32 constant VENDOR_ROLE = keccak256("VENDOR");
    uint256 constant AMOUNT_TO_MINT = 1_000_000_000;
    uint256 constant ONE_MONTH = 30 days;

    function run() external {
        uint256 walletCount = vm.envOr("WALLETS", uint256(5));
        uint256 txCount = vm.envOr("TRANSACTIONS", uint256(100));

        vm.startBroadcast();

        (SystemRegistrar registrar, Organization org) = _deploySystem();
        ExpiringToken token = _deployToken(address(org));
        address[] memory wallets = _setupWallets(walletCount, address(org), address(token));
        _runTransfers(wallets, address(org), address(token), txCount);

        vm.stopBroadcast();
    }

    function _deploySystem() internal returns (SystemRegistrar registrar, Organization org) {
        console.log("=== Deploying System ===");

        TokenFactory _tokenFactory = new TokenFactory();

        uint64 nonce = vm.getNonce(msg.sender);
        address predicted = vm.computeCreateAddress(msg.sender, nonce + 2);

        WalletFactory _walletFactory = new WalletFactory(predicted);
        OrganizationFactory _orgFactory = new OrganizationFactory(predicted);

        registrar = new SystemRegistrar(
            address(_tokenFactory), address(_walletFactory), address(_orgFactory)
        );
        console.log("SystemRegistrar:", address(registrar));

        SystemAccessControl access = registrar.accessControl();
        address orgFactoryAddr = address(registrar.organizationFactory());

        access.grantRole(registrar.USER_ADMIN(), msg.sender);
        access.grantRole(registrar.ADMIN_MANAGER_ROLE(), orgFactoryAddr);

        OrganizationFactory(orgFactoryAddr).newOrganization(keccak256("stress-test"));
        org = Organization(registrar.getOrganizationAt(0));
        console.log("Organization:   ", address(org));

        org.grantRole(org.ORG_ADMIN_ROLE(), msg.sender);
        org.authorizeTransfer(BENEFICIARY_ROLE, VENDOR_ROLE);
        org.authorizeTransfer(VENDOR_ROLE, BENEFICIARY_ROLE);
        org.authorizeTransfer(BENEFICIARY_ROLE, BENEFICIARY_ROLE);
        org.authorizeTransfer(VENDOR_ROLE, VENDOR_ROLE);
    }

    function _deployToken(address orgAddr) internal returns (ExpiringToken token) {
        console.log("=== Deploying Token ===");
        token = new ExpiringToken("StressToken", "STT", 2, orgAddr, block.timestamp, block.timestamp + ONE_MONTH);
        Organization(orgAddr).registerToken(address(token), keccak256("stress-token"));
        console.log("Token:          ", address(token));
    }

    function _setupWallets(uint256 count, address orgAddr, address tokenAddr)
        internal
        returns (address[] memory wallets)
    {
        console.log("=== Setting up", count, "wallets ===");
        Organization org = Organization(orgAddr);
        ExpiringToken token = ExpiringToken(tokenAddr);

        // Alice is the beneficiary recipient for all transfers
        address alice = vm.addr(0xA11CE);
        org.adjustUserRole(alice, BENEFICIARY_ROLE);

        wallets = new address[](count);
        for (uint256 i = 0; i < count; i++) {
            ProxyWallet wallet = new ProxyWallet();
            wallets[i] = address(wallet);
            wallet.authorize(orgAddr, msg.sender);
            token.mint(address(wallet), AMOUNT_TO_MINT);
            org.adjustUserRole(address(wallet), VENDOR_ROLE);
        }
        console.log("Wallets created:", count);
        console.log("Recipient:      ", alice);
    }

    function _runTransfers(address[] memory wallets, address orgAddr, address tokenAddr, uint256 txCount) internal {
        address alice = vm.addr(0xA11CE);

        address[] memory tokens = new address[](1);
        tokens[0] = tokenAddr;
        uint256[] memory amounts = new uint256[](1);
        amounts[0] = 1;
        bytes memory data = abi.encodeWithSelector(Organization.transfer.selector, alice, tokens, amounts);

        uint256 totalTxs = wallets.length * txCount;
        console.log("");
        console.log("=== Stress Test ===");
        console.log("Wallets:        ", wallets.length);
        console.log("Txs per wallet: ", txCount);
        console.log("Total txs:      ", totalTxs);

        uint256 startGas = gasleft();

        for (uint256 w = 0; w < wallets.length; w++) {
            for (uint256 i = 0; i < txCount; i++) {
                ProxyWallet(wallets[w]).execute(orgAddr, data);
            }
        }

        uint256 gasUsed = startGas - gasleft();
        uint256 finalBalance = ExpiringToken(tokenAddr).balanceOf(alice);

        console.log("");
        console.log("=== Results ===");
        console.log("Total gas used: ", gasUsed);
        console.log("Avg gas per tx: ", gasUsed / totalTxs);
        console.log("Alice balance:  ", finalBalance);
        require(finalBalance == totalTxs, "Balance mismatch - expected 1 token per tx");
        console.log("OK: All transfers verified");
    }
}
