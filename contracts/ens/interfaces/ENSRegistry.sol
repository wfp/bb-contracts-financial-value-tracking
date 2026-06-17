// SPDX-License-Identifier: AGPL-3.0-only
// NOTE: This is a minimal inlined implementation of ENS functionality.
// The original @ensdomains/ens (v0.6.0) and @ensdomains/resolvers (v0.3.0)
// packages target Solidity 0.4.x/0.5.x and cannot compile with solc 0.8.35.
// Only the subset of ENS used by SystemRegistrar is reproduced here.
pragma solidity ^0.8.35;

import "./ENS.sol";

contract ENSRegistry is ENS {
    struct Record {
        address owner;
        address resolver;
        uint64 ttl;
    }

    mapping(bytes32 => Record) private records;
    mapping(address => mapping(address => bool)) private operators;

    modifier authorised(bytes32 node) {
        address nodeOwner = records[node].owner;
        require(nodeOwner == msg.sender || operators[nodeOwner][msg.sender], "ENSRegistry: not authorised");
        _;
    }

    constructor() {
        records[0x0].owner = msg.sender;
    }

    function setRecord(bytes32 node, address owner_, address resolver_, uint64 ttl_) external override {
        setOwner(node, owner_);
        _setResolverAndTTL(node, resolver_, ttl_);
    }

    function setSubnodeRecord(bytes32 node, bytes32 label, address owner_, address resolver_, uint64 ttl_) external override authorised(node) {
        bytes32 subnode = keccak256(abi.encodePacked(node, label));
        records[subnode].owner = owner_;
        records[subnode].resolver = resolver_;
        records[subnode].ttl = ttl_;
        emit NewOwner(node, label, owner_);
        emit NewResolver(subnode, resolver_);
        emit NewTTL(subnode, ttl_);
    }

    function setSubnodeOwner(bytes32 node, bytes32 label, address owner_) external override authorised(node) returns (bytes32) {
        bytes32 subnode = keccak256(abi.encodePacked(node, label));
        records[subnode].owner = owner_;
        emit NewOwner(node, label, owner_);
        return subnode;
    }

    function setResolver(bytes32 node, address resolver_) external override authorised(node) {
        records[node].resolver = resolver_;
        emit NewResolver(node, resolver_);
    }

    function setOwner(bytes32 node, address owner_) public override authorised(node) {
        records[node].owner = owner_;
        emit Transfer(node, owner_);
    }

    function setTTL(bytes32 node, uint64 ttl_) external override authorised(node) {
        records[node].ttl = ttl_;
        emit NewTTL(node, ttl_);
    }

    function setApprovalForAll(address operator, bool approved) external override {
        operators[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }

    function owner(bytes32 node) public view override returns (address) {
        return records[node].owner;
    }

    function resolver(bytes32 node) public view override returns (address) {
        return records[node].resolver;
    }

    function ttl(bytes32 node) public view override returns (uint64) {
        return records[node].ttl;
    }

    function recordExists(bytes32 node) public view override returns (bool) {
        return records[node].owner != address(0);
    }

    function isApprovedForAll(address owner_, address operator) external view override returns (bool) {
        return operators[owner_][operator];
    }

    function _setResolverAndTTL(bytes32 node, address resolver_, uint64 ttl_) internal {
        if (resolver_ != records[node].resolver) {
            records[node].resolver = resolver_;
            emit NewResolver(node, resolver_);
        }
        if (ttl_ != records[node].ttl) {
            records[node].ttl = ttl_;
            emit NewTTL(node, ttl_);
        }
    }
}
