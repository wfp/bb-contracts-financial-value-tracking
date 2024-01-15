## `Organization`





### `onlyAdmin()`



Ensures that the caller is an Organization administrator

### `onlyAdminOr(address expectedSender)`



Ensures that the caller is an Organization administrator or the given address

### `onlyKnownToken(address token)`



Ensures that the specified `token` has been registered

### `onlyValidToken(address token, bytes32 category)`



Ensures that the specified `token` has been registered and has the specified `category`

### `onlyValidTokens(address[] tokens, bytes32 category)`



Ensures that the specified `tokens` have been registered and have the specified `category`

### `onlyValidTransaction(bytes32 txid, address from, address to)`



Ensures that the given `txid` has been registered, and corresponds to the specified `from` and `to` accounts


### `constructor(address _registrar)` (public)





### `isAdmin(address account) → bool` (public)



Returns whether the specified `account` is an admin of this Organization

### `isAdminManager(address account) → bool` (external)



adjust a userRole of an account, requires an or admin
### `adjustUserRole(address account) → bytes32` (external)



adjust a userRole of an account, requires an or admin

### `userRole(address account) → bytes32` (public)



Returns the user role of the specified `account`. This should be read from the System Reigstrar

### `getTokensCount() → uint256` (public)



Returns the number of tokens registered. Can be used
together with {getTokenAt} to enumerate all tokens.

### `getTokenAt(uint256 index) → address token, bytes32 id` (public)



Returns one of the token address and ID. `index` must be a
value between 0 and {getTokensCount}, non-inclusive.

Tokens are not sorted in any particular way.

WARNING: When using {getTokenAt} and {getTokensCount}, make sure
you perform all queries on the same block. See the following
https://forum.openzeppelin.com/t/iterating-over-elements-on-enumerableset-in-openzeppelin-contracts/2296[forum post]
for more information.

### `getTokenById(bytes32 tokenId) → address token` (public)



Returns the registered token address corresponding to the given ID.
Will return address(0x0) if not registered.

### `getTokenByAddress(address token) → bytes32 tokenId` (public)



Returns the registered token ID corresponding to the given address.
Will return bytes32(0x0) if not registered.

### `getTokensAt(uint256 from, uint258 to) → address[]` (external)



Returns token in range of from to to. Returns all if range is 0,0


### `getValidities(uint256 from, uint256 to) → uint256[] valid_from, uint256[] valid_to, bytes32[] metadata, address[] tokenAddresses` (external)



Returns token validity, metadata and token addresses in range of from to to. Returns all if range is 0,0



### `hasToken(address token) → bool` (public)



Returns whether the specified `token` has already been registered

### `hasTokenId(bytes32 tokenId) → bool` (public)



Returns whether the specified `tokenId` has already been registered

### `registerToken(address token, bytes32 tokenId)` (public)



Register a new token at the given address, with the specified ID.
Both the address and the token ID must be unique, and thus not already registered in the contract.

Emits a {TokenAdded} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` or be the system's `TokenFactory` (which checks the ORG_ADMIN_ROLE sender).
- the `token` must be a `IToken` token, implementing this interface

### `balanceOf(address account, address[] tokens) → uint256[]` (public)



Batched version of {balanceOf}

Requirements:
- `accounts` and `ids` must have the same length.

### `KnownTransaction(bytes32 txid) → bool` (public)



Returns if a transaction exists

### `transfer(bytes32 txid, bytes32 category, address to, address[] tokens, uint256[] amounts)` (public)

Transfer tokens from the caller to a recipient


Transfer tokens (if they are valid) from the `msg.sender` account to the `to` recipient account.

Emits a {Transfer} event.

Requirements:
- `ids` and `amounts` must have the same length.
- `txid` must be unique (haven't been used before)
- all token `ids` *must* have the same `category`



### `adjust(bytes32 txid, address from, address to, address[] tokens, int256[] amounts)` (public)



Adjust a previous transaction by sending `amounts[i]` tokens between the `from` and `to` account
depending on the sign of `amount` (negative means token are sent back to the initial sender).

Emits a {Adjusted} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.
- `txid` must already be set and transaction must be finalized
- `from` or `to` account must have enough balance in each token to perform the adjustment

### `swap(address account, bytes32 category, address tokenFrom, address tokenTo, uint256 amount)` (public)



Swap the specified `amount` of tokens for the `account` from `tokenFrom`
to `tokenTo`, by burning `tokenFrom` tokens and minting `tokenTo` ones.
The 2 tokens *must* both have the given `category` marked as valid.

Emits a {Swapped} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.

### `mint(address[] token, address[] accounts, uint256[] values)` (public)



Batched version of mint. Mint new tokens
for the specified accounts to the specified token

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.

### `burn(address[] tokens, address[] account, uint256[] values, bytes32 category)` (public)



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

### `isTransferAuthorized(bytes32 fromRole, bytes32 toRole) → bool` (public)



Returns whether `fromRole` is authorized to make transfers `toRole`

### `authorizeTransfer(bytes32 fromRole, bytes32 toRole)` (public)



Enables transfers from accounts with role `fromRole` to accounts
with role `toRole`. If `fromRole` and `toRole` are *both* `0x0`, all
transfers will be authorized

Emits a {AuthorizedTransfer} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.

### `revokeTransfer(bytes32 fromRole, bytes32 toRole)` (public)



Disables transfers from accounts with role `fromRole` to accounts
with role `toRole`

Emits a {RevokedTransfer} event.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.

### `pause()` (public)



Pauses all token transfers.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.

### `unpause()` (public)



Unpauses all token transfers.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE`.

### `paused() → bool` (public)





### `_getTransactionHash(address from, address to) → bytes16` (internal)



Returns what will be used as `accountHash` in the Transaction struct
It corresponds to a hash of `from|to`, and can be checked against given from and to accounts

### `_ensureTokenValidity(address token)` (internal)



Ensures that the given token is registered in this contract

### `_ensureTokenValidity(address token, bytes32 category)` (internal)



Ensures that the given token is registered in this contract as well as can be used for the
given category


