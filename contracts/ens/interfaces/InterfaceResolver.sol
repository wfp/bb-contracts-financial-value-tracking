// SPDX-License-Identifier: AGPL-3.0-only
// NOTE: This is a minimal inlined implementation of ENS functionality.
// The original @ensdomains/ens (v0.6.0) and @ensdomains/resolvers (v0.3.0)
// packages target Solidity 0.4.x/0.5.x and cannot compile with solc 0.8.35.
// Only the subset of ENS used by SystemRegistrar is reproduced here.
pragma solidity ^0.8.35;

import "./ResolverBase.sol";

abstract contract InterfaceResolver is ResolverBase {
    bytes4 private constant INTERFACE_INTERFACE_ID = 0x01ffc9a7;

    event InterfaceChanged(bytes32 indexed node, bytes4 indexed interfaceID, address implementer);

    mapping(bytes32 => mapping(bytes4 => address)) private _interfaces;

    function setInterface(bytes32 node, bytes4 iface, address implementer) external authorised(node) {
        _interfaces[node][iface] = implementer;
        emit InterfaceChanged(node, iface, implementer);
    }

    function interfaceImplementer(bytes32 node, bytes4 iface) external view returns (address) {
        return _interfaces[node][iface];
    }

    function supportsInterface(bytes4 interfaceID) public pure virtual override returns (bool) {
        return interfaceID == INTERFACE_INTERFACE_ID || super.supportsInterface(interfaceID);
    }
}
