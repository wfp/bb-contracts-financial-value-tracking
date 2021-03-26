// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "@ensdomains/ens/contracts/ENS.sol";

import "../SystemAccessControl.sol";
import "./ITokenFactory.sol";
import "./IWalletFactory.sol";
import "./IOrganizationFactory.sol";

/**
 * The System Registrar interface
 */
interface ISystemRegistrar {
	// Returns the instance of the current system's AccessControl contract
	function accessControl() external view returns (SystemAccessControl);

	// Returns the instance of the current system's TokenFactory contract
	function tokenFactory() external view returns (ITokenFactory);

	// Returns the instance of the current system's WalletFactory contract
	function walletFactory() external view returns (IWalletFactory);

	// Returns the instance of the current system's OrganiztionFactory contract
	function organizationFactory() external view returns (IOrganizationFactory);

	// Returns the registered address of the given node
	function addr(bytes32 node) external view returns (address);

	// Returns the registered role of the given account
	function role(address account) external view returns (bytes32);

	// Returns the instance of the current ENS contract
	function ens() external view returns (ENS);

	// Gives Registar control to other address
	function setApprovalForAll(address operator, bool approved) external;

	// Registers the given label hash at the specified address
	// Will be resolved at `[label].contracts`, eg. `access-control.contracts`
	// Only SUPER_ADMIN accounts can call this method
	function registerContract(bytes32 label, address contractAddress) external;

	// Registers the given account at the specified address, w/ the specified
	// role (as bytes32, so a hash)
	// Will be resolved at `[account_address].accounts`, eg. `0xdeadbeef.accounts`
	// Only USER_ADMIN || SUPER_ADMIN accounts can call this method
	function registerAccount(address account, bytes32 newRole) external;

	// Registers the given ogranization's label (hash of the id for example) at the specified address
	// Will be resolved at `[account_id].org`, eg. `wfp.org`
	// Only SUPER_ADMIN accounts can call this method
	function registerOrganization(bytes32 label, address orgAddress) external;

	// Creates a new label on any designated registar
	// Does not set address
	// Will be resolved at non hashed label.node
	// Only proper admin for resolver can call this method
	function registerRecord(bytes32 label, bytes32 node) external;
}
