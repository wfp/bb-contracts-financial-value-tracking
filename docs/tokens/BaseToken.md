## `BaseToken`





### `onlyAdmin()`



Throws if called by any account that is not an admin in the organization or the organization itself

### `whenNotPaused()`



Throws if called when organization contract is paused


### `constructor(bytes32 _category, string _name, string _symbol, uint8 _decimals, address _org)` (public)





### `organization() → address` (public)



Returns the address of the registered Organization (this should be immutable)

### `categories() → bytes32[]` (public)



Returns the list of this token's categories

### `isValidCategory(bytes32 category) → bool` (public)



Returns whether the given category is valid for this token
A category could be eg. `keccak256("FOOD")`

### `globalAccounting() → uint256 minted, uint256 burned` (public)



Returns the global accounting values for `totalMinted` and `totalBurned`
Note that this should always be true:
   - `totalSupply == totalMinted - totalBurned`
   - `totalBurned <= totalMinted`

### `roleAccounting(bytes32 role) → uint256 minted, uint256 burned, uint256 spendIn, uint256 spendOut, uint256 adjustIn, uint256 adjustOut` (public)



Returns the accounting data for a specific role.

### `transfer(address recipient, uint256 amount) → bool` (public)



See {IERC20-transfer}.
Requirements:
- `recipient` cannot be the zero address.
- the caller must have a balance of at least `amount`.

### `transferFrom(address sender, address recipient, uint256 amount) → bool` (public)



See {IERC20-transferFrom}.
Emits an {Approval} event indicating the updated allowance. This is not
required by the EIP. See the note at the beginning of {ERC20}.
Requirements:
- `sender` and `recipient` cannot be the zero address.
- `sender` must have a balance of at least `amount`.
- the caller must have allowance for ``sender``'s tokens of at least
`amount`.

### `send(address sender, address recipient, uint256 amount) → bool` (public)



Moves `amount` tokens from `sender` to `recipient` without using the
allowance mechanism, but enforcing the caller to be the organization contract.
This will enforce the transfer validity, and will update the `spend` accounting for the accounts
Returns a boolean value indicating whether the operation succeeded.

Emits a {IERC20-Transfer} event.

Requirements:
- the caller must be the `organization()` account

### `adjust(address sender, address recipient, uint256 amount) → bool` (public)



Moves `amount` tokens from `sender` to `recipient` without using the
allowance mechanism, but enforcing the caller to be the organization contract.
This will **not** enforce the transfer validity, and will update the `adjust` accounting for the accounts
Returns a boolean value indicating whether the operation succeeded.

Emits a {IERC20-Transfer} event.

Requirements:
- the caller must be the `organization()` account

### `mint(address account, uint256 amount) → bool` (public)



Creates `amount` tokens and assigns them to `account`, increasing
the total supply.

Emits {Minted} and {IERC20-Transfer} events.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
- `account` cannot be the zero address.

### `burn(address account, uint256 amount) → bool` (public)



Removes `amount` tokens and from `account`, decreasing the total supply.

Emits {Burned} and {IERC20-Transfer} events.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
- `account` cannot be the zero address.

### `addCategory(bytes32 category)` (public)



Add a new category as valid for this token

Emits {AddedCategory} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself

### `removeCategory(bytes32 category)` (public)



Removes category as valid for this token

Emits {RemovedCategory} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself

### `_role(address _account) → bytes32` (internal)



Returns the `role` registered with the given account. Returns `0x0` for the
null account.

### `_updateSpendAccounting(address from, address to, uint256 amount)` (internal)



Update the `spend` accounting data for the from and to roles accordingly

### `_updateAdjustAccounting(address from, address to, uint256 amount)` (internal)



Update the `adjust` accounting data for the from and to roles accordingly

### `_mint(address account, uint256 amount)` (internal)



Override the `_mint` method to update accouting data

### `_burn(address account, uint256 amount)` (internal)



Override the `_burn` method to update accouting data

### `_isValidTransfer(address from, address to, uint256 amount)` (internal)



Ensure that a transfer is valid, given the `from` and `to` accounts. This can be extended
in any Token extending this contract, in order to add new transfer validity checks (cf. ExpiringToken)

### `_addCategory(bytes32 category)` (internal)



Add a category to the `_categories` set and emit an event, only if not already set

### `_removeCategory(bytes32 category)` (internal)



Remove a category from the `_categories` set and emit an event, only if already set


