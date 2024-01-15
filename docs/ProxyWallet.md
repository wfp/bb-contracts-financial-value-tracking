## `ProxyWallet`





### `onlyOrgAdmin(address organization)`





### `onlyAuthorized(address organization)`






### `authorize(address organization, address account)` (public)



Authorize the specified `account` to call the `organization`
contract.

Requirements:
- the caller must be one of the `organization` admin

### `revoke(address organization, address account)` (public)



Revoke the specified `account` authorization to call the `organization`
contract.

Requirements:
- the caller must be one of the `organization` admin

### `execute(address to, bytes data) → bytes` (public)



Performs a Solidity function call using a low level `call` with the
given `data` on the `to` contract target. It ensures that the sender is
authorized to execute the call on the `to` target

### `isAuthorized(address organization, address account) → bool` (public)



returns the authorization of organization and account


### `Authorized(address organization, address account)`



Emitted when the `account` is granted an authorization to call the `organization`.

### `Revoked(address organization, address account)`



Emitted when an authorization is revoked for `account` to call the `organization`.

### `Executed(address to, bytes data)`



Emitted when a call is executed on the `to` contract

