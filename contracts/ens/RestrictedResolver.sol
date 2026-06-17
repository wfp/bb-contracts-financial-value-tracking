// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./interfaces/AddrResolver.sol";
import "./interfaces/InterfaceResolver.sol";
import "./interfaces/NameResolver.sol";
import "./interfaces/TextResolver.sol";
import "../interfaces/ISystemRegistrar.sol";
import "./RoleResolver.sol";

/**
 * A simple resolver for address, interface, name, text and role;
 * Restrict authorisation to the given role, checked on the SystemRegistrar's AccessControl contract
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
