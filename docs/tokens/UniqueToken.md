## `UniqueToken`

### `onlyAdmin()`



Throws if called by any account that is not an admin in the organization or the organization itself

### `onlyAdminManager()`



Throws if called by any account that is not an admin manager in the organization or the organization itself

### `whenNotPaused()`



Throws if called when organization contract is paused

### `constructor(string _name, string _symbol, address _org, bool isTransferable)` (public)

### `organization() → address` (external)



Returns the address of the registered Organization (this should be immutable)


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

### `transferFrom(address from, address to, uint256 tokenId) → bool` (public)



See {IERC721-transfer}.
emits an {Approval} event indicating the updated allowance. This is not
required by the EIP. See the note at the beginning of {ERC721}.
Requirements:
- `recipient` and `sender` cannot be the zero address.
- the caller must have a balance of at least `amount`.
- transfers must be enables

### `safeTransferFrom(address sender, address recipient, uint256 amount) → bool` (public)



See {IERC721-safeTransferFrom}.
Emits an {Approval} event indicating the updated allowance. This is not
required by the EIP. See the note at the beginning of {ERC721}.
Requirements:
- `sender` and `recipient` cannot be the zero address.
- `sender` must have a balance of at least `amount`.
- the caller must have allowance for ``sender``'s tokens of at least
`amount`.
- If contract must be able to receive erc721 token


### `safeTransferFrom(address sender, address recipient, uint256 amount, bytes _data) → bool` (public)



See {IERC721-safeTransferFrom}.
Emits an {Approval} event indicating the updated allowance. This is not
required by the EIP. See the note at the beginning of {ERC721}.
Requirements:
- `sender` and `recipient` cannot be the zero address.
- `sender` must have a balance of at least `amount`.
- the caller must have allowance for ``sender``'s tokens of at least
`amount`.
- If contract must be able to receive erc721 token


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
