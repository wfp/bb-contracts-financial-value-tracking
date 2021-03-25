// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "@openzeppelin/contracts/math/SafeMath.sol";
import "@openzeppelin/contracts/math/SignedSafeMath.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/utils/EnumerableSet.sol";

import "../interfaces/IBaseToken.sol";
import "../interfaces/IOrganization.sol";

contract BaseToken is IBaseToken, ERC20 {
	using SafeMath for uint256;
	using SignedSafeMath for int256;

	using EnumerableSet for EnumerableSet.Bytes32Set;

	// Holds accounting data for each account's role, specified by the `bytes32` key
	struct RoleAccounting {
		uint256 minted;
		uint256 burned;
		uint256 spendIn;
		uint256 spendOut;
		uint256 adjustIn;
		uint256 adjustOut;
	}

	// Accounting data for the whole contract
	struct GlobalAccounting {
		uint256 minted;
		uint256 burned;
	}

	GlobalAccounting private _globalAccounting;
	mapping(bytes32 => RoleAccounting) private _roleAccounting;

	// A Set of the currently valid categories
	EnumerableSet.Bytes32Set private _categories;

	IOrganization private immutable _organization;

	/**
	 * @dev Throws if called by any account that is not an admin in the organization or the organization itself
	 */
	modifier onlyAdmin() {
		require(
			organization() == _msgSender() || _organization.isAdmin(_msgSender()),
			"ERC20: caller is not authorized"
		);
		_;
	}

	constructor(
		bytes32 _category,
		string memory _name,
		string memory _symbol,
		uint8 _decimals,
		address _org
	) ERC20(_name, _symbol) {
		_addCategory(_category);
		_setupDecimals(_decimals);
		_organization = IOrganization(_org);
	}

	/// @inheritdoc IBaseToken
	function organization() public view override returns (address) {
		return address(_organization);
	}

	/// @inheritdoc IBaseToken
	function categories() public view override returns (bytes32[] memory) {
		bytes32[] memory values = new bytes32[](_categories.length());
		for (uint256 i = 0; i < values.length; i += 1) {
			values[i] = _categories.at(i);
		}
		return values;
	}

	/// @inheritdoc IBaseToken
	function isValidCategory(bytes32 category) public view override returns (bool) {
		return _categories.contains(category);
	}

	/// @inheritdoc IBaseToken
	function globalAccounting() public view override returns (uint256 minted, uint256 burned) {
		return (_globalAccounting.minted, _globalAccounting.burned);
	}

	/// @inheritdoc IBaseToken
	function roleAccounting(bytes32 role)
		public
		view
		override
		returns (
			uint256 minted,
			uint256 burned,
			uint256 spendIn,
			uint256 spendOut,
			uint256 adjustIn,
			uint256 adjustOut
		)
	{
		RoleAccounting memory acc = _roleAccounting[role];
		return (
			acc.minted,
			acc.burned,
			acc.spendIn,
			acc.spendOut,
			acc.adjustIn,
			acc.adjustOut
		);
	}

	/// @inheritdoc ERC20
	function transfer(address recipient, uint256 amount) public override(ERC20, IERC20) returns (bool) {
		_isValidTransfer(msg.sender, recipient, amount);
		_updateSpendAccounting(msg.sender, recipient, amount);
		return super.transfer(recipient, amount);
	}

	/// @inheritdoc ERC20
	function transferFrom(
		address sender,
		address recipient,
		uint256 amount
	) public override(ERC20, IERC20) returns (bool) {
		_isValidTransfer(sender, recipient, amount);
		_updateSpendAccounting(sender, recipient, amount);
		return super.transferFrom(sender, recipient, amount);
	}

	/// @inheritdoc IBaseToken
	function send(
		address sender,
		address recipient,
		uint256 amount
	) public override onlyAdmin returns (bool) {
		_isValidTransfer(sender, recipient, amount);
		_updateSpendAccounting(sender, recipient, amount);
		_transfer(sender, recipient, amount);
		return true;
	}

	/// @inheritdoc IBaseToken
	function adjust(
		address sender,
		address recipient,
		uint256 amount
	) public override onlyAdmin returns (bool) {
		_updateAdjustAccounting(sender, recipient, amount);
		_transfer(sender, recipient, amount);
		return true;
	}

	/// @inheritdoc IBaseToken
	function mint(address account, uint256 amount) public override onlyAdmin returns (bool) {
		_mint(account, amount);
		emit Minted(account, amount);
		return true;
	}

	/// @inheritdoc IBaseToken
	function burn(address account, uint256 amount) public override onlyAdmin returns (bool) {
		_burn(account, amount);
		emit Burned(account, amount);
		return true;
	}

	/// @inheritdoc IBaseToken
	function addCategory(bytes32 category) public override onlyAdmin {
		_addCategory(category);
	}

	/// @inheritdoc IBaseToken
	function removeCategory(bytes32 category) public override onlyAdmin {
		_removeCategory(category);
	}

	/**
	 * @dev Returns the `role` registered with the given account. Returns `0x0` for the
	 * null account.
	 */
	function _role(address _account) internal view returns (bytes32) {
		if (_account == address(0x0)) {
			return bytes32(0x0);
		}
		return _organization.role(_account);
	}

	/**
	 * @dev Update the `spend` accounting data for the from and to roles accordingly
	 */
	function _updateSpendAccounting(address from, address to, uint256 amount) internal {
		bytes32 fromRole = _role(from);
		bytes32 toRole = _role(to);

		_roleAccounting[fromRole].spendOut = _roleAccounting[fromRole].spendOut.add(amount);
		_roleAccounting[toRole].spendIn = _roleAccounting[toRole].spendIn.add(amount);
	}

	/**
	 * @dev Update the `adjust` accounting data for the from and to roles accordingly
	 */
	function _updateAdjustAccounting(address from, address to, uint256 amount) internal {
		bytes32 fromRole = _role(from);
		bytes32 toRole = _role(to);

		_roleAccounting[fromRole].adjustOut = _roleAccounting[fromRole].adjustOut.add(amount);
		_roleAccounting[toRole].adjustIn = _roleAccounting[toRole].adjustIn.add(amount);
	}

	/**
	 * @dev Override the `_mint` method to update accouting data
	 */
	function _mint(address account, uint256 amount) internal override {
		super._mint(account, amount);

		bytes32 accRole = _role(account);
		_globalAccounting.minted = _globalAccounting.minted.add(amount);
		_roleAccounting[accRole].minted = _roleAccounting[accRole].minted.add(amount);
	}

	/**
	 * @dev Override the `_burn` method to update accouting data
	 */
	function _burn(address account, uint256 amount) internal override {
		super._burn(account, amount);

		bytes32 accRole = _role(account);
		_globalAccounting.burned = _globalAccounting.burned.add(amount);
		_roleAccounting[accRole].burned = _roleAccounting[accRole].burned.add(amount);
	}

	/**
	 * @dev Ensure that a transfer is valid, given the `from` and `to` accounts. This can be extended
	 * in any Token extending this contract, in order to add new transfer validity checks (cf. ExpiringToken)
	 */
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

	/**
	 * @dev Add a category to the `_categories` set and emit an event, only if not already set
	 */
	function _addCategory(bytes32 category) internal {
		if (_categories.add(category)) {
			emit AddedCategory(category);
		}
	}

	/**
	 * @dev Remove a category from the `_categories` set and emit an event, only if already set
	 */
	function _removeCategory(bytes32 category) internal {
		if (_categories.remove(category)) {
			emit RemovedCategory(category);
		}
	}
}
