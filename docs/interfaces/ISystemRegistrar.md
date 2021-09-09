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




### `ens() → contract ENS` (external)

Returns the instance of the current ENS contract



### `resolver(bytes32 node) → address` (external)

Returns the address of the given node's resolver




### `registerContract(bytes32 label, address contractAddress)` (external)



Register a contract at the specified address with the specified label
The contract address will be available at `label.contracts`


### `registerOrganization(bytes32 label, address orgAddress)` (external)



Register an organization at the specified address with the specified label
The contract address will be available at `label.org`. Also adds address to organization list


### `registerId(bytes32 id, address account)` (external)



Register an account at the specified address. Only proper admin can cal this

### `getOrganizaitonAt(uint256 index)` (external)


Returns organization address at index


### `getOrganizaitonLength()` (external)


Returns organization list length
