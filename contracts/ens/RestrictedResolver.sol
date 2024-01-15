// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

// https://github.com/ensdomains/resolvers/releases/tag/v0.3.0
// A collection of resolvers contracts for ENS domains - v0.3.0
// https://github.com/ensdomains/resolvers/tree/f7d62ab04bfe1692a4344f6f1d31ff81315a98c3
import "@ensdomains/resolvers/contracts/profiles/AddrResolver.sol";
import "@ensdomains/resolvers/contracts/profiles/InterfaceResolver.sol";
import "@ensdomains/resolvers/contracts/profiles/NameResolver.sol";
import "@ensdomains/resolvers/contracts/profiles/TextResolver.sol";

import "../interfaces/ISystemRegistrar.sol";
import "./RoleResolver.sol";

/**
 * A simple resolver for address, interface, name, text and role;
 * Restrict authorisation to the given role, checked on the SystemRegistrar's AccesControl contract
 */
contract RestrictedResolver is AddrResolver, InterfaceResolver, NameResolver, RoleResolver, TextResolver {
	ISystemRegistrar public immutable registrar;
	bytes32 public immutable authorisedRole;

	constructor(ISystemRegistrar _registrar, bytes32 _authorisedRole) {
		registrar = _registrar;
		authorisedRole = _authorisedRole;
	}

	/**
	 * @dev Returns whether the sender is authorised to modify this Resolver. It checks the system's
	 * access-control contract against the set role to check ; or if the sender is the registrar
	 */
	function isAuthorised(bytes32 node) internal view override returns (bool) {
		node; // Ignore unused-variable
		return msg.sender == address(registrar) || registrar.accessControl().hasRole(authorisedRole, msg.sender);
	}

	/// @inheritdoc InterfaceResolver
	function supportsInterface(bytes4 interfaceID)
		public
		pure
		virtual
		override(AddrResolver, InterfaceResolver, NameResolver, RoleResolver, TextResolver)
		returns (bool)
	{
		return super.supportsInterface(interfaceID);
	}
}
