// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "@ensdomains/ens/contracts/ENS.sol";

import "../SystemAccessControl.sol";

/**
 * The System Registrar interface
 */
interface ISystemRegistrar {
	// Returns the instance of the current system's AccessControl contract
    function accessControl() external view returns(SystemAccessControl);

	// Returns the registered address of the given node
    function addr(bytes32 node) external view returns(address);

	// Returns the registered role of the given node
    function role(bytes32 node) external view returns(bytes32);

	// // Returns the registered node of the given account (saved as a Reverse entry)
    // function node(address account) external view returns(bytes32);

	// // Returns the registered role of the given account
    // function role(address account) external view returns(bytes32);

	// Returns the instance of the current ENS contract
    function ens() external view returns(ENS);

	// Registers the given label hash at the specified address
	// Will be resolved at `[label].contracts`, eg. `access-control.contracts`
	// Only SUPER_ADMIN accounts can call this method
    function registerContract(bytes32 label, address contractAddress) external;

	// Registers the given account's label (hash of id for example) at the specified address, w/ the specified
	// role (as bytes32, so a hash)
	// Will be resolved at `[account_id].accounts`, eg. `b1239.accounts`
	// Only USER_ADMIN || SUPER_ADMIN accounts can call this method
    function registerAccount(bytes32 label, address accountAddress) external;

	// Registers the given ogranization's label (hash of the id for example) at the specified address
	// Will be resolved at `[account_id].org`, eg. `wfp.org`
	// Only SUPER_ADMIN accounts can call this method
    function registerOrganization(bytes32 label, address orgAddress) external;
}
