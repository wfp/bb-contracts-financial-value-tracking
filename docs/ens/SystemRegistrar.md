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


### `registerId(bytes32 id, address org, address account, address[] orgs)` (external)



Register an Id with a specified address for an organization.
Only proper org admin can call this. Also stores a mapping of all
Ids if it is the first time the ID is being used for an org.
Will check all orgs if blank array, or can check targeted orgs.


### `getAllOrgs() -> address[]` (external)


returns all the orgs of the system

### `getIdForEveryOrg(address[] orgs, bytes32 id) -> (address[], address[])` (external)


returns the address related to the id for every org
orgs left blank will run for all orgs, or targeted amount


### `getAllIds(uin256 from , uint256 to) -> bytes32[] memory` (external)


returns all ids in the system
from and to set to 0 will return all ids

### `getAllIdsForOrg(uint256 fromId, uint256 toId, address[] orgs) -> (bytes32[] memory, address[][] memory, address[][] memory)` (external)


 returns the Id and the associated orgs it is listed in and the addresses related to said orgs
 orgs left blank will run for all orgs, or targeted amount

 ### `getOrganizaitonAt(uint256 index)` (external)


Returns organization address at index


### `getOrganizaitonLength()` (external)


Returns organization list length


### `_label(address account) → bytes32` (internal)




### `_role(bytes32 node) → bytes32` (internal)





### `_registerRecord(bytes32 label, bytes32 node)` (internal)





### `_registerAddress(bytes32 label, address targetAddress, bytes32 node)` (internal)





### `_registerRole(bytes32 label, bytes32 targetRole, bytes32 node)` (internal)






