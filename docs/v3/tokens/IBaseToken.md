## `IBaseToken`






### `organization() → address` (external)



Returns the address of the registered Organization (this should be immutable)

### `freeBalanceOf(address account) → uint256 amount` (external)



Returns unlocked/free tokens held by an address ; those are tokens that can be spent


### `lockedBalanceOf(address account) → uint256 amount` (external)



Returns tokens locked for a specified address


### `totalAccounting() → uint256 minted, uint256 burned, uint256 locked` (external)



Returns the total accounting values for `totalMinted`, `totalBurned` and
`totalLocked`.
Note that this should always be true:
   - `totalSupply == totalMinted - totalBurned`
   - `totalBurned <= totalMinted`
   - `totalLocked <= totalSupply`

### `accountingFor(bytes32 role) → uint256 minted, uint256 burned, int256 balances` (external)



Returns the accounting data for a specific role. `balances` can be negative if the role
of an account is modified (eg. `BENEF` gets 10 tokens via mint, the account changes to `BENEF_BIS`
and spends 5 tokens ; `BENEF_BIS` balances will then be -5 and `BENEF` 10)

### `send(address sender, address recipient, uint256 amount) → bool` (external)



Moves `amount` tokens from `sender` to `recipient` using the
allowance mechanism with the given txid. `amount` is then deducted
from the caller's allowance.
Returns a boolean value indicating whether the operation succeeded.

Emits a {IERC20-Transfer} event.

Requirements:
- the caller must be the `organization()` account

### `lock(address account, uint256 amount) → bool` (external)



Locks `amount` tokens for the specified `account`

Emits a {Locked} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
- `account` cannot be the zero address.

### `unlock(address account, uint256 amount) → bool` (external)



Unlocks `amount` tokens from the specified `account`

Emits a {Unlocked} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
- `account` cannot be the zero address.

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


### `Sent(address sender, address recipient, bytes32 txid, uint256 value)`



Emitted when `value` tokens are moved from one account (`sender`) to
another (`recipient`) with the specified txid.

Note that `value` may be zero.

### `Locked(address to, uint256 amount)`



Emitted when new tokens are minted to the `to` account

### `Unlocked(address from, uint256 amount)`



Emitted when tokens are burnt from the `from` account

### `Minted(address to, uint256 amount)`



Emitted when new tokens are minted to the `to` account

### `Burned(address from, uint256 amount)`



Emitted when tokens are burnt from the `from` account

