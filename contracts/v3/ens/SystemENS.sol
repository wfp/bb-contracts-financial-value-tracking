// SPDX-License-Identifier: BSD-2
pragma solidity ^0.7.0;

import "@ensdomains/ens/contracts/ENS.sol";

import "../SystemAccessControl.sol";

/**
 * The System ENS interface
 */
interface SystemENS {
    function accessControl() external view returns(SystemAccessControl);
    function addr(bytes32 node) external view returns(address);
    function ens() external view returns(ENS);

    function registerContract(bytes32 label, address contractAddress) external;
}
