// SPDX-License-Identifier: AGPL-3.0-only
// NOTE: This is a minimal inlined implementation of ENS functionality.
// The original @ensdomains/ens (v0.6.0) and @ensdomains/resolvers (v0.3.0)
// packages target Solidity 0.4.x/0.5.x and cannot compile with solc 0.8.35.
// Only the subset of ENS used by SystemRegistrar is reproduced here.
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
