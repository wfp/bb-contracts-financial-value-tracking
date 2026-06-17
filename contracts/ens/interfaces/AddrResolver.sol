// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./ResolverBase.sol";

abstract contract AddrResolver is ResolverBase {
    bytes4 private constant ADDR_INTERFACE_ID = 0x3b3b57de;

    event AddrChanged(bytes32 indexed node, address a);

    mapping(bytes32 => address) private _addresses;

    function setAddr(bytes32 node, address addr_) external authorised(node) {
        _addresses[node] = addr_;
        emit AddrChanged(node, addr_);
    }

    function addr(bytes32 node) public view returns (address) {
        return _addresses[node];
    }

    function supportsInterface(bytes4 interfaceID) public pure virtual override returns (bool) {
        return interfaceID == ADDR_INTERFACE_ID || super.supportsInterface(interfaceID);
    }
}
