## `BuildingBlocksV2`





### `only_active_contract()`

Check whether the contract is currently active or not



### `only_other(address account)`





### `only_admin()`





### `only_beneficiary(address account)`





### `only_vendor(address account)`





### `only_open_account(address account)`

Checks that the given account is whether unlocked, or
valid at the current date



### `only_valid_account(address account, uint256 version)`

Checks that the given account version is valid (if the check is enabled)



### `only_valid_transfer(address sender, address recipient)`

Checks that the transfer is valid, according to the sender and recipient




### `constructor()` (public)

****************************



### `getTime() → uint256 o_time` (public)

Useful function returns the current time according to the node.



### `getAccounting(string token_id) → struct BuildingBlocksV2.LedgerAccounting` (external)

Returns the total number of tokens minted and the total number of tokens reclaimed



### `isAccountLocked(address account) → bool` (external)

Returns wheter the given account is _time_ locked or not



### `isAuthorised(address account) → bool` (public)

Returns whether the account is marked as Authorised or not



### `isAdmin(address account) → bool` (public)

Returns whether the account is marked as Authorised or is the Owner



### `isBeneficiary(address account) → bool` (public)

Returns whether the account is marked as Beneficiary or not



### `isVendor(address account) → bool` (public)

Returns whether the account is marked as Vendor or not



### `isAuthorisationRestricted() → bool` (external)

Returns whether admins can add other admins



### `isTransferValid(enum BuildingBlocksV2.TransferType transfer_type) → bool` (external)





### `isCheckingAccountsVersion() → bool` (external)

Returns whether the contract is checking for the accounts' version



### `isDeprecated() → bool` (external)

Returns whether the contract is deprecated or not



### `getBalance(address account, string token_id) → uint256` (public)

Returns the total value of tokens (valid and expired)



### `getValidBalance(address account, string token_id) → uint256` (public)

Returns the total value of valid tokens



### `getAccountValidity(address account) → uint256, uint256` (external)

Returns the account validity boundaries as the
tupple (valid_from, valid_to)



### `getAccountVersion(address account) → uint256` (external)

Returns the current account's version



### `spendBalance(address vendor, uint128 amount, string token_id, bytes32 tx_id, bytes32[] cluster_ids, uint256 account_version) → bool` (public)

Spend a balance by iterating through the token clusters trying to order them
by the given array of clusters ID (bytes32[])



### `reclaim(uint128 amount, string token_id, bytes32 tx_id, bytes32[] cluster_ids, uint256 account_version) → bool o_succcess` (public)

Reclaim the requested amount of tokens from the given list of
cluster ids



### `adjustUp(address original_sender, address original_recipient, uint128 amount, string token_id, bytes32 tx_id, struct TokensLib.AdjustmentLookup lookup)` (public)

***********************************



### `adjustDown(address original_sender, address original_recipient, uint128 amount, string token_id, bytes32 tx_id, struct TokensLib.AdjustmentLookup lookup)` (public)





### `cleanClusters(address account, uint256 account_version, string token_id, bytes32[] cluster_ids, uint256[] cluster_indexes, bool check_validity)` (public)

Clean the given list of Clusters, which should be found at the given
indexes. `check_validity` can be used to enable cleaning expired tokens
It emits an event for each cleaned Cluster



### `resetClusters(address account, uint256 account_version, string token_id, bytes32[] cluster_ids, uint256[] cluster_indexes)` (public)

Remove all tokens from the given account for Clusters at the given
indexes



### `mergeTokens(address account, uint256 account_version, string token_id, bytes32 cluster_id, bytes32 next_tx_id, uint256[] tokens_indexes, bytes32[] tokens_tx_id)` (public)

Merges all the tokens of the given cluster, setting the tx_id as asked
The expected Tx ID of each tokens should be provided in `tokens_tx_id`
The token indexes list *must be* sorted!



### `topUp(address[] accounts, uint128[] amounts, string token_id, uint128 valid_from, uint128 valid_until, bytes32 cluster_id, bytes metadata)` (public)

Top-up a list of accounts with the given
token amounts
Accounts should whether be all Vendors or
all Beneficiary/Other



### `addAuthorised(address account)` (external)

*************************************



### `removeAuthorised(address account)` (external)





### `addVendor(address account)` (public)





### `removeVendor(address account)` (external)





### `addBeneficiary(address account)` (external)





### `removeBeneficiary(address account)` (external)





### `lockAccount(address account, uint128 valid_from, uint128 valid_until)` (external)

Lock an account with the given validity time boundaries



### `unlockAccount(address account)` (external)

Unlock an account



### `updateTokenValidity(address account, string token_id, bytes32 cluster_id, uint128 valid_from, uint128 valid_until)` (public)

******************************



### `checkAccountsVersion()` (external)

Check that the accounts' version matched when calling
a writing method



### `ignoreAccountsVersion()` (external)

Ignore the accounts' version



### `freeze()` (external)

Freezes the contract so that it cannot be used anymore.
Can only be called by a contract's adming



### `unfreeze()` (external)

Unfreezes the contract so that it can be used again.
Can only be called by a contract's admin



### `setTransferValidity(enum BuildingBlocksV2.TransferType transfer_type, bool validity)` (external)

Set a specific transfer type as valid or invalid



### `setAuthorisationRestricted(bool value)` (external)

Sets whether admins can add other admins or not
Only the owner can call this method



### `deprecate() → bool` (external)





### `_get_none_check() → struct TokensLib.TokenCheck` (internal)

*********************************



### `_get_validity_check() → struct TokensLib.TokenCheck` (internal)





### `_get_check_validity_transfer_options(uint128 amount, bytes32 tx_id) → struct TokensLib.TransferOptions` (internal)





### `_get_no_check_transfer_options(uint128 amount, bytes32 tx_id) → struct TokensLib.TransferOptions` (internal)





### `_balance(address account, string token_id, struct TokensLib.TokenCheck check) → uint256` (internal)

Get the balance of the given account for the given token type
conditionnaly checking for the expiry dates



### `_inc_account_version(address account)` (internal)

Increments the account's version



### `getTokenClusters(bytes32[] cluster_ids) → uint256[] valid_from, uint256[] valid_until, bytes[] metadata` (external)

Returns the value of the Token Clusters from the given list of
cluster ids



### `countAccountClusters(address account, string token_id) → uint256` (external)

Count the number of clusters available for the given account



### `getAccountCluster(address account, string token_id, bytes32 cluster_id) → uint256 balance, uint256 version` (external)

Returns the account's cluster



### `getAccountClusters(address account, string token_id, uint256 offset, uint256 limit) → bytes32[] cluster_ids, uint256[] cluster_balances, uint256[] cluster_versions` (external)

Returns the list of the account's cluster ids with their associated balance
Give an offset and a limit in case the account clusters is too big for a single
call



### `countAccountTokens(address account, string token_id, bytes32 cluster_id) → uint256` (public)

Count the number of tokens for the given cluster



### `getAccountTokens(address account, string token_id, bytes32 cluster_id, uint256 offset, uint256 limit) → bytes32[] tx_ids, uint256[] balances` (external)

Retrieve the tokens for the given cluster, with an offset and a limit




### `TopUp(bytes32 cluster_id, uint256 accounts_count)`





### `Reclaimed(address account, bytes32 tx_id, uint256 value, string token_id)`





### `AdjustedUp(address original_sender, address original_recipient, bytes32 tx_id, uint256 _value, string _type)`





### `AdjustedDown(address original_sender, address original_recipient, bytes32 tx_id, uint256 _value, string _type)`





### `Transfer(address _from, address _to, bytes32 tx_id, uint256 _value, string _type)`





### `TokenValidityUpdated(address account, string token_id, bytes32 cluster_id, uint256 valid_from, uint256 valid_until)`





### `MergedTokensByTx(address account, string token_id, bytes32 cluster_id, bytes32 tx_id, uint256 total_merged)`





### `MergedTokens(address account, string token_id, bytes32 cluster_id, bytes32 tx_id, uint256 total_merged)`





### `CleanedClusters(address account, string token_id, uint256 clusters_count, uint256 total_cleaned)`





### `ResetClusters(address account, string token_id, uint256 clusters_count, uint256 total_cleared)`





### `LockedAccount(address account, uint256 valid_from, uint256 valid_until)`





### `UnlockedAccount(address account)`





### `AddedAuthorised(address _account)`





### `AddedBeneficiary(address _account)`





### `AddedVendor(address _account)`





### `RemovedAuthorised(address _account)`





### `RemovedBeneficiary(address _account)`





### `RemovedVendor(address _account)`





### `UpdatedTransferValidity(enum BuildingBlocksV2.TransferType transfer_type, bool validity)`





### `Deprecated()`





### `Frozen()`

Emitted when an admin freezes the contract



### `Unfrozen()`

Emitted when an admin unfreezes the contract



### `CheckingAccountsVersion()`

Emitted when an admin enables/disables the accounts version checks



### `IgnoringAccountsVersion()`





