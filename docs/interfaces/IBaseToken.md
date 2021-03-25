## `IBaseToken`






### `organization() → address` (external)



Returns the address of the registered Organization (this should be immutable)

### `categories() → bytes32[]` (external)



Returns the list of this token's categories

### `isValidCategory(bytes32 category) → bool` (external)



Returns whether the given category is valid for this token
A category could be eg. `keccak256("FOOD")`

### `totalAccounting() → uint256 minted, uint256 burned` (external)



Returns the total accounting values for `totalMinted` and `totalBurned`
Note that this should always be true:
   - `totalSupply == totalMinted - totalBurned`
   - `totalBurned <= totalMinted`

### `accountingFor(bytes32 role) → uint256 minted, uint256 burned, int256 balances` (external)



Returns the accounting data for a specific role. `balances` can be negative if the role
of an account is modified (eg. `BENEF` gets 10 tokens via mint, the account changes to `BENEF_BIS`
and spends 5 tokens ; `BENEF_BIS` balances will then be -5 and `BENEF` 10)

### `send(address sender, address recipient, uint256 amount, bool checkValidity) → bool` (external)



Moves `amount` tokens from `sender` to `recipient` without using the
allowance mechanism, but enforcing the caller to be the organization contract.
A boolean flag (`checkValidity`) can be used to ensure the transfer validity or not (eg. forced transfer)
Returns a boolean value indicating whether the operation succeeded.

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


### `Minted(address to, uint256 amount)`



Emitted when new tokens are minted to the `to` account

### `Burned(address from, uint256 amount)`



Emitted when tokens are burnt from the `from` account

### `AddedCategory(bytes32 category)`



Emitted when a new category is added

### `RemovedCategory(bytes32 category)`



Emitted when a category is removed

