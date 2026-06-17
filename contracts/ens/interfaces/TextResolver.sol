// SPDX-License-Identifier: AGPL-3.0-only
// NOTE: This is a minimal inlined implementation of ENS functionality.
// The original @ensdomains/ens (v0.6.0) and @ensdomains/resolvers (v0.3.0)
// packages target Solidity 0.4.x/0.5.x and cannot compile with solc 0.8.35.
// Only the subset of ENS used by SystemRegistrar is reproduced here.
pragma solidity ^0.8.35;

import "./ResolverBase.sol";

abstract contract TextResolver is ResolverBase {
    bytes4 private constant TEXT_INTERFACE_ID = 0x59d1d43c;

    event TextChanged(bytes32 indexed node, string indexed indexedKey, string key);

    mapping(bytes32 => mapping(string => string)) private _texts;

    function setText(bytes32 node, string calldata key, string calldata value) external authorised(node) {
        _texts[node][key] = value;
        emit TextChanged(node, key, key);
    }

    function text(bytes32 node, string calldata key) external view returns (string memory) {
        return _texts[node][key];
    }

    function supportsInterface(bytes4 interfaceID) public pure virtual override returns (bool) {
        return interfaceID == TEXT_INTERFACE_ID || super.supportsInterface(interfaceID);
    }
}
