// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "forge-std/Script.sol";
import "../contracts/ens/SystemRegistrar.sol";

/**
 * @notice Demonstrates the ENS integration within the SystemRegistrar.
 *
 * Deploys a SystemRegistrar (which auto-deploys AccessControl, TokenFactory,
 * WalletFactory, OrganizationFactory, and ENS), then shows how to resolve
 * addresses via the ENS-based registry.
 *
 * Usage:
 *   forge script script/EnsDemo.s.sol --fork-url <RPC_URL> --broadcast
 */
contract EnsDemo is Script {
    function run() external {
        vm.startBroadcast();

        // Deploy the SystemRegistrar (deploys all sub-contracts automatically)
        SystemRegistrar registrar = new SystemRegistrar();
        console.log("SystemRegistrar deployed at:", address(registrar));

        // The SystemRegistrar auto-registers these contracts during construction:
        address accessControl = registrar.addr(registrar.ACCESS_CONTROL_NODE());
        address tokenFactory = registrar.addr(registrar.TOKEN_FACTORY_NODE());
        address walletFactory = registrar.addr(registrar.WALLET_FACTORY_NODE());
        address orgFactory = registrar.addr(registrar.ORGANIZATION_FACTORY_NODE());

        console.log("");
        console.log("=== Registered Contracts ===");
        console.log("access-control.contracts:", accessControl);
        console.log("token-factory.contracts: ", tokenFactory);
        console.log("wallet-factory.contracts:", walletFactory);
        console.log("org-factory.contracts:   ", orgFactory);

        // Register a new contract label
        bytes32 testLabel = keccak256("my-service");
        address myServiceAddr = makeAddr("myService");
        registrar.registerContract(testLabel, myServiceAddr);

        // Resolve it back
        bytes32 myServiceNode = keccak256(abi.encodePacked(registrar.CONTRACTS_NODE(), testLabel));
        address resolved = registrar.addr(myServiceNode);
        console.log("");
        console.log("=== Custom Registration ===");
        console.log("my-service.contracts:    ", resolved);

        vm.stopBroadcast();
    }
}
