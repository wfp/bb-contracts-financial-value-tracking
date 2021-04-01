## `IAccountRegistryV2`






### `accountLen(string accountType) → uint256` (external)





### `accountAt(string accountType, uint256 index) → string` (external)





### `accountGet(string accountType, string accountId) → address` (external)





### `accountGetMetadata(string accountType, string accountId, string metadataKey) → string metadataValue` (external)





### `registerAccount(string accountType, string accountId, address proxy)` (external)





### `unregisterAccount(string accountType, string accountId)` (external)





### `editAccount(string accountType, string accountId, address proxy)` (external)





### `editAccountMetadata(string accountType, string accountId, string metadataKey, string metadataValue)` (external)






### `AccountEdited(string accountType, string accountId, address proxy)`





### `AccountEditedMetadata(string accountType, string accountId, string metadataKey)`





### `AccountRegistered(string accountType, string accountId, address proxy)`





### `AccountUnregistered(string accountType, string accountId)`





