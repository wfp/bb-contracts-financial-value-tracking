pragma solidity ^0.4.18;

contract Dispatcher {
    address public dest;
    address owner;

    //Only owner can call
    modifier only_owner(){
        require(msg.sender == owner);
        _;
    }

    //Constructor function
    function Dispatcher(address _target)
    public
    {
       owner = msg.sender;
       dest = _target;
        _target.delegatecall(bytes4(keccak256("initialize()")));
    }

    //fallback function - all transactions to functions not in this contract are routed through here.
    function()
    public
    payable
    {
        var target = dest;
        assembly {
            calldatacopy(0x0, 0x0, calldatasize)
            let a := delegatecall(sub(gas, 10000), target, 0, calldatasize, 0, 0)
            returndatacopy(0, 0, returndatasize)
            return(0, returndatasize)
        }
    }

    //Sets a new smart contract for code.
    function replace(address _target)
    public
    only_owner
    {
        dest = _target;
        _target.delegatecall(bytes4(keccak256("initialize()")));
        Replace(_target);
    }
    //allows owner to set a new owner.
    function changeOwner(address _newOwner)
    public
    only_owner
    {
        owner = _newOwner;
        ChangeOwner(_newOwner);
    }

    //Events
    event ChangeOwner(address indexed _newOwner);
    event Replace(address indexed _target);
}
