## `Organization`





### `onlyAdmin()`





### `onlyValidToken(address token)`





### `onlyValidTokens(address[] tokens)`





### `onlyValidTransaction(bytes32 txid, address from, address to)`





### `onlyWithStatus(bytes32 txid, enum IOrganization.TransactionStatus expectedStatus, string errorMsg)`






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





### `getTransaction(bytes32 txid) → enum IOrganization.TransactionStatus status, int256 adjustments, bytes32 accountsHash, address[] tokens, uint256[] amounts` (public)





### `transfer(bytes32 txid, bytes32 category, address to, address[] tokens, uint256[] amounts)` (public)





### `reverse(bytes32 txid, address from, address to)` (public)





### `replay(bytes32 txid, address from, address to)` (public)





### `finalize(bytes32 txid, address from, address to)` (public)





### `adjust(bytes32 txid, address from, address to, address token, int256 amount)` (public)





### `swap(address account, address tokenFrom, address tokenTo, uint256 amount)` (public)





### `mint(address token, address[] accounts, uint256[] values)` (public)





### `burn(address token, address[] accounts, uint256[] values)` (public)





### `isTransferAuthorized(bytes32 fromRole, bytes32 toRole) → bool` (public)





### `authorizeTransfer(bytes32 fromRole, bytes32 toRole)` (public)





### `revokeTransfer(bytes32 fromRole, bytes32 toRole)` (public)





### `pause()` (public)





### `unpause()` (public)





### `_getTransactionHash(address from, address to) → bytes32` (internal)





### `_setLength(uint256[] st, uint256 len)` (internal)



Sets an array in storage to be of specific length. It uses inline assembly,
so it should be used carefully, and might break in future updates of the Solidity compiler
if the array layout changes.
This however reduces gas usage when adding multiple elements to a storage array

### `_setLength(address[] st, uint256 len)` (internal)






