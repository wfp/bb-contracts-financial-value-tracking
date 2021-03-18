## `ExpiringToken`






### `constructor(string _name, string _symbol, address _org, uint256 validFrom, uint256 validUntil)` (public)





### `validity() → uint256 validFrom, uint256 validUntil` (public)





### `isValid() → bool` (public)





### `updateValidity(uint256 validFrom, uint256 validUntil)` (public)





### `_beforeTokenTransfer(address from, address to, uint256 amount)` (internal)



Using the _beforeTokenTransfer hook to ensure the token is currently valid if
it's a standard transfer (not a mint nor burn)

### `_updateValidity(uint256 validFrom, uint256 validUntil)` (internal)



Update the validity dates, checking that they are correct, and
emitting an {UpdatedValidity} event


