pragma solidity ^0.6.1;
pragma experimental ABIEncoderV2;

import "./BuildingBlocksV2.sol";


contract BuildingBlocksV2_Tests is BuildingBlocksV2 {
    int256 _time_delta = 0;

    // Returns a stored time value
    function getTime() public override view returns(uint) {
        /* solium-disable-next-line security/no-block-members */
        return uint256(int256(block.timestamp) + _time_delta);
    }

    // Get the current time delta (in seconds)
    function getTimeDelta() public view returns (int256) {
        return _time_delta;
    }

    // Update the time delta (in seconds)
    function setTimeDelta(int256 time_delta) public {
        _time_delta = time_delta;
    }
}
