## `ITokenFactory`

The Token Factory interface
This contract should be used to create new token contracts, of specific types.
This contract *must* be registered at `token-factory.contracts` on the SystemRegistrar
Initially, 2 tokens type will be available:
    - Expiring Tokens: tokens with a start and end date, enabling transfers only between
      those 2 dates
    - Perpetual Tokens: tokens without a start or end date

It will register tokens in the Organization contract, with the ID:
    keccak256(organization | symbol)
This ensure that there will only be 1 token with the given symbol per organization




### `createExpiringToken(address organization, string name, string symbol, bytes32 category, uint256 startDate, uint256 endDate) → address token` (external)



Creates a new token contract, with a start and end date. Outside of this date range, no transfers will be allowed.
Note that token mint and burn will still be available.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in the given `organization` contract

### `createPerpetualToken(address organization, string name, string symbol, bytes32 category) → address token` (external)



Creates a new token contract, without any time limit.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in the given `organization` contract


### `ExpiringTokenCreated(address organization, address token, bytes32 id, string symbol, uint256 startDate, uint256 endDate)`





### `PerpetualTokenCreated(address organization, address token, bytes32 id, string symbol)`





