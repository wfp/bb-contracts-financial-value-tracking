// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "@ensdomains/ens/contracts/ENSRegistry.sol";
import "@ensdomains/ens/contracts/ENS.sol";
import "@ensdomains/resolvers/contracts/profiles/AddrResolver.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";


import "./RestrictedResolver.sol";
import "./RoleResolver.sol";
import "../interfaces/ISystemRegistrar.sol";


/**
 * The System ENS registry contract.
 */
contract SystemRegistrar is ISystemRegistrar, SystemRoles {
	// namehash("contracts")
	bytes32 public constant CONTRACTS_NODE = 0x7834ba3f1c01ec58f9c09c64f953152574267a74f46d0b60675abd2a214e4013;
	// namehash("accounts")
	bytes32 public constant ACCOUNTS_NODE = 0x54fc5d92432e436d536d6cca7ffb80f19a849af5ebbf741048cecb17cd11c3e3;
	// namehash("org")
	bytes32 public constant ORGANIZATION_NODE = 0xa191b3258591469a2def6d7c4d6134b24408f9642d8b1da3530d1d668083070e;
	// namehash("access-control.contracts")
	bytes32 public constant ACCESS_CONTROL_NODE = 0x9487981f759f184cea1a85d55b7e4d713b1f5b481d9896e45e12b9b66d68a4d6;

	// keccak256("contracts")
	bytes32 public constant CONTRACTS_LABEL = 0x2c3fc6f0fbafda851ab189a57d8b6d637fc05d74783bfd979a60cc05d3b6729b;
	// keccak256("accounts")
	bytes32 public constant ACCOUNTS_LABEL = 0xb49548895969266b36b5540e07e2b69e5614838308c612e83939ae632bef5424;
	// keccak256("org")
	bytes32 public constant ORGANIZATION_LABEL = 0x5768f996d53a8ccd5c92503083fe22a3e05791d56896c81d7c0713c3c42e5dee;
	// keccak256("access-control")
	bytes32 public constant ACCESS_CONTROL_LABEL = 0x64617ee3c6a0361a9a8223334a8f2dacd3fe2087125e4536dd1d8f73178934e8;

	ENS public override ens;

	modifier isSuperAdmin() {
		require(this.accessControl().hasRole(SUPER_ADMIN_ROLE, msg.sender), "SystemRegistry: not authorised");
		_;
	}

	modifier isUserAdmin() {
		SystemAccessControl accessContol = this.accessControl();
		require(accessContol.hasRole(SUPER_ADMIN_ROLE, msg.sender) || accessContol.hasRole(USER_ADMIN, msg.sender), "SystemRegistry: not authorised");
		_;
	}

	constructor(address _accessControl) {
		ens = new ENSRegistry();

		// Create a new RestrictedResolver for the `contracts` domain
		RestrictedResolver contractsResolver = new RestrictedResolver(this, SUPER_ADMIN_ROLE);
		RestrictedResolver accountsResolver = new RestrictedResolver(this, USER_ADMIN);
		RestrictedResolver organizationResolver = new RestrictedResolver(this, SUPER_ADMIN_ROLE);

		ens.setSubnodeRecord(0x0, CONTRACTS_LABEL, address(this), address(contractsResolver), 0);
		ens.setSubnodeRecord(0x0, ACCOUNTS_LABEL, address(this), address(accountsResolver), 0);
		ens.setSubnodeRecord(0x0, ORGANIZATION_LABEL, address(this), address(organizationResolver), 0);

		_registerAddress(ACCESS_CONTROL_LABEL, _accessControl, CONTRACTS_NODE);
	}

	/**
     * @dev Returns the address associated with the specified node
     * @param node The specified node.
     * @return The associated address.
     */
	function addr(bytes32 node) public view override returns(address) {
		AddrResolver resolver = AddrResolver(ens.resolver(node));
		// If no resolver is set, return the empty address
		if (address(resolver) == address(0x0)) {
			return address(0x0);
		}
		return resolver.addr(node);
	}

	/**
     * @dev Returns the role associated with the specified node
     * @param node The specified node.
     * @return The associated role.
     */
	function role(bytes32 node) public view override returns(bytes32) {
		RoleResolver resolver = RoleResolver(ens.resolver(node));
		// If no resolver is set, return the empty address
		if (address(resolver) == address(0x0)) {
			return bytes32(0x0);
		}
		return resolver.role(node);
	}

	/**
     * @dev Returns the address of the give node
     * @param node The specified node.
     * @return The associated address.
     */
	function resolver(bytes32 node) external virtual view returns (address) {
		return ens.resolver(node);
	}

	/**
     * @dev Returns the current SystemAccessControl contract
     * @return The SystemAccessControl address.
     */
    function accessControl() public view override returns(SystemAccessControl) {
		address acAddress = addr(ACCESS_CONTROL_NODE);
		require(acAddress != address(0x0), "SystemRegistrar: SystemAccessControl is not set");
		return SystemAccessControl(acAddress);
	}

	/**
     * @dev Register a contract at the specified address with the specified label
	 * The contract address will be available at `label.contracts`
     * @param label The hash of the label specifying the subnode.
     * @param accountAddress The address of the contract to register.
     */
    function registerAccount(bytes32 label, address accountAddress) public override isUserAdmin {
		_registerAddress(label, accountAddress, ACCOUNTS_NODE);
	}

	/**
     * @dev Register a contract at the specified address with the specified label
	 * The contract address will be available at `label.contracts`
     * @param label The hash of the label specifying the subnode.
     * @param organizationAddress The address of the contract to register.
     */
    function registerOrganization(bytes32 label, address organizationAddress) public override isSuperAdmin {
		_registerAddress(label, organizationAddress, ORGANIZATION_NODE);
	}

	/**
     * @dev Register a contract at the specified address with the specified label
	 * The contract address will be available at `label.contracts`
     * @param label The hash of the label specifying the subnode.
     * @param contractAddress The address of the contract to register.
     */
    function registerContract(bytes32 label, address contractAddress) public override isSuperAdmin {
		_registerAddress(label, contractAddress, CONTRACTS_NODE);
	}

    function _registerAddress(bytes32 label, address targetAddress, bytes32 node) internal {
		// Query the Resolver for the `contracts` domain
		RestrictedResolver resolver = RestrictedResolver(ens.resolver(node));
		// Add a new record for the given label
		ens.setSubnodeRecord(node, label, address(this), address(resolver), 0);
		// Set the contract address in the resolver
		bytes32 addressNode = keccak256(abi.encodePacked(node, label));
		resolver.setAddr(addressNode, targetAddress);
	}
}
