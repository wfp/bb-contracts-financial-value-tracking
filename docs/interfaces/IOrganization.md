## `IOrganization`

The Organization interface
This contract should be mainly used as an operator for a set of tokens,
enabling mining, burning, transfers and cross-token swaps.
It is in same way a partial implementation of the ERC1155




### `isAdmin(address account) → bool` (external)



Returns whether the specified `account` is an admin of this Organization

### `isAdminManager(address account) → bool` (external)



Returns whether the specified `account` is an admin manager of this Organization

### `adjustUserRole(address account) → bytes32` (external)



adjust a role of an account, requires an or admin

### `userRole(address account) → bytes32` (external)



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

### `getTokensAt(uint256 from, uint258 to) → address[]` (external)



Returns token in range of from to to. Returns all if range is 0,0


### `getValidities(uint256 from, uint256 to) → uint256[] valid_from, uint256[] valid_to, bytes32[] metadata, address[] tokenAddresses` (external)



Returns token validity, metadata and token addresses in range of from to to. Returns all if range is 0,0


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

### `KnownTransaction(bytes32 txid) → bool` (public)



Returns if a transaction exists

### `transfer(bytes32 txid, bytes32 category, address to, address[] tokens, uint256[] amounts)` (external)

Transfer tokens from the caller to a recipient


Transfer tokens (if they are valid) from the `msg.sender` account to the `to` recipient account.

Emits a {Transfer} event.

Requirements:
- `ids` and `amounts` must have the same length.
- `txid` must be unique (haven't been used before)
- all token `ids` *must* have the same `category`



### `adjust(bytes32 txid, address from, address to, address[] tokens, int256[] amounts)` (external)



Adjust a previous transaction by sending `amounts[i]` tokens between the `from` and `to` account
depending on the sign of `amount` (negative means token are sent back to the initial sender).

Emits a {Adjusted} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.
- `txid` must already be set and transaction must be finalized
- `from` or `to` account must have enough balance in each token to perform the adjustment

### `swap(address account, bytes32 category, address tokenFrom, address tokenTo, uint256 amount)` (external)



Swap the specified `amount` of tokens for the `account` from `tokenFrom`
to `tokenTo`, by burning `tokenFrom` tokens and minting `tokenTo` ones.
The 2 tokens *must* both have the given `category` marked as valid.

Emits a {Swapped} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.

### `mint(address[] token, address[] accounts, uint256[] values)` (external)



Batched version of mint. Mint new tokens
for the specified accounts to the specified token

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.

### `burn(address[] tokens, address[] account, uint256[] values, bytes32 category)` (external)



Batched version of burn. Burns tokens for the specified account from the specified list of tokens.
The `category` is ensured to be valid for all given tokens

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.

### `mintUniques(address[] token, address[] accounts, uint256[] tokenIds)` (public)



Batched version of mint for uniques. Mint new uniques
for the specified accounts to the specified token

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.

### `burnUniques(address[] tokens, address account, uint256[] tokenIds)` (public)



Batched version of burn for uniques. Burns uniques for the specified tokenId from the specified list of tokens.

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

### `paused() → bool` (external)



Returns true if paused.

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


### `Transfer(address from, address to, bytes32 txid, uint256 amount, bytes32 category)`



Emitted when `values` tokens of token type `id`s are transferred from `from` to `to`.

### `Adjusted(address from, address to, bytes32 txid, int256 adjustment)`



Emitted when adjustments are performed on the given `txid` for the given `adjustment` amount

### `Swapped(address account, address tokenFrom, address tokenTo, uint256 amount, bytes32 category)`



Emitted `amount` tokens are swapped from `tokenFrom` to `tokenTo` for `account`

### `Minted()`



Emitted when new tokens are minted

### `Burned()`



Emitted when tokens are burnt

### `MintedUniques()`



Emitted when new unique tokens are minted

### `BurnedUniques(uint256 amount)`



Emitted when new unique tokens are burned

### `TokenAdded(address token)`



Emitted when a new `token` is registered.

### `AuthorizedTransfer(bytes32 fromRole, bytes32 toRole)`



Emitted when a new transfer direction is authorized

### `RevokedTransfer(bytes32 fromRole, bytes32 toRole)`



Emitted when a transfer direction is revoked


### `RoleAdjusted(bytes32 fromRole, bytes32 toRole)`



Emitted when a role is adjusted

