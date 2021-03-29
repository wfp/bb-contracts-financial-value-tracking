## `ISystemRegistrar`

The System Registrar interface




### `accessControl() → contract SystemAccessControl` (external)

Returns the current SystemAccessControl contract. Throws if it's not set.




### `tokenFactory() → contract ITokenFactory` (external)

Returns the current TokenFactory contract. Throws if it's not set.




### `walletFactory() → contract IWalletFactory` (external)

Returns the current WalletFactory contract. Throws if it's not set.




### `addr(bytes32 node) → address` (external)

Returns the address associated with the specified node




### `role(address account) → bytes32` (external)

Returns the role associated with the specified account




### `ens() → contract ENS` (external)

Returns the instance of the current ENS contract



### `resolver(bytes32 node) → address` (external)

Returns the address of the given node's resolver




### `registerContract(bytes32 label, address contractAddress)` (external)



Register a contract at the specified address with the specified label
The contract address will be available at `label.contracts`


### `registerAccount(address account, bytes32 newRole)` (external)



Register an account with the specified address, with the specified role.


### `registerOrganization(bytes32 label, address orgAddress)` (external)



Register an organization at the specified address with the specified label
The contract address will be available at `label.org`



