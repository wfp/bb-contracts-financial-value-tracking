## `ExpiringToken`






### `constructor(bytes32 _category, string _name, string _symbol, uint8 _decimals, address _org, uint256 validFrom, uint256 validUntil)` (public)





### `validity() → uint256 validFrom, uint256 validUntil` (public)



Returns the current token's validity period (valid from and to),
as a UNIX timestamp (in s.)

### `isValid() → bool` (public)



Returns whether the Token is currently valid

### `updateValidity(uint256 validFrom, uint256 validUntil)` (public)



Updates the current validity dates for the Expiring token.

Emits an {UpdatedValidity} event.

Requirement:
- the caller must be an `ORG_ADMIN`

### `_isValidTransfer(address from, address to, uint256 amount)` (internal)



Using the _isValidTransfer hook to ensure the token is currently valid if
it's a standard transfer (not a mint nor burn)

### `_updateValidity(uint256 validFrom, uint256 validUntil)` (internal)



Update the validity dates, checking that they are correct, and
emitting an {UpdatedValidity} event


