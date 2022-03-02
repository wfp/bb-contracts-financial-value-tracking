// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";

interface IUniqueToken is IERC721 {
	/**
	 * @dev Emitted when global metadata changes
	 */
	event MetadataChange(bytes32 metadata);

	/**
	 * @dev Returns the address of the registered Organization (this should be immutable)
	 */
	function organization() external view returns (address);

	/**
	 * @dev Returns the current token's validity period (valid from and to),
	 * as a UNIX timestamp (in s.)
	 * returns 0,0 if not an expiring token
	 */
	function validity() external pure virtual returns (uint256 validFrom, uint256 validUntil);

	/**
	 * @dev allows the organization to be changed (upgraded) by the admin manager
	 * this is super dangerous and should only be used under advisment as there are certain
	 * interfaces that need to be maintained and may brick the contract if not properly done.
	 */
	function changeOrganization(address _newOrganization) external;

	/**
	 * @dev allows admin to set the metadata
	 */
	function setMetadata(bytes32 _metadata) external;

	/**
	 * @dev Returns the global accounting values for `totalMinted` and `totalBurned`
	 * Note that this should always be true:
	 *    - `totalSupply == totalMinted - totalBurned`
	 *    - `totalBurned <= totalMinted`
	 */
	function globalAccounting() external view returns (uint256 minted, uint256 burned);

	/**
	 * @dev Creates `tokenId` and assigns it to `account`, increasing
	 * the total supply.
	 *
	 * Emits a {IERC721-Transfer} event.
	 *
	 * Requirements:
	 * - the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
	 * - `account` cannot be the zero address.
	 */
	function mint(address account, uint256 tokenId) external returns (bool);

	/**
	 * @dev Removes `tokenId` token from `account`, decreasing the total supply.
	 *
	 * Emits a {IERC721-Transfer} event.
	 *
	 * Requirements:
	 * - the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
	 */
	function burn(uint256 tokenId) external returns (bool);

	/**
	 * @dev sets `token metadata` of a tokenId,
	 *
	 * No emitted event.
	 *
	 * Requirements:
	 * - the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
	 */
	function setTokenURI(uint256 tokenId, string memory _tokenURI) external returns (bool);
}
