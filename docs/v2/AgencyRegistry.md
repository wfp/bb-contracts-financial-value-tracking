## `AgencyRegistry`

This contract includes a list of all the agencies, with associated
method to register, unregister and edit agencies, as well as query the current
list.



### `only_agency_admin(string id)`

Ensures that the given Agency ID relates to an active
Agency in the Registry, and that the sender is whether the contract's
owner (to prevent name squatting) or an adming of the actual Agency Ledger



### `only_agencies_admins()`

Ensures that the sender is an admin of one of the registered
agencies, or the main contract owner


This goes through the whole Agencies list, but it should have a limited
number of items.


### `agencyAt(uint256 index) → string` (public)

Return the ID of the Agency at the given index




### `agencyGet(string id) → address, string` (public)

Return the agency's info for the given ID, if any.




### `agencyLen() → uint256` (public)

Returns the number of registered agencies




### `registerAgency(string id, address ledger, string name)` (external)

Register an Agency at the given ID with the given info.
This will fail if there is already an active Agency with the given ID.
Only the main contract Owner can register an Agency.


It emits an `AgencyRegistered(string agency_id, address ledger)` event;
it fails with and `ALREADY_ACTIVE_AGENCY` error.


### `editAgency(string id, address ledger, string name)` (external)

Edit an already registered Agency, setting the given
Ledger address. This method is restricted to a contract's admin
or the Owner of the Agency's Ledger.


It emits an `AgencyEdited(string agency_id, address ledger)` event;
it fails with and `INACTIVE_AGENCY` or `NOT_AGENCY_ADMIN` error.


### `unregisterAgency(string id)` (external)

Unregisters an Agency. This method is restricted to a contract's admin
or the Owner of the Agency's Ledger.


It emits an `AgencyUnregistered(string agency_id)` event;
it fails with and `INACTIVE_AGENCY` or `NOT_AGENCY_ADMIN` error.



### `AgencyEdited(string agency_id, address ledger, string name)`

******************************



### `AgencyRegistered(string agency_id, address ledger, string name)`





### `AgencyUnregistered(string agency_id)`





