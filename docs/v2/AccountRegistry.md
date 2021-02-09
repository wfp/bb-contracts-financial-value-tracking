## `AccountRegistry`

This contract includes a list of all the accounts, with associated
method to register, unregister and edit them, as well as query the current
list.



### `only_active_account(string account_type, string account_id)`

Ensures that this action can only be performed against
active Accounts




### `accountAt(string account_type, uint256 index) → string` (external)

Return the ID of the Account at the given index




### `accountGet(string account_type, string account_id) → address` (external)

Return the Account's info for the given ID, if any.




### `accountGetMetadata(string account_type, string account_id, string metadata_key) → string metadata_value` (external)

Return the Account's metadata at the given key.




### `accountLen(string account_type) → uint256` (external)

Returns the number of registered Accounts




### `registerAccount(string account_type, string account_id, address proxy)` (external)

Register an Account at the given ID with the given info.
This will fail if there is already an active Account with the given ID.


It should emit an `AccountRegistered(string account_type, string account_id, address proxy)` event;
it can fail with and `ERROR_ALREADY_REGISTERED` error.


### `editAccount(string account_type, string account_id, address proxy)` (external)

Edit an already registered Account, setting the given
Proxy Contract address. This method is restricted to the contract's admins.


It should emit a `AccountEdited(string account_type, string account_id, address proxy)` event;
it can fail with and `ERROR_NOT_ACTIVE` error.


### `editAccountMetadata(string account_type, string account_id, string metadata_key, string metadata_value)` (external)

Edit the metadata at the given key for an active account




### `unregisterAccount(string account_type, string account_id)` (external)

Unregisters an Account. This method is restricted to the contract's admins.


It should emit an `AccountUnregistered(string account_type, string account_id)` event;
it can fails with and `ERROR_NOT_ACTIVE`.



### `AccountEdited(string account_type, string account_id, address proxy)`

***********************



### `AccountEditedMetadata(string account_type, string account_id, string metadata_key)`





### `AccountRegistered(string account_type, string account_id, address proxy)`





### `AccountUnregistered(string account_type, string account_id)`





