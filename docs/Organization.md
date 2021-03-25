## `Organization`





### `onlyAdmin()`



Ensures that the caller is an Organization administrator

### `onlyAdminOr(address expectedSender)`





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





### `role(address account) → bytes32` (public)





### `getTokensCount() → uint256` (public)





### `getTokenAt(uint256 index) → address token, bytes32 id` (public)





### `getTokenById(bytes32 tokenId) → address token` (public)





### `getTokenByAddress(address token) → bytes32 tokenId` (public)





### `hasToken(address token) → bool` (public)





### `hasTokenId(bytes32 tokenId) → bool` (public)





### `registerToken(address token, bytes32 tokenId)` (public)





### `balanceOf(address account, address[] tokens) → uint256[]` (public)





### `getTransaction(bytes32 txid) → bytes32 category, uint256 value, int256 adjustments` (public)





### `transfer(bytes32 txid, bytes32 category, address to, address[] tokens, uint256[] amounts)` (public)





### `adjust(bytes32 txid, address from, address to, address token, int256 amount)` (public)





### `swap(address account, bytes32 category, address tokenFrom, address tokenTo, uint256 amount)` (public)





### `mint(address token, address[] accounts, uint256[] values)` (public)





### `burn(address token, address[] accounts, uint256[] values)` (public)





### `isTransferAuthorized(bytes32 fromRole, bytes32 toRole) → bool` (public)





### `authorizeTransfer(bytes32 fromRole, bytes32 toRole)` (public)





### `revokeTransfer(bytes32 fromRole, bytes32 toRole)` (public)





### `pause()` (public)





### `unpause()` (public)





### `_getTransactionHash(address from, address to) → bytes16` (internal)



Returns what will be used as `accountHash` in the Transaction struct
It corresponds to a hash of `from|to`, and can be checked against given from and to accounts

### `_ensureTokenValidity(address token)` (internal)



Ensures that the given token is registered in this contract

### `_ensureTokenValidity(address token, bytes32 category)` (internal)



Ensures that the given token is registered in this contract as well as can be used for the
given category


