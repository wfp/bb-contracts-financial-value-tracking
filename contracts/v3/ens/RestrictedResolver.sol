// SPDX-License-Identifier: BSD-2
pragma solidity ^0.7.0;

import "@ensdomains/resolvers/contracts/profiles/AddrResolver.sol";
import "@ensdomains/resolvers/contracts/profiles/InterfaceResolver.sol";
import "@ensdomains/resolvers/contracts/profiles/NameResolver.sol";
import "@ensdomains/resolvers/contracts/profiles/TextResolver.sol";

import "@openzeppelin/contracts/contracts/access/AccessControl.sol";

import "./SystemENS.sol";

/**
 * A simple resolver for address, interface, name and text;
 * Restrict authorisation to the given role, checked on the SystemENS AccesControl contract
 */
contract RestrictedResolver is AddrResolver, InterfaceResolver, NameResolver, TextResolver {
	SystemENS public immutable registry;
	bytes32 public immutable authorisedRole;

	constructor(SystemENS _registry, bytes32 _authorisedRole) {
		registry = _registry;
		authorisedRole = _authorisedRole;
	}

	/**
	 * @dev Returns whether the sender is authorised to modify this Resolver. It checks the system's
	 * access-control contract against the set role to check ; or if the sender is the registry
	 */
	function isAuthorised(bytes32 node) internal override view returns(bool) {
		node; // Ignore unused-variable
        return msg.sender == address(registry) || registry.accessControl().hasRole(authorisedRole, msg.sender);
    }

    function supportsInterface(bytes4 interfaceID) virtual override(AddrResolver, InterfaceResolver, NameResolver, TextResolver) public pure returns(bool) {
        return super.supportsInterface(interfaceID);
    }
}
