## `BeneficiaryProxy`

This contract acts as a proxy for a beneficiary, so that
the same Ethereum address can be used across agencies for the same beneficiary.



### `only_agency_admin(address agency)`

Ensures that only an admin of the given agency address can
perform this action.



### `only_authorized(address agency)`

Ensures that only authorized senders can perform this action.




### `authorizedCount(address agency) → uint256` (external)

Returns the number of authorized account for the given Agency.




### `authorizedAt(address agency, uint256 index) → address` (external)

Returns the address of the authorized sender at the given index position.


This is useful to list all the authorized senders.


### `isAuthorized(address agency, address account) → bool` (public)

Returns whether the given account is authorized for the given Agency.




### `authorize(address agency, address account)` (external)

Authorize for this Beneficiary the given account address
as a sender for the given Agency contract.


Only an Agency's contract admin can perform this action.


### `revoke(address agency, address account)` (external)

Revoke the authorization for this Beneficiary the given account address
as a sender for the given Agency contract.


Only an Agency's contract admin can perform this action.


### `spendBalance(address agency, address vendor, uint64 amount, string token_id, bytes32 tx_id, bytes32[] cluster_ids, uint256 account_version) → bool o_success` (external)

Calls the `spendBalance` method on the given Agency contract if
the sender have been authorized.



### `reclaim(address agency, uint64 amount, string token_id, bytes32 tx_id, bytes32[] cluster_ids, uint256 account_version) → bool o_success` (external)

Calls the `reclaim` method on the given Agency contract.




### `Authorized(address agency, address account)`

Emitted when a new account is authorized
sender for the given Agency.



### `Revoked(address agency, address account)`

Emitted when an account have been revoked for the
given Agency.



