## `IExpiringToken`






### `validity() → uint256 validFrom, uint256 validUntil` (external)



Returns the current token's validity period (valid from and to),
as a UNIX timestamp (in s.)

### `isValid() → bool` (external)



Returns whether the Token is currently valid

### `updateValidity(uint256 validFrom, uint256 validUntil)` (external)



Updates the current validity dates for the Expiring token.

Emits an {UpdatedValidity} event.

Requirement:
- the caller must be an `ORG_ADMIN`


### `UpdatedValidity(uint256 validFrom, uint256 validUntil)`



Emitted when the token validity is updated

