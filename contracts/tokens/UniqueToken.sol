// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "../interfaces/IOrganization.sol";
import "../interfaces/IUniqueToken.sol";

contract UniqueToken is IUniqueToken, ERC721URIStorage {
	IOrganization private _organization;
	bytes32 public metadata;
	bool public isTransferable;

	// Accounting data for the whole contract
	struct GlobalAccounting {
		uint256 minted;
		uint256 burned;
	}

	GlobalAccounting private _globalAccounting;

	/**
	 * @dev Throws if called by any account that is not an admin in the organization or the organization itself
	 */
	modifier onlyAdmin() {
		require(
			organization() == msg.sender || _organization.isAdmin(msg.sender),
			"unauthorized"
		);
		_;
	}

	/**
	 * @dev Throws if called by any account that is not an admin manager in the organization or the organization itself
	 */
	modifier onlyAdminManager() {
		require(
			organization() == msg.sender || _organization.isAdminManager(msg.sender),
			"unauthorized"
		);
		_;
	}

	/**
	 * @dev Throws if called when organization contract is paused
	 */
	modifier whenNotPaused() {
		require(!_organization.paused(), "paused");
		_;
	}

	constructor(
		string memory _name,
		string memory _symbol,
		address _org,
		bool _isTransferable
	) ERC721(_name, _symbol) {
		require(_org != address(0x0), "Organization address cannot be the zero address.");
		_organization = IOrganization(_org);
		isTransferable = _isTransferable;
	}

	/// @inheritdoc IUniqueToken
	function validity() public pure override returns (uint256 validFrom, uint256 validUntil) {
		return (0, 0);
	}

	/// @inheritdoc IUniqueToken
	function globalAccounting() public view override returns (uint256 minted, uint256 burned) {
		return (_globalAccounting.minted, _globalAccounting.burned);
	}

	/// @inheritdoc IUniqueToken
	function setMetadata(bytes32 _metadata) public override onlyAdmin {
		metadata = _metadata;
		emit MetadataChange(_metadata);
	}

	/// @inheritdoc IUniqueToken
	function organization() public view override returns (address) {
		return address(_organization);
	}

	/// @inheritdoc IUniqueToken
	function changeOrganization(address _newOrganization) public override onlyAdminManager {
		_organization = IOrganization(_newOrganization);
	}

	/// @inheritdoc IUniqueToken
	function mint(address to, uint256 tokenId) public override whenNotPaused onlyAdmin returns (bool) {
		_safeMint(to, tokenId);
		_globalAccounting.minted += 1;
		return true;
	}

	/// @inheritdoc IUniqueToken
	function burn(uint256 tokenId) public override whenNotPaused onlyAdmin returns (bool) {
		_burn(tokenId);
		_globalAccounting.burned += 1;
		return true;
	}

	/// @inheritdoc IUniqueToken
	function setTokenURI(uint256 tokenId, string memory _tokenURI)
		public
		override
		whenNotPaused
		onlyAdmin
		returns (bool)
	{
		_setTokenURI(tokenId, _tokenURI);
		return true;
	}

	/// @inheritdoc ERC721
	function transferFrom(
		address from,
		address to,
		uint256 tokenId
	) public override(ERC721, IERC721) whenNotPaused {
		if (!isTransferable) {
			revert("UniqueToken: not transferable");
		}
		super.transferFrom(from, to, tokenId);
	}

	/// @inheritdoc ERC721
	function safeTransferFrom(
		address from,
		address to,
		uint256 tokenId,
		bytes memory _data
	) public override(ERC721, IERC721) whenNotPaused {
		if (!isTransferable) {
			revert("UniqueToken: not transferable");
		}
		super.safeTransferFrom(from, to, tokenId, _data);
	}

	/**
	 * @dev See {IERC165-supportsInterface}.
	 */
	function supportsInterface(bytes4 interfaceId)
		public
		view
		override(ERC721URIStorage, IERC165)
		returns (bool)
	{
		return super.supportsInterface(interfaceId);
	}

	/**
	 * @dev See {IERC721Metadata-tokenURI}.
	 */
	function tokenURI(uint256 tokenId)
		public
		view
		override(ERC721URIStorage)
		returns (string memory)
	{
		return super.tokenURI(tokenId);
	}
}
