// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "../interfaces/IBaseToken.sol";
import "../interfaces/IOrganization.sol";

contract BaseToken is IBaseToken, ERC20 {
	// NOTE: Regarding int256(amount) casts:
	// - Used for Accounting purposes.
	// - Reverting is possible if amount > type(int256).max, so backend services must validate values before calling functions that use it.

	// Holds accounting data for each account's userRole, specified by the `bytes32` key
	struct RoleAccounting {
		int256 minted;
		int256 burned;
		int256 spendIn;
		int256 spendOut;
		int256 adjustIn;
		int256 adjustOut;
	}

	// Accounting data for the whole contract
	struct GlobalAccounting {
		int256 minted;
		int256 burned;
	}

	GlobalAccounting private _globalAccounting;
	mapping(bytes32 => RoleAccounting) private _roleAccounting;
	bool private editing;
	string public metadata;
	IOrganization private _organization;
	uint8 private immutable _decimals;

	/**
	 * @dev Throws if called by any account that is not an admin in the organization or the organization itself
	 */
	modifier onlyAdmin() {
		require(
			organization() == msg.sender || _organization.isAdmin(msg.sender),
			"ERC20: caller is not authorized"
		);
		_;
	}

	/**
	 * @dev Throws if called by any account that is not an admin manager in the organization or the organization itself
	 */
	modifier onlyAdminManager() {
		require(
			organization() == msg.sender || _organization.isAdminManager(msg.sender),
			"ERC20: caller is not authorized"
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

	/**
	 * @dev Throws if called when contract is not in editing state
	 */
	modifier whenEditing() {
		require(isEditing(), "Token: not editing");
		_;
	}

	constructor(
		// eg. "WFP Jordan JOD Food"
		string memory _name,
		// eg. "WFP_JOR_JOD_FOOD"
		string memory _symbol,
		// eg. 2
		// NOTE: BaseToken contract purposely does not conform to ERC20 specifications,
		// and need no checks between 0 and 18, thereby accept any uint8 value for the number of decimals
		uint8 decimals_,
		// eg. addressOf(WFP_ORG)
		address _org
	) ERC20(_name, _symbol) {
		require(_org != address(0x0), "Organization address cannot be the zero address.");
		_decimals = decimals_;
		_organization = IOrganization(_org);
	}

	function decimals() public view virtual override returns (uint8) {
		return _decimals;
	}

	/// @inheritdoc IBaseToken
	function organization() public view override returns (address) {
		return address(_organization);
	}

	/// @inheritdoc IBaseToken
	function validity() public view virtual override(IBaseToken) returns (uint256 validFrom, uint256 validUntil) {
		return (0, 0);
	}

	/// @inheritdoc IBaseToken
	function changeOrganization(address _newOrganization) public override onlyAdminManager {
		_organization = IOrganization(_newOrganization);
	}

	/// @inheritdoc IBaseToken
	function globalAccounting() public view override returns (int256 minted, int256 burned) {
		return (_globalAccounting.minted, _globalAccounting.burned);
	}

	/// @inheritdoc IBaseToken
	function isEditing() public view override returns (bool) {
		return editing;
	}

	/// @inheritdoc IBaseToken
	function edit(bool _editing) public override onlyAdminManager {
		editing = _editing;
		emit EditStateChange(_editing);
	}

	/// @inheritdoc IBaseToken
	function setMetadata(string memory _metadata) public override onlyAdmin {
		metadata = _metadata;
		emit MetadataChange(_metadata);
	}

	/// @inheritdoc IBaseToken
	function setRoleAccounting(
		bytes32 userRole,
		int256 minted,
		int256 burned,
		int256 spendIn,
		int256 spendOut,
		int256 adjustIn,
		int256 adjustOut
	) public override whenEditing onlyAdmin {
		_roleAccounting[userRole] = RoleAccounting({
			minted: minted,
			burned: burned,
			spendIn: spendIn,
			spendOut: spendOut,
			adjustIn: adjustIn,
			adjustOut: adjustOut
		});
		emit RoleAccountingEdited(userRole, minted, burned, spendIn, spendOut, adjustIn, adjustOut);
	}

	/// @inheritdoc IBaseToken
	function setGlobalAccounting(int256 _minted, int256 _burned) public override whenEditing onlyAdmin {
		_globalAccounting = GlobalAccounting(_minted, _burned);
		emit GlobalAccountingEdited(_minted, _burned);
	}

	/// @inheritdoc IBaseToken
	function roleAccounting(bytes32 userRole)
		public
		view
		override
		returns (
			int256 minted,
			int256 burned,
			int256 spendIn,
			int256 spendOut,
			int256 adjustIn,
			int256 adjustOut
		)
	{
		RoleAccounting memory acc = _roleAccounting[userRole];
		return (acc.minted, acc.burned, acc.spendIn, acc.spendOut, acc.adjustIn, acc.adjustOut);
	}

	/// @inheritdoc ERC20
	function transfer(address recipient, uint256 amount) public override(ERC20, IERC20) whenNotPaused returns (bool) {
		_isValidTransfer(msg.sender, recipient, amount);
		_updateSpendAccounting(msg.sender, recipient, int256(amount));
		return super.transfer(recipient, amount);
	}

	/// @inheritdoc ERC20
	function transferFrom(
		address sender,
		address recipient,
		uint256 amount
	) public override(ERC20, IERC20) whenNotPaused returns (bool) {
		_isValidTransfer(sender, recipient, amount);
		_updateSpendAccounting(sender, recipient, int256(amount));
		return super.transferFrom(sender, recipient, amount);
	}

	/// @inheritdoc IBaseToken
	function forceTransfer(
		address sender,
		address recipient,
		uint256 amount,
		bool checkValidity,
		bool isAdjust
	) public override whenNotPaused onlyAdmin returns (bool) {
		if (checkValidity) {
			_isValidTransfer(sender, recipient, amount);
		}
		if (isAdjust) {
			_updateAdjustAccounting(sender, recipient, int256(amount));
		} else {
			_updateSpendAccounting(sender, recipient, int256(amount));
		}
		_transfer(sender, recipient, amount);
		return true;
	}

	/// @inheritdoc IBaseToken
	function mint(address account, uint256 amount) public override whenNotPaused onlyAdmin returns (bool) {
		_mintWithAccounting(account, amount);
		return true;
	}

	/// @inheritdoc IBaseToken
	function burn(address account, uint256 amount) public override whenNotPaused onlyAdmin returns (bool) {
		_burnWithAccounting(account, amount);
		return true;
	}

	/**
	 * @dev Returns the `userRole` registered with the given account. Returns `0x0` for the
	 * null account.
	 */
	function _userRole(address _account) internal view returns (bytes32) {
		if (_account == address(0x0)) {
			return bytes32(0x0);
		}
		return _organization.userRole(_account);
	}

	/**
	 * @dev Update the `spend` accounting data for the from and to roles accordingly
	 */
	function _updateSpendAccounting(
		address from,
		address to,
		int256 amount
	) internal {
		bytes32 fromRole = _userRole(from);
		bytes32 toRole = _userRole(to);

		_roleAccounting[fromRole].spendOut += amount;
		_roleAccounting[toRole].spendIn += amount;
	}

	/**
	 * @dev Update the `adjust` accounting data for the from and to roles accordingly
	 */
	function _updateAdjustAccounting(
		address from,
		address to,
		int256 amount
	) internal {
		bytes32 fromRole = _userRole(from);
		bytes32 toRole = _userRole(to);

		_roleAccounting[fromRole].adjustOut += amount;
		_roleAccounting[toRole].adjustIn += amount;
	}

	/**
	 * @dev Mint tokens and update accounting data
	 */
	function _mintWithAccounting(address account, uint256 amount) internal {
		_mint(account, amount);

		bytes32 accRole = _userRole(account);
		_globalAccounting.minted += int256(amount);
		_roleAccounting[accRole].minted += int256(amount);
	}

	/**
	 * @dev Burn tokens and update accounting data
	 */
	function _burnWithAccounting(address account, uint256 amount) internal {
		_burn(account, amount);

		bytes32 accRole = _userRole(account);
		_globalAccounting.burned += int256(amount);
		_roleAccounting[accRole].burned += int256(amount);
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
		amount; // silence unused variable warning
		// Ensure that the transfer is authorized for standard transfers (ie. not mint or burn)
		if (from != address(0x0) && to != address(0x0)) {
			bytes32 fromRole = _userRole(from);
			bytes32 toRole = _userRole(to);

			require(_organization.isTransferAuthorized(fromRole, toRole), "ERC20: transfer is not authorized");
		}
	}
}
