// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

abstract contract ResolverBase {
    modifier authorised(bytes32 node) {
        require(isAuthorised(node), "ResolverBase: not authorised");
        _;
    }

    function isAuthorised(bytes32 node) internal view virtual returns (bool);

    function supportsInterface(bytes4 interfaceID) public pure virtual returns (bool) {
        return interfaceID == 0x01ffc9a7; // ERC165
    }
}
