## `TokenRegistry`

This contract includes a list of all the Tokens



### `only_active_token(string token_id)`






### `tokenAt(uint256 index) → string token_id` (external)

Return the ID of the Token at the given index




### `tokenGet(string token_id) → string name, uint256 base` (external)

Return the Token's info for the given ID, if any.




### `tokenLen() → uint256` (external)

Returns the number of registered Tokens




### `registerToken(string token_id, string name, uint256 base)` (external)

Register a Token at the given ID with the given info.
This will fail if there is already an active Token with the given ID.
Only one of the agency admins can perform this action.


It emits an `TokenRegistered(string token_id, string name, uint base, address sender)`
event; it fails with and `ALREADY_ACTIVE_TOKEN` error.


### `editToken(string token_id, string name, uint256 base)` (external)

Edit an already registered Token, setting the given
name and base. This method is restricted to the contract's owner or one of the Agencies'
admin.


It emits an `TokenEdited(string token_id, string name, uint base)` event;
it fails with and `INACTIVE_TOKEN` or `NOT_AGENCY_ADMIN` error.


### `unregisterToken(string token_id)` (external)

Unregisters a Token. This method is restricted to the contract's owner
or one of the Agencies' admin.


It emits a `TokenUnregistered(string token_id)` event;
it fails with and `INACTIVE_TOKEN` or `NOT_AGENCY_ADMIN` error.



### `TokenEdited(string token_id, string name, uint256 base)`

*****************************



### `TokenRegistered(string token_id, string name, uint256 base, address sender)`





### `TokenUnregistered(string token_id)`





