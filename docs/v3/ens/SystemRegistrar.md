## `SystemRegistrar`

The System ENS registry contract.



### `isAuthorised()`






### `constructor(address _accessControl)` (public)





### `registerContract(bytes32 label, address contractAddress)` (public)



Register a contract at the specified address with the specified label
The contract address will be available at `label.contracts`


### `addr(bytes32 node) → address` (public)



Returns the address associated with the specified node


### `accessControl() → contract SystemAccessControl` (public)



Returns the current SystemAccessControl contract


### `_registerContract(bytes32 label, address contractAddress)` (internal)






