/**
 * Taken from https://github.com/OpenZeppelin/openzeppelin-solidity/blob/8dd92fd6cafe4e4ce7b8ae297a4ba1212ca21ca6/contracts/ownership/Ownable.sol
 */
pragma solidity ^0.6.1;

import "./v2/Errors.sol";

/**
 * @title Ownable
 * @dev The Ownable contract has an owner address, and provides basic authorization control
 * functions, this simplifies the implementation of "user permissions".
 */
contract Ownable is CustomErrors {
    address _owner;

    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    /**
     * @dev The Ownable constructor sets the original `owner` of the contract to the sender
     * account.
     */
    constructor () internal {
        _owner = msg.sender;
        emit OwnershipTransferred(address(0), _owner);
    }

    /**
     * @dev Throws if called by any account other than the owner.
     */
    modifier only_owner() {
        require(isOwner(), CustomErrors.ERROR_NOT_OWNER);
        _;
    }

    /**
     * @return true if `msg.sender` is the owner of the contract.
     */
    function isOwner() public view returns (bool) {
        return msg.sender == _owner;
    }

    /**
     * @return The address of the current owner
     */
    function getOwner() public view returns (address) {
        return _owner;
    }

    /**
     * @dev Allows the current owner to transfer control of the contract to a newOwner.
     * @param newOwner The address to transfer ownership to.
     */
    function transferOwnership(address newOwner) external only_owner {
        require(newOwner != address(0), CustomErrors.ERROR_INVALID_ADDRESS);
        emit OwnershipTransferred(_owner, newOwner);
        _owner = newOwner;
    }
}
