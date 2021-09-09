## `IBaseToken`






### `organization() → address` (external)



Returns the address of the registered Organization (this should be immutable)

### `categories() → bytes32[]` (external)



Returns the list of this token's categories


### `validity() → uint256 validFrom, uint256 validUntil` (external)



Returns the current token's validity period (valid from and to),
as a UNIX timestamp (in s.). Returns (0,0) if does not expire


### `isValidCategory(bytes32 category) → bool` (external)



Returns whether the given category is valid for this token
A category could be eg. `keccak256("FOOD")`

### `globalAccounting() → uint256 minted, uint256 burned` (external)



Returns the global accounting values for `totalMinted` and `totalBurned`
Note that this should always be true:
   - `totalSupply == totalMinted - totalBurned`
   - `totalBurned <= totalMinted`

### `roleAccounting(bytes32 role) → uint256 minted, uint256 burned, uint256 spendIn, uint256 spendOut, uint256 adjustIn, uint256 adjustOut` (external)



Returns the accounting data for a specific role.

### `forceTransfer(address sender, address recipient, uint256 amount, bool checkValidity, bool isAdjust) → bool` (external)



Moves `amount` tokens from `sender` to `recipient` without using the
allowance mechanism, but enforcing the caller to be the organization contract.
This will enforce the transfer validity if check validity is true.

If adjust updates adjust accounting, if not updates spend Accounting

Emits a {IERC20-Transfer} event.

Requirements:
- the caller must be the `organization()` account


### `mint(address account, uint256 amount) → bool` (external)



Creates `amount` tokens and assigns them to `account`, increasing
the total supply.

Emits {Minted} and {IERC20-Transfer} events.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
- `account` cannot be the zero address.

### `burn(address account, uint256 amount) → bool` (external)



Removes `amount` tokens and from `account`, decreasing the total supply.

Emits {Burned} and {IERC20-Transfer} events.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
- `account` cannot be the zero address.

### `addCategory(bytes32 category)` (external)



Add a new category as valid for this token

Emits {AddedCategory} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself

### `removeCategory(bytes32 category)` (external)



Removes category as valid for this token

Emits {RemovedCategory} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself

### `changeOrganization(address _newOrganization)` (external)

allows the organization to be upgraded but this is super dangerous. Interfaces need to be maintained.

### `edit(bool _editing)` (external)

sets the status in or out of editing state

### `setMetadata(bytes32 _metadata)` (external)

sets the metadata

### `setRoleAccounting(bytes32 indexed role, uint256 minted, uint256 burned, uint256 spendIn,uint256 spendOut, uint256 adjustIn, uint256 adjustOut);`


Sets the role accounting when in edit stage and from org admin


### `setGlobalAccounting(uint256 minted, uint256 burned);`



set global accounting when in edit state and from org admin


### `Minted(address to, uint256 amount)`



Emitted when new tokens are minted to the `to` account

### `Burned(address from, uint256 amount)`



Emitted when tokens are burnt from the `from` account

### `AddedCategory(bytes32 category)`



Emitted when a new category is added

### `RemovedCategory(bytes32 category)`



Emitted when a category is removed


### `RoleAccountingEdited(bytes32 indexed role, uint256 minted, uint256 burned, uint256 spendIn,uint256 spendOut, uint256 adjustIn, uint256 adjustOut);`


Emitted when role accounting is changed


### `GlobalAccountingEdited(uint256 minted, uint256 burned);`



Emitted when global accounting is changed

### `MetadataChange(bytes32 metadata);`



Emitted when metadata is changed

