// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/math/SafeMath.sol";
import "@openzeppelin/contracts/math/SignedSafeMath.sol";
import "@openzeppelin/contracts/utils/EnumerableSet.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/SafeCast.sol";

import "./interfaces/IBaseToken.sol";
import "./interfaces/IOrganization.sol";
import "./interfaces/ISystemRegistrar.sol";

contract Organization is IOrganization, Pausable, AccessControl {
	using SafeMath for uint256;
	using SafeMath for uint128;
	using SignedSafeMath for int256;
	using SafeCast for uint256;

	struct Transaction {
		// Category of this transaction
		bytes32 category;
		// Hash of `from | to` that *must* be checked when operating on this transaction
		bytes16 accounts;
		// Sum of all the amounts transfered, which is the overall transaction value
		uint128 value;
		// Sum of all adjustments after finalization
		int256 adjustments;
	}

	mapping(bytes32 => mapping(bytes32 => bool)) private _authorizedTransfers;
	mapping(bytes32 => Transaction) private _transactions;

	// Mapping from token ID (bytes32) to the token contract address
	mapping(bytes32 => address) private _tokensAddress;
	// Mapping from token contract address to token ID (bytes32)
	mapping(address => bytes32) private _tokensId;
	// List of registered token addresses
	address[] private _tokens;

	// The system registrar
	ISystemRegistrar public immutable registrar;

	// Accounts w/ `ORG_SUPER_ADMIN_ROLE` can add/remove `ORG_ADMIN` accounts
	bytes32 public constant ORG_SUPER_ADMIN_ROLE = keccak256("ORG_SUPER_ADMIN_ROLE");
	// Only accounts w/ `ORG_ADMIN_ROLE` can execute `onlyAdmin` actions
	bytes32 public constant ORG_ADMIN_ROLE = keccak256("ORG_ADMIN_ROLE");

	/*****************************************/
	/*************** MODIFIERS ***************/
	/*****************************************/

	/**
	 * @dev Ensures that the caller is an Organization administrator
	 */
	modifier onlyAdmin {
		require(isAdmin(msg.sender), "Organization: not an admin");
		_;
	}

	/**
	 * @dev Ensures that the caller is an Organization administrator or the given address
	 */
	modifier onlyAdminOr(address expectedSender) {
		require(msg.sender == expectedSender || isAdmin(msg.sender), "Organization: not an admin");
		_;
	}

	/**
	 * @dev Ensures that the specified `token` has been registered
	 */
	modifier onlyKnownToken(address token) {
		_ensureTokenValidity(token);
		_;
	}

	/**
	 * @dev Ensures that the specified `token` has been registered and has the specified `category`
	 */
	modifier onlyValidToken(address token, bytes32 category) {
		_ensureTokenValidity(token, category);
		_;
	}

	/**
	 * @dev Ensures that the specified `tokens` have been registered and have the specified `category`
	 */
	modifier onlyValidTokens(address[] memory tokens, bytes32 category) {
		for (uint256 i = 0; i < tokens.length; i += 1) {
			_ensureTokenValidity(tokens[i], category);
		}
		_;
	}

	/**
	 * @dev Ensures that the given `txid` has been registered, and corresponds to the specified `from` and `to` accounts
	 */
	modifier onlyValidTransaction(
		bytes32 txid,
		address from,
		address to
	) {
		require(_transactions[txid].accounts != bytes16(0x0), "Organization: unknown transaction");
		require(
			_transactions[txid].accounts == _getTransactionHash(from, to),
			"Organization: invalid transaction accounts"
		);
		_;
	}

	constructor(address _registrar) {
		// Accounts w/ `ORG_SUPER_ADMIN_ROLE` can grant/revoke other `ORG_SUPER_ADMIN` accounts
		_setRoleAdmin(ORG_SUPER_ADMIN_ROLE, ORG_SUPER_ADMIN_ROLE);
		// Accounts w/ `ORG_SUPER_ADMIN_ROLE` can grant/revoke `ORG_ADMIN` accounts
		_setRoleAdmin(ORG_ADMIN_ROLE, ORG_SUPER_ADMIN_ROLE);
		// By default, the contract creator is an `ORG_SUPER_ADMIN`
		_setupRole(ORG_SUPER_ADMIN_ROLE, msg.sender);

		registrar = ISystemRegistrar(_registrar);
	}

	/// @inheritdoc IOrganization
	function isAdmin(address account) public view override returns (bool) {
		return hasRole(ORG_ADMIN_ROLE, account);
	}

	/// @inheritdoc IOrganization
	function role(address account) public view override returns (bytes32) {
		return registrar.role(account);
	}

	/***********************************************/
	/*************** TOKENS REGISTRY ***************/
	/***********************************************/

	/// @inheritdoc IOrganization
	function getTokensCount() public view override returns (uint256) {
		return _tokens.length;
	}

	/// @inheritdoc IOrganization
	function getTokenAt(uint256 index) public view override returns (address token, bytes32 id) {
		require(index < _tokens.length, "Organization: index out of bounds");
		token = _tokens[index];
		return (token, _tokensId[token]);
	}

	/// @inheritdoc IOrganization
	function getTokenById(bytes32 tokenId) public view override returns (address token) {
		return _tokensAddress[tokenId];
	}

	/// @inheritdoc IOrganization
	function getTokenByAddress(address token) public view override returns (bytes32 tokenId) {
		return _tokensId[token];
	}

	/// @inheritdoc IOrganization
	function hasToken(address token) public view override returns (bool) {
		return _tokensId[token] != bytes32(0x0);
	}

	/// @inheritdoc IOrganization
	function hasTokenId(bytes32 tokenId) public view override returns (bool) {
		return _tokensAddress[tokenId] != address(0x0);
	}

	/// @inheritdoc IOrganization
	function registerToken(address token, bytes32 tokenId)
		public
		override
		onlyAdminOr(address(registrar.tokenFactory()))
	{
		// Check that the given token address is not null
		require(token != address(0x0), "Organization: invalid token address");
		// Check that the given token ID is not null
		require(tokenId != bytes32(0x0), "Organization: invalid token ID");
		// Check that it hasn't already been registered
		require(!hasToken(token), "Organization: token already registered");
		// Check that the ID hasn't already been registered
		require(!hasTokenId(tokenId), "Organization: token ID already registered");

		_tokensAddress[tokenId] = token;
		_tokensId[token] = tokenId;
		_tokens.push(token);

		emit TokenAdded(token);
	}

	/***************************************************/
	/*************** TOKENS TRANSACTIONS ***************/
	/***************************************************/

	/// @inheritdoc IOrganization
	function balanceOf(address account, address[] calldata tokens) public view override returns (uint256[] memory) {
		uint256[] memory balances = new uint256[](tokens.length);
		for (uint256 i = 0; i < tokens.length; i += 1) {
			_ensureTokenValidity(tokens[i]);
			balances[i] = IBaseToken(tokens[i]).balanceOf(account);
		}
		return balances;
	}

	/// @inheritdoc IOrganization
	function getTransaction(bytes32 txid)
		public
		view
		override
		returns (
			bytes32 category,
			uint256 value,
			int256 adjustments
		)
	{
		Transaction memory tr = _transactions[txid];
		return (tr.category, tr.value, tr.adjustments);
	}

	/// @inheritdoc IOrganization
	function transfer(
		bytes32 txid,
		bytes32 category,
		address to,
		address[] memory tokens,
		uint256[] memory amounts
	) public override onlyValidTokens(tokens, category) {
		require(_transactions[txid].accounts == bytes16(0x0), "Organization: transaction already known");
		require(tokens.length == amounts.length, "Organization: tokens and amount length mismatch");

		uint256 value = 0;
		for (uint256 i = 0; i < tokens.length; i += 1) {
			address token = tokens[i];
			uint256 amount = amounts[i];
			// Send tokens and lock them at the recipient account ; enforcing transfer validity
			require(IBaseToken(token).send(msg.sender, to, amount), "Organization: failed to send");
			value = uint256(value).add(amount);
		}

		// solhint-disable-next-line reentrancy
		_transactions[txid] = Transaction({
			category: category,
			accounts: _getTransactionHash(msg.sender, to),
			value: value.toUint128(),
			adjustments: 0
		});
		emit Transfer(msg.sender, to, txid, value, category);
	}

	/// @inheritdoc IOrganization
	function adjust(
		bytes32 txid,
		address from,
		address to,
		address[] memory tokens,
		int256[] memory amounts
	)
		public
		override
		onlyAdmin
		onlyValidTransaction(txid, from, to)
		onlyValidTokens(tokens, _transactions[txid].category)
	{
		require(tokens.length == amounts.length, "Organization: tokens and amounts length mismatch");
		int256 totalAdjusted = 0;
		for (uint256 i = 0; i < tokens.length; i += 1) {
			int256 amount = amounts[i];
			if (amount >= 0) {
				require(totalAdjusted >= 0, "Organization: mixed adjustment signs");
				// We don't want to enforce transfer validity here
				require(IBaseToken(tokens[i]).adjust(from, to, uint256(amount)), "Organization: failed to adjust");
			} else {
				require(totalAdjusted <= 0, "Organization: mixed adjustment signs");
				// Inverse sender and recipient if amount is negative
				// We don't want to enforce transfer validity here
				require(IBaseToken(tokens[i]).adjust(to, from, uint256(-1 * amount)), "Organization: failed to adjust");
			}
			totalAdjusted = totalAdjusted.add(amount);
		}

		// solhint-disable-next-line reentrancy
		_transactions[txid].adjustments = _transactions[txid].adjustments.add(totalAdjusted);
		emit Adjusted(from, to, txid, totalAdjusted);
	}

	/// @inheritdoc IOrganization
	function swap(
		address account,
		bytes32 category,
		address tokenFrom,
		address tokenTo,
		uint256 amount
	) public override onlyAdmin onlyValidToken(tokenFrom, category) onlyValidToken(tokenTo, category) {
		IBaseToken(tokenFrom).burn(account, amount);
		IBaseToken(tokenTo).mint(account, amount);

		emit Swapped(account, tokenFrom, tokenTo, amount, category);
	}

	/// @inheritdoc IOrganization
	function mint(
		address token,
		address[] memory accounts,
		uint256[] memory values
	) public override onlyAdmin onlyKnownToken(token) {
		require(accounts.length == values.length, "Organization: accounts and values length mismatch");
		uint256 totalMinted = 0;
		for (uint256 i = 0; i < accounts.length; i += 1) {
			IBaseToken(token).mint(accounts[i], values[i]);
			totalMinted = totalMinted.add(values[i]);
		}
		emit Minted(token, totalMinted);
	}

	/// @inheritdoc IOrganization
	function burn(
		address[] memory tokens,
		address account,
		uint256[] memory values,
		bytes32 category
	) public override onlyAdmin onlyValidTokens(tokens, category) {
		require(tokens.length == values.length, "Organization: tokens and values length mismatch");
		uint256 totalBurned = 0;
		for (uint256 i = 0; i < tokens.length; i += 1) {
			IBaseToken(tokens[i]).burn(account, values[i]);
			totalBurned = totalBurned.add(values[i]);
		}
		emit Burned(account, totalBurned, category);
	}

	/*******************************************************/
	/*************** TRANSFERS AUTHORIZATION ***************/
	/*******************************************************/

	/// @inheritdoc IOrganization
	function isTransferAuthorized(bytes32 fromRole, bytes32 toRole) public view override returns (bool) {
		// If 0x0 -> 0x0 is authorized, treat all transfers as valid
		if (_authorizedTransfers[bytes32(0x0)][bytes32(0x0)]) {
			return true;
		}
		return _authorizedTransfers[fromRole][toRole];
	}

	/// @inheritdoc IOrganization
	function authorizeTransfer(bytes32 fromRole, bytes32 toRole) public override onlyAdmin {
		_authorizedTransfers[fromRole][toRole] = true;
		emit AuthorizedTransfer(fromRole, toRole);
	}

	/// @inheritdoc IOrganization
	function revokeTransfer(bytes32 fromRole, bytes32 toRole) public override onlyAdmin {
		_authorizedTransfers[fromRole][toRole] = false;
		emit RevokedTransfer(fromRole, toRole);
	}

	/// @inheritdoc IOrganization
	function pause() public override onlyAdmin {
		_pause();
	}

	/// @inheritdoc IOrganization
	function unpause() public override onlyAdmin {
		_unpause();
	}

	/************************************************/
	/*************** INTERNAL METHODS ***************/
	/************************************************/

	/**
	 * @dev Returns what will be used as `accountHash` in the Transaction struct
	 * It corresponds to a hash of `from|to`, and can be checked against given from and to accounts
	 */
	function _getTransactionHash(address from, address to) internal pure returns (bytes16) {
		return bytes16(keccak256(abi.encodePacked(from, to)));
	}

	/**
	 * @dev Ensures that the given token is registered in this contract
	 */
	function _ensureTokenValidity(address token) internal view {
		require(hasToken(token), "Organization: unknown token");
	}

	/**
	 * @dev Ensures that the given token is registered in this contract as well as can be used for the
	 * given category
	 */
	function _ensureTokenValidity(address token, bytes32 category) internal view {
		_ensureTokenValidity(token);
		require(IBaseToken(token).isValidCategory(category), "Organization: invalid category");
	}
}
