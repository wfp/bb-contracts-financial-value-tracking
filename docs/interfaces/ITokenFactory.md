## `ITokenFactory`

The Token Factory interface
This contract should be used to create new token contracts of specific types.
This contract *must* be registered at `token-factory.contracts` on the SystemRegistrar
Initially, 2 tokens type will be available:
    - Expiring Tokens: tokens with a start and end date, enabling transfers only between
      those 2 dates
    - Perpetual Tokens: tokens without a start or end date




### `newExpiringToken(bytes32 tokenId, bytes32 category, string name, string symbol, uint8 decimals, address organization, uint256 validFrom, uint256 validUntil)` (external)



Creates a new token contract, with a start and end date. Outside of this date range, no transfers will be allowed.
Note that token mint and burn will still be available.
It also registers this token in the specified `organization` contract

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in the given `organization` contract

### `newPerpetualToken(bytes32 tokenId, bytes32 category, string name, string symbol, uint8 decimals, address organization)` (external)



Creates a new token contract, without any time limit.
It also registers this token in the specified `organization` contract

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in the given `organization` contract


### `ExpiringTokenCreated(address organization, address token, string symbol, bytes32 category, uint256 validFrom, uint256 validUntil)`



Emitted when a new ExpiringToken is created

### `PerpetualTokenCreated(address organization, address token, string symbol, bytes32 category)`



Emitted when a new PerpetualToken is created

