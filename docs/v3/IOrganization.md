## `IOrganization`

The Organization interface
This contract should be mainly used as an operator for a set of tokens,
enabling mining, burning, transfers and cross-token swaps.
It is in same way a partial implementation of the ERC1155




### `isAdmin(address account) → bool` (external)



Returns whether the specified `account` is an admin of this Organization

### `role(address account) → bytes32` (external)



Returns the role of the specified `account`. This should be read from the System Reigstrar

### `isTransferAuthorized(bytes32 fromRole, bytes32 toRole) → bool` (external)



Returns whether `fromRole` is authorized to make transfers `toRole`

### `getTokensCount() → uint256` (external)



Returns the number of tokens registered. Can be used
together with {getTokenAt} to enumerate all tokens.

### `getTokenAt(uint256 index) → address token, bytes32 tokenId` (external)



Returns one of the token address and ID. `index` must be a
value between 0 and {getTokensCount}, non-inclusive.

Tokens are not sorted in any particular way.

WARNING: When using {getTokenAt} and {getTokensCount}, make sure
you perform all queries on the same block. See the following
https://forum.openzeppelin.com/t/iterating-over-elements-on-enumerableset-in-openzeppelin-contracts/2296[forum post]
for more information.

### `getTokenById(bytes32 tokenId) → address token` (external)



Returns the registered token address corresponding to the given ID.
Will return address(0x0) if not registered.

### `getTokenByAddress(address token) → bytes32 tokenId` (external)



Returns the registered token ID corresponding to the given address.
Will return bytes32(0x0) if not registered.

### `hasToken(address token) → bool` (external)



Returns whether the specified `token` has already been registered

### `hasTokenId(bytes32 tokenId) → bool` (external)



Returns whether the specified `tokenId` has already been registered

### `registerToken(address token, bytes32 tokenId)` (external)



Register a new token at the given address, with the specified ID.
Both the address and the token ID must be unique, and thus not already registered in the contract.

Emits a {TokenAdded} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` or be the system's `TokenFactory` (which checks the ORG_ADMIN_ROLE sender).
- the `token` must be a `IToken` token, implementing this interface

### `balanceOf(address account, address[] tokens) → uint256[]` (external)



Batched version of {balanceOf}

Requirements:
- `accounts` and `ids` must have the same length.

### `getTransaction(bytes32 txid) → enum IOrganization.TransactionStatus status, int256 adjustments, bytes32 accountsHash, address[] tokens, uint256[] amounts` (external)



Returns the current transaction data, including the status, the adjustments, tokens (immutable) and amounts (immutable)

### `transfer(bytes32 txid, bytes32 category, address to, address[] tokens, uint256[] amounts)` (external)



Transfer tokens (if they are valid) from the `msg.sender` account to the `to` recipient account.

Emits a {Transfer} event.

Requirements:
- `ids` and `amounts` must have the same length.
- `txid` must be unique (haven't been used before)
- all token `ids` *must* have the same `category`

### `reverse(bytes32 txid, address from, address to)` (external)



Reverse a pending transaction, sending tokens back to the initial sender, by first unlocking tokens
at the initial recipient account

Emits a {Reversed} event.

Requirements:
- `txid` must correspond to a pending transaction, from `from` to `to`

### `replay(bytes32 txid, address from, address to)` (external)



Replay a reversed transaction, sending tokens back to the initial recipient, locking tokens
at the initial recipient account after the transfer. This can be used if a `reverse` was done by mistake.

Emits a {Replayed} event.

Requirements:
- `txid` must correspond to a reversed transaction, from `from` to `to`

### `adjust(bytes32 txid, address from, address to, address token, int256 amount)` (external)



Adjust a finalized transaction by sending `amount` tokens between the `from` and `to` account
depending on the sign of `amount` (negative means token are sent back to the initial sender).
Tokens must be `free` in the account of the spender.

Emits a {Adjusted} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.
- `txid` must already be set and transaction must be finalized
- `from` or `to` account must have enough balance in each token to perform the adjustment

### `finalize(bytes32 txid, address from, address to)` (external)



Finalize a pending transaction, by unlocking tokens at the recipient account.

Emits a {Finalized} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.
- `txid` must correspond to a pending transaction, from `from` to `to`

### `swap(address account, address tokenFrom, address tokenTo, uint256 amount)` (external)



Swap the specified `amount` of tokens for the `account` from `tokenFrom`
to `tokenTo`, by burning `tokenFrom` tokens and minting `tokenTo` ones.

Emits a {Swapped} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.

### `mint(address token, address[] accounts, uint256[] values)` (external)



Batched version of mint. Mint new tokens
for the specified accounts to the specified token

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.

### `burn(address token, address[] accounts, uint256[] values)` (external)



Batched version of burn. Burns tokens
for the specified accounts from the specified token

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.

### `pause()` (external)



Pauses all token transfers.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.

### `unpause()` (external)



Unpauses all token transfers.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.

### `authorizeTransfer(bytes32 fromRole, bytes32 toRole)` (external)



Enables transfers from accounts with role `fromRole` to accounts
with role `toRole`. If `fromRole` and `toRole` are *both* `0x0`, all
transfers will be authorized

Emits a {AuthorizedTransfer} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.

### `revokeTransfer(bytes32 fromRole, bytes32 toRole)` (external)



Disables transfers from accounts with role `fromRole` to accounts
with role `toRole`

Emits a {RevokedTransfer} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.


### `Transfer(address from, address to, bytes32 txid, bytes32 category)`



Emitted when `values` tokens of token type `id`s are transferred from `from` to `to`.

### `Reversed(address from, address to, bytes32 txid)`



Emitted when the `txid` is reversed: funds are unlock for `to` and sent back to `from`

### `Replayed(address from, address to, bytes32 txid)`



Emitted when the `txid` is replayed: funds are sent from `from` to `to` and locked

### `Adjusted(address from, address to, bytes32 txid, int256 adjustment)`



Emitted when adjustments are performed on the given `txid` for the given `adjustment` amount

### `Finalized(address from, address to, bytes32 txid)`



Emitted when the `txid` is marked as finalized, and tokens are unlockedf for the `to` account

### `Swapped(address account, address tokenFrom, address tokenTo, uint256 amount)`



Emitted `amount` tokens are swapped from `tokenFrom` to `tokenTo` for `account`

### `TokenAdded(address token)`



Emitted when a new `token` is registered.

### `AuthorizedTransfer(bytes32 fromRole, bytes32 toRole)`



Emitted when a new transfer direction is authorized

### `RevokedTransfer(bytes32 fromRole, bytes32 toRole)`



Emitted when a transfer direction is revoked

