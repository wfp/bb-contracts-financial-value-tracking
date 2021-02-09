## `BeneficiaryRegistry`

This contract includes a list of all the beneficiaries, with associated
method to register, unregister and edit them, as well as query the current
list.



### `only_active_beneficiary(string id)`

Ensures that this action can only be performed against
active Beneficiaries




### `beneficiaryAt(uint256 index) → string` (external)

Return the ID of the Beneficiary at the given index




### `beneficiaryGet(string id) → address` (external)

Return the Beneficiary's info for the given ID, if any.




### `beneficiaryLen() → uint256` (external)

Returns the number of registered Beneficiaries




### `registerBeneficiary(string id, address proxy)` (external)

Register an Beneficiary at the given ID with the given info.
This will fail if there is already an active Beneficiary with the given ID.


It should emit an `BeneficiaryRegistered(string beneficiary_id, address proxy)` event;
it can fail with and `ERROR_ALREADY_REGISTERED` error.


### `editBeneficiary(string id, address proxy)` (external)

Edit an already registered Beneficiary, setting the given
Proxy Contract address. This method is restricted to the contract's admins.


It should emit a `BeneficiaryEdited(string beneficiary_id, address proxy)` event;
it can fail with and `ERROR_NOT_ACTIVE` error.


### `unregisterBeneficiary(string id)` (external)

Unregisters an Beneficiary. This method is restricted to the contract's admins.


It should emit an `BeneficiaryUnregistered(string beneficiary_id)` event;
it can fails with and `ERROR_NOT_ACTIVE`.



### `BeneficiaryEdited(string beneficiary_id, address proxy)`

***********************************



### `BeneficiaryRegistered(string beneficiary_id, address proxy)`





### `BeneficiaryUnregistered(string beneficiary_id)`





