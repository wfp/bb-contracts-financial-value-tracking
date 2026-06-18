// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "forge-std/Script.sol";
import "../contracts/ens/SystemRegistrar.sol";
import "../contracts/Organization.sol";
import "../contracts/TokenFactory.sol";
import "../contracts/WalletFactory.sol";
import "../contracts/OrganizationFactory.sol";

/**
 * @notice Deployment script for the BuildingBlocks system.
 *
 * Supports two modes:
 *   1. Fresh deployment: Deploys a new SystemRegistrar + Organization
 *   2. Existing system: Attaches to an existing SystemRegistrar and creates a new Organization
 *
 * Environment variables:
 *   SYSTEM_REGISTRAR_ADDR - (Optional) Address of existing SystemRegistrar. If not set, deploys a new one.
 *   NEW_ORG_NAME          - Name of the organization to create (default: "yem")
 *   ADMIN_ADDR            - (Optional) Additional admin address to grant roles to.
 *
 * Usage:
 *   # Fresh deployment
 *   forge script script/Deploy.s.sol --rpc-url <RPC_URL> --broadcast
 *
 *   # With existing SystemRegistrar
 *   SYSTEM_REGISTRAR_ADDR=0x... NEW_ORG_NAME=MyOrg forge script script/Deploy.s.sol --rpc-url <RPC_URL> --broadcast
 *
 *   # With an additional admin
 *   ADMIN_ADDR=0x... forge script script/Deploy.s.sol --rpc-url <RPC_URL> --broadcast
 */
contract Deploy is Script {
    bytes32 constant BENEFICIARY_ROLE = keccak256("BENEFICIARY");
    bytes32 constant VENDOR_ROLE = keccak256("VENDOR");

    function run() external {
        address systemRegistrarAddr = vm.envOr("SYSTEM_REGISTRAR_ADDR", address(0));
        string memory orgName = vm.envOr("NEW_ORG_NAME", string("yem"));
        address adminAddr = vm.envOr("ADMIN_ADDR", address(0));

        vm.startBroadcast();

        // --- Deploy or attach SystemRegistrar ---
        SystemRegistrar registrar;
        if (systemRegistrarAddr == address(0)) {
            console.log("[SystemRegistrar] Deploying system...");
            TokenFactory _tokenFactory = new TokenFactory();

            uint64 nonce = vm.getNonce(msg.sender);
            address predicted = vm.computeCreateAddress(msg.sender, nonce + 2);

            WalletFactory _walletFactory = new WalletFactory(predicted);
            OrganizationFactory _orgFactory = new OrganizationFactory(predicted);

            registrar = new SystemRegistrar(
                address(_tokenFactory),
                address(_walletFactory),
                address(_orgFactory)
            );
        } else {
            registrar = SystemRegistrar(systemRegistrarAddr);
        }
        console.log("[SystemRegistrar] Deployed at:", address(registrar));

        // --- Get sub-contract addresses ---
        address accessAddr = address(registrar.accessControl());
        address tokenFactoryAddr = address(registrar.tokenFactory());
        address walletFactoryAddr = address(registrar.walletFactory());
        address orgFactoryAddr = address(registrar.organizationFactory());

        // --- Setup Access ---
        SystemAccessControl access = SystemAccessControl(accessAddr);

        console.log("[Access         ] Setting deployer as USER_ADMIN...");
        access.grantRole(registrar.USER_ADMIN(), msg.sender);

        console.log("[Access         ] Setting OrgFactory as ADMIN_MANAGER_ROLE...");
        access.grantRole(registrar.ADMIN_MANAGER_ROLE(), orgFactoryAddr);

        // --- Create Organization ---
        OrganizationFactory orgFactory = OrganizationFactory(orgFactoryAddr);
        bytes32 label = keccak256(bytes(orgName));

        console.log("[Organization   ] Creating new Organization...");
        orgFactory.newOrganization(label);

        // Get the newly created org address
        uint256 orgCount = registrar.getOrganizationLength();
        address newOrgAddr = registrar.getOrganizationAt(orgCount - 1);
        console.log("[Organization   ] Deployed at:", newOrgAddr);

        Organization org = Organization(newOrgAddr);

        // --- Setup Org Admin ---
        bytes32 adminRole = org.ORG_ADMIN_ROLE();
        console.log("[Organization   ] Setting deployer as ORG_ADMIN...");
        org.grantRole(adminRole, msg.sender);

        // --- Authorize Transfers ---
        console.log("[Organization   ] authorizeTransfer (b, b)...");
        org.authorizeTransfer(BENEFICIARY_ROLE, BENEFICIARY_ROLE);
        console.log("[Organization   ] authorizeTransfer (b, v)...");
        org.authorizeTransfer(BENEFICIARY_ROLE, VENDOR_ROLE);
        console.log("[Organization   ] authorizeTransfer (v, v)...");
        org.authorizeTransfer(VENDOR_ROLE, VENDOR_ROLE);
        console.log("[Organization   ] authorizeTransfer (v, b)...");
        org.authorizeTransfer(VENDOR_ROLE, BENEFICIARY_ROLE);

        // --- Optional: Grant roles to external admin ---
        if (adminAddr != address(0)) {
            console.log("[Access         ] Setting admin as USER_ADMIN...");
            access.grantRole(registrar.USER_ADMIN(), adminAddr);

            console.log("[Organization   ] Setting admin as ORG_ADMIN...");
            org.grantRole(adminRole, adminAddr);

            require(org.isAdmin(adminAddr), "Admin was not set correctly");
        }

        // --- Log deployment summary ---
        console.log("");
        console.log("=== Deployment Summary ===");
        console.log("deployer:            ", msg.sender);
        console.log("adminAddress:        ", adminAddr);
        console.log("systemRegistrar:     ", address(registrar));
        console.log("accessControl:       ", accessAddr);
        console.log("tokenFactory:        ", tokenFactoryAddr);
        console.log("walletFactory:       ", walletFactoryAddr);
        console.log("organizationFactory: ", orgFactoryAddr);
        console.log("organization:        ", newOrgAddr);
        console.log("orgName:             ", orgName);

        vm.stopBroadcast();
    }
}
