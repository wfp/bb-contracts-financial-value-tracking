// SPDX-License-Identifier: BSD-2
import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "../interfaces/IOrganization.sol";
import "@openzeppelin/contracts/math/SafeMath.sol";
import "../interfaces/IUniqueToken.sol";

contract UniqueToken is IUniqueToken, ERC721 {
	using SafeMath for uint256;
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
			organization() == _msgSender() || _organization.isAdmin(_msgSender()),
			"ERC721: caller is not authorized"
		);
		_;
	}

	/**
	 * @dev Throws if called by any account that is not an admin manager in the organization or the organization itself
	 */
	modifier onlyAdminManager() {
		require(
			organization() == _msgSender() || _organization.isAdminManager(_msgSender()),
			"ERC721: caller is not authorized"
		);
		_;
	}

	/**
	 * @dev Throws if called when organization contract is paused
	 */
	modifier whenNotPaused() {
		require(!_organization.paused(), "Pausable: paused");
		_;
	}

	constructor(
		string memory _name,
		string memory _symbol,
		address _org,
		bool _isTransferable
	) ERC721(_name, _symbol) {
		_organization = IOrganization(_org);
		isTransferable = _isTransferable;
	}

	/// @inheritdoc IUniqueToken
	function validity() public view override returns (uint256 validFrom, uint256 validUntil) {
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
		_globalAccounting.minted = _globalAccounting.minted.add(1);
		return true;
	}

	/// @inheritdoc IUniqueToken
	function burn(uint256 tokenId) public override whenNotPaused onlyAdmin returns (bool) {
		_burn(tokenId);
		_globalAccounting.burned = _globalAccounting.burned.add(1);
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
			revert("token is not transferable");
		}
		super.transferFrom(from, to, tokenId);
	}

	/// @inheritdoc ERC721
	function safeTransferFrom(
		address from,
		address to,
		uint256 tokenId
	) public override(ERC721, IERC721) whenNotPaused {
		if (!isTransferable) {
			revert("token is not transferable");
		}
		super.safeTransferFrom(from, to, tokenId);
	}

	/// @inheritdoc ERC721
	function safeTransferFrom(
		address from,
		address to,
		uint256 tokenId,
		bytes memory _data
	) public override(ERC721, IERC721) whenNotPaused {
		if (!isTransferable) {
			revert("token is not transferable");
		}
		super.safeTransferFrom(from, to, tokenId, _data);
	}
}
