## `BuildingBlocksV2_ETest`






### `e_topUp()` (public)





### `e_spend(uint8 vendorIdx, bytes32 txId, uint128 i_amount)` (public)





### `e_reclaim(uint8 clusterIdx, bytes32 txId, uint128 amount)` (public)





### `e_merge(uint8 accountIdx, bool isAccountVendor, uint8 clusterIdx, uint8 token_index_0, uint8 token_index_1)` (public)





### `e_adjustUp(uint8 benefIdx, uint8 vendorIdx, uint32 txIdIdx, uint128 amount)` (public)





### `e_adjustDown(uint8 benefIdx, uint8 vendorIdx, uint32 txIdIdx, uint128 amount)` (public)





### `e_adjust(uint8 benefIdx, uint8 vendorIdx, uint32 txIdIdx, uint128 amount, bool adjusingtUp)` (internal)





### `e_clean(uint8 accountIdx, uint8 clusterIdx, bool forVendor, bool check_validity)` (public)





### `e_reset(uint8 accountIdx, uint8 clusterIdx, bool forVendor)` (public)





### `echidna_check_accounting() → bool` (public)

Ensures that accounting is matching



### `echidna_check_benef_balances() → bool` (public)

Ensures that benef cannot have more than what has been toped-up



### `echidna_check_vendor_balances() → bool` (public)

Ensures that vendors cannot receive more than what has been minted



### `echidna_check_valid_spend() → bool` (public)

Ensures that only valid balance is spent




