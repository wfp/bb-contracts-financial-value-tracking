// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "forge-std/Script.sol";
import "../contracts/ens/SystemRegistrar.sol";
import "../contracts/TokenFactory.sol";
import "../contracts/WalletFactory.sol";
import "../contracts/OrganizationFactory.sol";

contract EnsDemo is Script {
    function run() external {
        vm.startBroadcast();

        // Deploy factories
        TokenFactory tokenFactory = new TokenFactory();
        console.log("TokenFactory:", address(tokenFactory));

        // Predict SystemRegistrar address
        // Remaining deploys: WalletFactory(+0), OrgFactory(+1), SystemRegistrar(+2)
        address deployer = msg.sender;
        uint256 nonce = vm.getNonce(deployer);
        address predictedRegistrar = vm.computeCreateAddress(deployer, nonce + 2);

        WalletFactory walletFactory = new WalletFactory(predictedRegistrar);
        console.log("WalletFactory:", address(walletFactory));

        OrganizationFactory orgFactory = new OrganizationFactory(predictedRegistrar);
        console.log("OrganizationFactory:", address(orgFactory));

        // Deploy SystemRegistrar (self-deploys AccessControl, ENS, Resolvers)
        SystemRegistrar registrar = new SystemRegistrar(
            address(tokenFactory),
            address(walletFactory),
            address(orgFactory)
        );
        console.log("SystemRegistrar:", address(registrar));
        require(address(registrar) == predictedRegistrar, "Address prediction mismatch");

        // Verify
        console.log("");
        console.log("=== Registered Contracts ===");
        console.log("access-control.contracts:", registrar.addr(registrar.ACCESS_CONTROL_NODE()));
        console.log("token-factory.contracts: ", registrar.addr(registrar.TOKEN_FACTORY_NODE()));
        console.log("wallet-factory.contracts:", registrar.addr(registrar.WALLET_FACTORY_NODE()));
        console.log("org-factory.contracts:   ", registrar.addr(registrar.ORGANIZATION_FACTORY_NODE()));

        vm.stopBroadcast();
    }
}
