pragma solidity ^0.6.1;


/// Dummy contract that fails to initialize
contract Dummy {
    function initialize() external pure {
        require(false, "This contract should not initialize.");
    }
}
