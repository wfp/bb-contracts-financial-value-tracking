// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "@ensdomains/resolvers/contracts/ResolverBase.sol";


abstract contract RoleResolver is ResolverBase {
    bytes4 constant private ROLE_INTERFACE_ID = 0xaad632a3;

    event RoleChanged(bytes32 indexed node, bytes32 role);

    mapping(bytes32=>bytes32) roles;

    /**
     * Sets the role associated with an ENS node.
     * @param node The node to update.
     * @param newRole The role to set.
     */
    function setRole(bytes32 node, bytes32 newRole) external authorised(node) {
        roles[node] = newRole;
        emit RoleChanged(node, newRole);
    }

    /**
     * Returns the role associated with an ENS node.
     * @param node The ENS node to query.
     * @return The associated role.
     */
    function role(bytes32 node) external view returns (bytes32) {
        return roles[node];
    }

    function supportsInterface(bytes4 interfaceID) virtual override public pure returns(bool) {
        return interfaceID == ROLE_INTERFACE_ID || super.supportsInterface(interfaceID);
    }
}
