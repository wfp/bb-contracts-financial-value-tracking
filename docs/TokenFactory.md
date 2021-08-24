## `TokenFactory`





### `onlyOrgAdmin(address organization)`



Ensures that the caller is an admin of the specified `organization`


### `newExpiringToken(bytes32 tokenId, bytes32 category, string name, string symbol, uint8 decimals, address organization, uint256 validFrom, uint256 validUntil)` (public)



Creates a new token contract, with a start and end date. Outside of this date range, no transfers will be allowed.
Note that token mint and burn will still be available.
It also registers this token in the specified `organization` contract

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in the given `organization` contract

### `newPerpetualToken(bytes32 tokenId, bytes32 category, string name, string symbol, uint8 decimals, address organization)` (public)



Creates a new token contract, without any time limit.
It also registers this token in the specified `organization` contract

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in the given `organization` contract

### `newUniqueToken(bytes32 tokenId, string name, string symbol, address organization, bool isTransferable)` (public)



Creates a new unique token contract
It also registers this token in the specified `organization` contract

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in the given `organization` contract


