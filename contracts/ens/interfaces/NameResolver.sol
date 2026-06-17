// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./ResolverBase.sol";

abstract contract NameResolver is ResolverBase {
    bytes4 private constant NAME_INTERFACE_ID = 0x691f3431;

    event NameChanged(bytes32 indexed node, string name);

    mapping(bytes32 => string) private _names;

    function setName(bytes32 node, string calldata name_) external authorised(node) {
        _names[node] = name_;
        emit NameChanged(node, name_);
    }

    function name(bytes32 node) external view returns (string memory) {
        return _names[node];
    }

    function supportsInterface(bytes4 interfaceID) public pure virtual override returns (bool) {
        return interfaceID == NAME_INTERFACE_ID || super.supportsInterface(interfaceID);
    }
}
