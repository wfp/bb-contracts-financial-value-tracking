// SPDX-License-Identifier: BSD-2
pragma solidity ^0.7.0;

import "@ensdomains/ens/contracts/ENSRegistry.sol";
import "@ensdomains/ens/contracts/ENS.sol";
import "@ensdomains/resolvers/contracts/profiles/AddrResolver.sol";

import "../SystemAccessControl.sol";
import "./RestrictedResolver.sol";
import "./ISystemRegistrar.sol";

contract SystemRegistrar {
}

/**
 * The System ENS registry contract.
 */
contract SystemRegistrar is ISystemRegistrar, SystemRoles {
	// namehash("contracts")
	bytes32 public constant CONTRACTS_NODE = 0x7834ba3f1c01ec58f9c09c64f953152574267a74f46d0b60675abd2a214e4013;
	// namehash("access-control.contracts")
	bytes32 public constant ACCESS_CONTROL_NODE = 0x9487981f759f184cea1a85d55b7e4d713b1f5b481d9896e45e12b9b66d68a4d6;

	// keccak256("contracts")
	bytes32 public constant CONTRACTS_LABEL = 0x2c3fc6f0fbafda851ab189a57d8b6d637fc05d74783bfd979a60cc05d3b6729b;
	// keccak256("access-control")
	bytes32 public constant ACCESS_CONTROL_LABEL = 0x64617ee3c6a0361a9a8223334a8f2dacd3fe2087125e4536dd1d8f73178934e8;

	ENS public override ens;

	modifier isAuthorised() {
		require(this.accessControl().hasRole(SUPER_ADMIN_ROLE, msg.sender), "SystemRegistry: not authorised");
		_;
	}

	constructor(address _accessControl) {
		ens = new ENSRegistry();

		// Create a new RestrictedResolver for the `contracts` domain
		RestrictedResolver contractsResolver = new RestrictedResolver(this, SUPER_ADMIN_ROLE);
		ens.setSubnodeRecord(0x0, CONTRACTS_LABEL, address(this), address(contractsResolver), 0);

		_registerContract(ACCESS_CONTROL_LABEL, _accessControl);
	}

	/**
     * @dev Register a contract at the specified address with the specified label
	 * The contract address will be available at `label.contracts`
     * @param label The hash of the label specifying the subnode.
     * @param contractAddress The address of the contract to register.
     */
    function registerContract(bytes32 label, address contractAddress) public override isAuthorised {
		_registerContract(label, contractAddress);
	}

	/**
     * @dev Returns the address associated with the specified node
     * @param node The specified node.
     * @return The associated address.
     */
	function addr(bytes32 node) external view override returns(address) {
		AddrResolver resolver = AddrResolver(ens.resolver(node));
		// If no resolver is set, return the empty address
		if (address(resolver) == address(0x0)) {
			return address(0x0);
		}
		return resolver.addr(node);
	}

	/**
     * @dev Returns the current SystemAccessControl contract
     * @return The SystemAccessControl address.
     */
    function accessControl() external view override returns(SystemAccessControl) {
		address acAddress = this.addr(ACCESS_CONTROL_NODE);
		require(acAddress != address(0x0), "SystemRegistry: empty SystemAccessControl");
		return SystemAccessControl(acAddress);
	}

    function _registerContract(bytes32 label, address contractAddress) internal {
		// Query the Resolver for the `contracts` domain
		RestrictedResolver contractsResolver = RestrictedResolver(ens.resolver(CONTRACTS_NODE));
		// Add a new record for the given label
		ens.setSubnodeRecord(CONTRACTS_NODE, label, address(this), address(contractsResolver), 0);
		// Set the contract address in the resolver
		bytes32 contractNode = keccak256(abi.encodePacked(CONTRACTS_NODE, label));
		contractsResolver.setAddr(contractNode, contractAddress);
	}
}
