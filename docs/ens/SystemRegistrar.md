## `SystemRegistrar`

The System ENS registry contract.



### `onlyAdminManager()`



Checks that the caller has the `ADMIN_MANAGER_ROLE` role

### `onlyUserAdmin()`



Checks that the caller can register a new user (ie. Manager or User admins, as well as the WalletFactory contract)


### `accessControl() → contract SystemAccessControl` (public)

Returns the current SystemAccessControl contract. Throws if it's not set.




### `tokenFactory() → contract ITokenFactory` (public)

Returns the current TokenFactory contract. Throws if it's not set.




### `walletFactory() → contract IWalletFactory` (public)

Returns the current WalletFactory contract. Throws if it's not set.




### `addr(bytes32 node) → address` (public)

Returns the address associated with the specified node


### `resolver(bytes32 node) → address` (external)

Returns the address of the given node's resolver



### `registerOrganization(bytes32 label, address organization)` (public)



Register an organization at the specified address with the specified label
The contract address will be available at `label.org`


### `registerContract(bytes32 label, address contractAddress)` (public)



Register a contract at the specified address with the specified label
The contract address will be available at `label.contracts`


### `registerId(bytes32 id, address account)` (external)



Register an Id with a specified address. Only proper admin can cal this


### `getOrganizaitonAt(uint256 index)` (external)


Returns organization address at index


### `getOrganizaitonLength()` (external)


Returns organization list length


### `_label(address account) → bytes32` (internal)




### `_role(bytes32 node) → bytes32` (internal)





### `_registerRecord(bytes32 label, bytes32 node)` (internal)





### `_registerAddress(bytes32 label, address targetAddress, bytes32 node)` (internal)





### `_registerRole(bytes32 label, bytes32 targetRole, bytes32 node)` (internal)






