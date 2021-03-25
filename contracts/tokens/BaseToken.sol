// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "@openzeppelin/contracts/math/SafeMath.sol";
import "@openzeppelin/contracts/math/SignedSafeMath.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/utils/EnumerableSet.sol";

import "../interfaces/IBaseToken.sol";
import "../Organization.sol";

contract BaseToken is IBaseToken, ERC20 {
	using SafeMath for uint256;
	using SignedSafeMath for int256;

	using EnumerableSet for EnumerableSet.Bytes32Set;

	// Beneficiary Net Uploads
	//       	=> minted[BENEF] - burned[BENEF]

	// Beneficiary Net Expenditure
	// 		=> (minted[BENEF] - burned[BENEF]) - balances[BENEF]

	// Vendor Net Payements
	// 		=> burned[VENDOR] - minted[VENDOR]

	// Total Benef balances => balances[BENEF]
	// Total Vendor balances => balances[VENDOR]
	// Total WFP Liability => totalSupply
	// 							== totalMinted - totalBurned
	// 							== balances[BENEF] + balances[VENDOR]

	/**
	 * Holds accounting data for each account's role,
	 * specified by the `bytes32` key
	 */
	struct Accounting {
		// key (eg. `sha3("BENEFICIARIES")`)
		mapping(bytes32 => uint256) minted;
		mapping(bytes32 => uint256) burned;
		mapping(bytes32 => int256) balances;
		uint256 totalMinted;
		uint256 totalBurned;
	}

	Accounting private _accounting;

	// A Set of the currently valid categories
	EnumerableSet.Bytes32Set private _categories;

	Organization private immutable _organization;

    /**
     * @dev Throws if called by any account that is not an admin in the organization or the organization itself
     */
    modifier onlyAdmin() {
        require(organization() == _msgSender() || _organization.isAdmin(_msgSender()), "ERC20: caller is not authorized");
        _;
    }

 	/**
     * @dev Throws if called when organization contract is paused
     */
	modifier whenNotPaused() {
		require(!_organization.paused(), "Pausable: paused");
		_;
	}

	constructor(bytes32 _category, string memory _name, string memory _symbol, uint8 _decimals, address _org) ERC20(_name, _symbol) {
		_addCategory(_category);
		_setupDecimals(_decimals);
		_organization = Organization(_org);
	}

	/**
	 * @dev See {IBaseToken-organization}.
	 */
	function organization() public view override returns (address) {
		return address(_organization);
	}

	/**
	 * @dev See {IBaseToken-categories}.
	 */
	function categories() public view override returns (bytes32[] memory) {
		bytes32[] memory values = new bytes32[](_categories.length());
		for (uint256 i = 0; i < values.length; i += 1) {
			values[i] = _categories.at(i);
		}
		return values;
	}

	/**
	 * @dev See {IBaseToken-isValidCategory}.
	 */
	function isValidCategory(bytes32 category) public view override returns (bool) {
		return _categories.contains(category);
	}

	/**
	 * @dev See {IBaseToken-totalAccounting}.
	 */
	function totalAccounting() public view override returns (uint256 minted, uint256 burned) {
		return (_accounting.totalMinted, _accounting.totalBurned);
	}

	/**
	 * @dev See {IBaseToken-totalAccounting}.
	 */
	function accountingFor(bytes32 role)
		public
		view
		override
		returns (
			uint256 minted,
			uint256 burned,
			int256 balances
		)
	{
		return (_accounting.minted[role], _accounting.burned[role], _accounting.balances[role]);
	}

    /**
     * @dev See {IERC20-transfer}.
     */
    function transfer(address recipient, uint256 amount) public override(ERC20, IERC20) whenNotPaused returns (bool) {
		_isValidTransfer(msg.sender, recipient, amount);
		return super.transfer(recipient, amount);
	}

	/**
	 * @dev See {IERC20-transferFrom}.
	 */
	function transferFrom(
		address sender,
		address recipient,
		uint256 amount
	) public whenNotPaused override(ERC20, IERC20) returns (bool) {
		_isValidTransfer(sender, recipient, amount);
		return super.transferFrom(sender, recipient, amount);
	}

	/**
	 * @dev See {IBaseToken-send}.
	 */
	function send(
		address sender,
		address recipient,
		uint256 amount,
		bool checkValidity
	) public whenNotPaused override onlyAdmin returns (bool) {
		if (checkValidity) {
			_isValidTransfer(sender, recipient, amount);
		}
		_transfer(sender, recipient, amount);
		return true;
	}

    /**
     * @dev See {IBaseToken-mint}.
     */
    function mint(address account, uint256 amount) public onlyAdmin whenNotPaused override returns (bool) {
		_mint(account, amount);
		emit Minted(account, amount);
		return true;
	}

	/**
	 * @dev See {IBaseToken-burn}.
	 */
	function burn(address account, uint256 amount) public override onlyAdmin whenNotPaused returns (bool) {
		_burn(account, amount);
		emit Burned(account, amount);
		return true;
	}

    /**
     * @dev See {IBaseToken-addCategory}.
     */
	function addCategory(bytes32 category) public whenNotPaused onlyAdmin override {
		_addCategory(category);
	}

    /**
     * @dev See {IBaseToken-removeCategory}.
     */
	function removeCategory(bytes32 category) public whenNotPaused onlyAdmin override {
		_removeCategory(category);
	}

	function _role(address _account) internal view returns (bytes32) {
		if (_account == address(0x0)) {
			return bytes32(0x0);
		}
		return _organization.role(_account);
	}

	/**
	 * @dev Using the _beforeTokenTransfer hook to update the accounting data:
	 *   - Token transfers **cannot** be from or to the `0x0` address
	 *   - This means that any transfer from `0x0` is a mint, and to `0x0` is a burn
	 */
	function _beforeTokenTransfer(
		address from,
		address to,
		uint256 amount
	) internal virtual override {
		bytes32 fromRole = _role(from);
		bytes32 toRole = _role(to);

		if (from == address(0x0)) {
			// Minting new tokens
			_accounting.totalMinted = _accounting.totalMinted.add(amount);
			_accounting.minted[toRole] = _accounting.minted[toRole].add(amount);
		} else {
			_accounting.balances[fromRole] = _accounting.balances[fromRole].sub(int256(amount));
		}

		if (to == address(0x0)) {
			// Burning tokens
			_accounting.totalBurned = _accounting.totalBurned.add(amount);
			_accounting.burned[fromRole] = _accounting.burned[fromRole].add(amount);
		} else {
			_accounting.balances[toRole] = _accounting.balances[toRole].add(int256(amount));
		}
	}

	function _isValidTransfer(
		address from,
		address to,
		uint256 amount
	) internal virtual {
		amount;
		// Ensure that the transfer is authorized for standard transfers (ie. not mint or burn)
		if (from != address(0x0) && to != address(0x0)) {
			bytes32 fromRole = _role(from);
			bytes32 toRole = _role(to);

			require(_organization.isTransferAuthorized(fromRole, toRole), "ERC20: transfer is not authorized");
		}
	}

	function _addCategory(bytes32 category) internal {
		if (_categories.add(category)) {
			emit AddedCategory(category);
		}
	}

	function _removeCategory(bytes32 category) internal {
		if (_categories.remove(category)) {
			emit RemovedCategory(category);
		}
	}
}
