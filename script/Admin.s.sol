// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "forge-std/Script.sol";
import "../contracts/ens/SystemRegistrar.sol";
import "../contracts/Organization.sol";

/**
 * @notice Admin operations for the BuildingBlocks system.
 *
 * Contains all role management operations as separate entry points.
 * Call a specific function via --sig to run the desired operation.
 *
 * Environment variables:
 *   SYSTEM_REGISTRAR_ADDR - Address of the SystemRegistrar contract
 *   NEW_ADMIN        - Address to grant/verify admin roles for
 *   ORG_ADDR         - (For org operations) Address of the Organization contract
 *   USER_ROLE        - (For adjustUserRole) The role bytes32 to assign
 *
 * Usage examples:
 *   # Add a system USER_ADMIN
 *   forge script script/Admin.s.sol --sig "addSystemUser()" --rpc-url $RPC --broadcast
 *
 *   # Remove yourself as system admin (grant to new, renounce own)
 *   forge script script/Admin.s.sol --sig "removeAdminSystem()" --rpc-url $RPC --broadcast
 *
 *   # Remove yourself as org admin (grant to new, renounce own)
 *   forge script script/Admin.s.sol --sig "removeAdminOrg()" --rpc-url $RPC --broadcast
 *
 *   # Verify system admin state (read-only, no broadcast needed)
 *   forge script script/Admin.s.sol --sig "verifySystemAdmin()" --rpc-url $RPC
 *
 *   # Verify system user state
 *   forge script script/Admin.s.sol --sig "verifySystemUser()" --rpc-url $RPC
 *
 *   # Verify org admin state
 *   forge script script/Admin.s.sol --sig "verifyAdminOrg()" --rpc-url $RPC
 */
contract Admin is Script {
	function _getRegistrar() internal view returns (SystemRegistrar) {
		return SystemRegistrar(vm.envAddress("SYSTEM_REGISTRAR_ADDR"));
	}

	function _getNewAdmin() internal view returns (address) {
		return vm.envOr("NEW_ADMIN_ADDR", address(0));
	}

	function _getOrg() internal view returns (Organization) {
		return Organization(vm.envAddress("ORG_ADDR"));
	}

	// =========================================================================
	// WRITE OPERATIONS
	// =========================================================================

	/**
	 * @notice Grant USER_ADMIN role to NEW_ADMIN, then renounce own USER_ADMIN.
	 */
	function addSystemUser() external {
		SystemRegistrar registrar = _getRegistrar();
		address newAdmin = _getNewAdmin();

		vm.startBroadcast();

		SystemAccessControl access = registrar.accessControl();
		access.grantRole(registrar.USER_ADMIN(), newAdmin);
		access.renounceRole(registrar.USER_ADMIN(), msg.sender);

		vm.stopBroadcast();

		console.log("Granted USER_ADMIN to:", newAdmin);
		console.log("Renounced USER_ADMIN for:", msg.sender);
	}

	/**
	 * @notice Grant ADMIN_MANAGER_ROLE to NEW_ADMIN, then renounce own ADMIN_MANAGER and USER_ADMIN.
	 */
	function removeAdminSystem() external {
		SystemRegistrar registrar = _getRegistrar();
		address newAdmin = _getNewAdmin();

		vm.startBroadcast();

		SystemAccessControl access = registrar.accessControl();
		access.grantRole(registrar.ADMIN_MANAGER_ROLE(), newAdmin);
		access.renounceRole(registrar.ADMIN_MANAGER_ROLE(), msg.sender);
		access.renounceRole(registrar.USER_ADMIN(), msg.sender);

		vm.stopBroadcast();

		console.log("Granted ADMIN_MANAGER_ROLE to:", newAdmin);
		console.log("Renounced ADMIN_MANAGER_ROLE + USER_ADMIN for:", msg.sender);
	}

	/**
	 * @notice Grant ORG_ADMIN_ROLE to NEW_ADMIN (+ optional user role), then renounce own ORG_ADMIN_ROLE.
	 */
	function removeAdminOrg() external {
		Organization org = _getOrg();
		address newAdmin = _getNewAdmin();
		bytes32 userRole = vm.envOr("USER_ROLE", bytes32(0));

		vm.startBroadcast();

		org.grantRole(org.ORG_ADMIN_ROLE(), newAdmin);
		if (userRole != bytes32(0)) {
			org.adjustUserRole(newAdmin, userRole);
		}
		org.renounceRole(org.ORG_ADMIN_ROLE(), msg.sender);

		vm.stopBroadcast();

		console.log("Granted ORG_ADMIN_ROLE to:", newAdmin);
		console.log("Renounced ORG_ADMIN_ROLE for:", msg.sender);
	}

	// =========================================================================
	// VERIFICATION (read-only)
	// =========================================================================

	/**
	 * @notice Verify that NEW_ADMIN has ADMIN_MANAGER_ROLE and msg.sender does NOT.
	 */
	function verifySystemAdmin() external view {
		SystemRegistrar registrar = _getRegistrar();
		address newAdmin = _getNewAdmin();

		SystemAccessControl access = registrar.accessControl();
		bool senderIsManager = access.hasRole(registrar.ADMIN_MANAGER_ROLE(), msg.sender);
		bool senderIsUser = access.hasRole(registrar.USER_ADMIN(), msg.sender);
		bool newIsManager = access.hasRole(registrar.ADMIN_MANAGER_ROLE(), newAdmin);

		console.log("Sender is ADMIN_MANAGER:", senderIsManager);
		console.log("Sender is USER_ADMIN:   ", senderIsUser);
		console.log("New is ADMIN_MANAGER:   ", newIsManager);

		require(!senderIsManager, "FAIL: sender still has ADMIN_MANAGER_ROLE");
		require(!senderIsUser, "FAIL: sender still has USER_ADMIN");
		require(newIsManager, "FAIL: newAdmin missing ADMIN_MANAGER_ROLE");

		console.log("OK: System admin handoff verified");
	}

	/**
	 * @notice Verify that NEW_ADMIN has USER_ADMIN and msg.sender does NOT.
	 */
	function verifySystemUser() external view {
		SystemRegistrar registrar = _getRegistrar();
		address newAdmin = _getNewAdmin();

		SystemAccessControl access = registrar.accessControl();
		bool senderIsUser = access.hasRole(registrar.USER_ADMIN(), msg.sender);
		bool newIsUser = access.hasRole(registrar.USER_ADMIN(), newAdmin);

		console.log("Sender is USER_ADMIN:", senderIsUser);
		console.log("New is USER_ADMIN:   ", newIsUser);

		require(!senderIsUser, "FAIL: sender still has USER_ADMIN");
		require(newIsUser, "FAIL: newAdmin missing USER_ADMIN");

		console.log("OK: System user handoff verified");
	}

	/**
	 * @notice Verify that NEW_ADMIN has ORG_ADMIN_ROLE and msg.sender does NOT.
	 */
	function verifyAdminOrg() external view {
		Organization org = _getOrg();
		address newAdmin = _getNewAdmin();

		bool senderIsManager = org.isAdminManager(msg.sender);
		bool senderIsAdmin = org.isAdmin(msg.sender);
		bool newIsManager = org.isAdminManager(newAdmin);
		bool newIsAdmin = org.isAdmin(newAdmin);

		console.log("Sender is ORG_ADMIN_MANAGER:", senderIsManager);
		console.log("Sender is ORG_ADMIN:        ", senderIsAdmin);
		console.log("New is ORG_ADMIN_MANAGER:   ", newIsManager);
		console.log("New is ORG_ADMIN:           ", newIsAdmin);

		require(!senderIsAdmin, "FAIL: sender still has ORG_ADMIN_ROLE");
		require(newIsAdmin, "FAIL: newAdmin missing ORG_ADMIN_ROLE");

		console.log("OK: Org admin handoff verified");
	}
}
