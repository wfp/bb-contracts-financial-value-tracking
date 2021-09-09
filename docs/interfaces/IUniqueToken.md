## `IUniqueToken`






### `organization() → address` (external)



Returns the address of the registered Organization (this should be immutable)


### `validity() → uint256 validFrom, uint256 validUntil` (external)



Returns the current token's validity period (valid from and to),
as a UNIX timestamp (in s.). Returns (0,0) if does not expire


### `globalAccounting() → uint256 minted, uint256 burned` (external)



Returns the global accounting values for `totalMinted` and `totalBurned`
Note that this should always be true:
   - `totalSupply == totalMinted - totalBurned`
   - `totalBurned <= totalMinted`


### `mint(address account, uint256 tokenId) → bool` (external)



Creates `tokenId` tokens and assigns them to `account`, increasing
the total supply.

Emits {Minted} and {IERC721-Transfer} events.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
- `account` cannot be the zero address.

### `burn(uint256 tokenId) → bool` (external)



Removes `amount` tokens and from `account`, decreasing the total supply.

Emits {Burned} and {IERC721-Transfer} events.

Requirements:
- the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
- `account` cannot be the zero address.


### `changeOrganization(address _newOrganization)` (external)

allows the organization to be upgraded but this is super dangerous. Interfaces need to be maintained.



### `setMetadata(bytes32 _metadata)` (external)

sets the metadata


### `Minted(address to, uint256 tokenId)`



Emitted when new tokens is minted to the `to` account

### `Burned(uint256 tokenId)`



Emitted when token is burnt


### `MetadataChange(bytes32 metadata);`



Emitted when metadata is changed
