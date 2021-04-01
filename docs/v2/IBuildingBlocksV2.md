## `IBuildingBlocksV2`






### `frozen() → bool` (external)





### `getTime() → uint256` (external)





### `getAccounting(string tokenId) → struct IBuildingBlocksV2.LedgerAccounting` (external)





### `isAccountLocked(address account) → bool` (external)





### `isAuthorised(address account) → bool` (external)





### `isAdmin(address account) → bool` (external)





### `isBeneficiary(address account) → bool` (external)





### `isVendor(address account) → bool` (external)





### `isAuthorisationRestricted() → bool` (external)





### `isTransferValid(enum IBuildingBlocksV2.TransferType transferType) → bool` (external)





### `isCheckingAccountsVersion() → bool` (external)





### `isDeprecated() → bool` (external)





### `getBalance(address account, string tokenId) → uint256` (external)





### `getValidBalance(address account, string tokenId) → uint256` (external)





### `getAccountValidity(address account) → uint256, uint256` (external)





### `getAccountVersion(address account) → uint256` (external)





### `countAccountClusters(address account, string tokenId) → uint256` (external)





### `getTokenClusters(bytes32[] clusterIds) → uint256[] validFrom, uint256[] validUntil, bytes[] metadata` (external)





### `getAccountCluster(address account, string tokenId, bytes32 clusterId) → uint256 balance, uint256 version` (external)





### `getAccountClusters(address account, string tokenId, uint256 offset, uint256 limit) → bytes32[] clusterIds, uint256[] clusterBalances, uint256[] clusterVersions` (external)





### `countAccountTokens(address account, string tokenId, bytes32 clusterId) → uint256` (external)





### `getAccountTokens(address account, string tokenId, bytes32 clusterId, uint256 offset, uint256 limit) → bytes32[] txIds, uint256[] balances` (external)





### `spendBalance(address vendor, uint128 amount, string tokenId, bytes32 txId, bytes32[] clusterIds, uint256 accountVersion) → bool` (external)





### `reclaim(uint128 amount, string tokenId, bytes32 txId, bytes32[] clusterIds, uint256 accountVersion) → bool succcess` (external)





### `adjustUp(address originalSender, address originalRecipient, uint128 amount, string tokenId, bytes32 txId, struct IBuildingBlocksV2.AdjustmentLookup lookup)` (external)





### `adjustDown(address originalSender, address originalRecipient, uint128 amount, string tokenId, bytes32 txId, struct IBuildingBlocksV2.AdjustmentLookup lookup)` (external)





### `cleanClusters(address account, uint256 accountVersion, string tokenId, bytes32[] clusterIds, uint256[] clusterIndexes, bool checkValidity)` (external)





### `resetClusters(address account, uint256 accountVersion, string tokenId, bytes32[] clusterIds, uint256[] clusterIndexes)` (external)





### `mergeTokens(address account, uint256 accountVersion, string tokenId, bytes32 clusterId, bytes32 nextTxId, uint256[] tokensIndexes, bytes32[] tokensTxId)` (external)





### `topUp(address[] accounts, uint128[] amounts, string tokenId, uint128 validFrom, uint128 validUntil, bytes32 clusterId, bytes metadata)` (external)





### `addAuthorised(address account)` (external)





### `removeAuthorised(address account)` (external)





### `addVendor(address account)` (external)





### `removeVendor(address account)` (external)





### `addBeneficiary(address account)` (external)





### `removeBeneficiary(address account)` (external)





### `lockAccount(address account, uint128 validFrom, uint128 validUntil)` (external)





### `unlockAccount(address account)` (external)





### `updateTokenValidity(address account, string tokenId, bytes32 clusterId, uint128 validFrom, uint128 validUntil)` (external)





### `checkAccountsVersion()` (external)





### `ignoreAccountsVersion()` (external)





### `freeze()` (external)





### `unfreeze()` (external)





### `setTransferValidity(enum IBuildingBlocksV2.TransferType transferType, bool validity)` (external)





### `setAuthorisationRestricted(bool value)` (external)





### `deprecate() → bool` (external)






### `TopUp(bytes32 clusterId, uint256 accountsCount)`





### `Reclaimed(address account, bytes32 txId, uint256 value, string tokenId)`





### `AdjustedUp(address sender, address recipient, bytes32 txId, uint256 _value, string _type)`





### `AdjustedDown(address sender, address recipient, bytes32 txId, uint256 _value, string _type)`





### `Transfer(address _from, address _to, bytes32 txId, uint256 _value, string _type)`





### `TokenValidityUpdated(address account, string tokenId, bytes32 clusterId, uint256 validFrom, uint256 validUntil)`





### `MergedTokensByTx(address account, string tokenId, bytes32 clusterId, bytes32 txId, uint256 totalMerged)`





### `MergedTokens(address account, string tokenId, bytes32 clusterId, bytes32 txId, uint256 totalMerged)`





### `CleanedClusters(address account, string tokenId, uint256 clustersCount, uint256 totalCleaned)`





### `ResetClusters(address account, string tokenId, uint256 clustersCount, uint256 totalCleared)`





### `LockedAccount(address account, uint256 validFrom, uint256 validUntil)`





### `UnlockedAccount(address account)`





### `AddedAuthorised(address _account)`





### `AddedBeneficiary(address _account)`





### `AddedVendor(address _account)`





### `RemovedAuthorised(address _account)`





### `RemovedBeneficiary(address _account)`





### `RemovedVendor(address _account)`





### `UpdatedTransferValidity(enum IBuildingBlocksV2.TransferType transferType, bool validity)`





### `Deprecated()`





### `Frozen()`





### `Unfrozen()`





### `CheckingAccountsVersion()`





### `IgnoringAccountsVersion()`





