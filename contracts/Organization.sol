// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;
pragma abicoder v2;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/math/SafeMath.sol";
import "@openzeppelin/contracts/math/SignedSafeMath.sol";
import "@openzeppelin/contracts/utils/EnumerableSet.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/SafeCast.sol";
import "./tokens/BaseToken.sol";
import "./interfaces/IUniqueToken.sol";
import "./interfaces/IOrganization.sol";
import "./interfaces/ISystemRegistrar.sol";

contract Organization is IOrganization, Pausable, AccessControl {
	using SafeMath for uint256;
	using SafeMath for uint128;
	using SignedSafeMath for int256;
	using SafeCast for uint256;

	// Global transaction index counter
	uint256 public _nextTxid = 0;

	mapping(bytes32 => mapping(bytes32 => bool)) private _authorizedTransfers;
	mapping(uint256 => bytes32) private _transactions;
	mapping(address => bytes32) private _userRole;
	// Mapping from token ID (bytes32) to the token contract address
	mapping(bytes32 => address) private _tokensAddress;
	// Mapping from token contract address to token ID (bytes32)
	mapping(address => bytes32) private _tokensId;
	// List of registered token addresses
	address[] private _tokens;

	// The system registrar
	ISystemRegistrar public immutable registrar;

	// Accounts w/ `ORG_ADMIN_MANAGER_ROLE` can add/remove `ORG_ADMIN` accounts
	bytes32 public constant ORG_ADMIN_MANAGER_ROLE = keccak256("ORG_ADMIN_MANAGER_ROLE");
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
	modifier onlyValidToken(address token) {
		_ensureTokenValidity(token);
		_;
	}

	/**
	 * @dev Ensures that the specified `tokens` have been registered
	 */
	modifier onlyValidTokens(address[] memory tokens) {
		uint256 tokensLen = tokens.length;
		for (uint256 i = 0; i < tokensLen; i += 1) {
			_ensureTokenValidity(tokens[i]);
		}
		_;
	}

	/**
	 * @dev Ensures that the given `txid` has been registered, and corresponds to the specified `from` and `to` accounts
	 */
	modifier onlyValidTransaction(
		uint256 txid,
		address from,
		address to
	) {
		require(knownTransaction(txid), "Organization: unknown transaction");
		require(
			_transactions[txid] == _getTransactionAccountHash(from, to),
			"Organization: invalid transaction accounts"
		);
		_;
	}

	constructor(address _registrar, address _sender) {
		// Accounts w/ `ORG_ADMIN_MANAGER_ROLE` can grant/revoke other `ORG_ADMIN_MANAGER` accounts
		_setRoleAdmin(ORG_ADMIN_MANAGER_ROLE, ORG_ADMIN_MANAGER_ROLE);
		// Accounts w/ `ORG_ADMIN_MANAGER_ROLE` can grant/revoke `ORG_ADMIN` accounts
		_setRoleAdmin(ORG_ADMIN_ROLE, ORG_ADMIN_MANAGER_ROLE);
		// By default, the contract creator is an `ORG_ADMIN_MANAGER`
		_setupRole(ORG_ADMIN_MANAGER_ROLE, _sender);

		registrar = ISystemRegistrar(_registrar);
	}

	/// @inheritdoc IOrganization
	function isAdmin(address account) public view override returns (bool) {
		return hasRole(ORG_ADMIN_ROLE, account);
	}

	/// @inheritdoc IOrganization
	function isAdminManager(address account) public view override returns (bool) {
		return hasRole(ORG_ADMIN_MANAGER_ROLE, account);
	}

	/// @inheritdoc IOrganization
	function userRole(address account) public view override returns (bytes32) {
		return _userRole[account];
	}

	/// @inheritdoc IOrganization
	function adjustUserRole(address account, bytes32 role) public override onlyAdmin {
		_userRole[account] = role;
		emit RoleAdjusted(account, address(this), role);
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
	function getTokensAt(uint256 from, uint256 to) public view override returns (address[] memory) {
		require(to <= _tokens.length, "Organization: index out of bounds");
		to = to == 0 ? getTokensCount().sub(1) : to;
		uint256 arrayLength = to.sub(from).add(1);
		address[] memory addressArray = new address[](arrayLength);
		for (uint256 i = 0; i < arrayLength; i += 1) {
			addressArray[i] = _tokens[from];
			from += 1;
		}
		return addressArray;
	}

	/// @inheritdoc IOrganization
	function getValidities(uint256 from, uint256 to)
		public
		view
		override
		returns (
			uint256[] memory valid_from,
			uint256[] memory valid_until,
			string[] memory metadata,
			address[] memory tokenAddresses
		)
	{
		require(to <= _tokens.length, "Organization: index out of bounds");

		to = to == 0 ? getTokensCount().sub(1) : to;
		uint256 arrayLength = to.sub(from).add(1);
		uint256[] memory validFromArray = new uint256[](arrayLength);
		uint256[] memory validToArray = new uint256[](arrayLength);
		string[] memory metadataArray = new string[](arrayLength);
		address[] memory tokenAddressesArray = new address[](arrayLength);

		for (uint256 i = 0; i < arrayLength; i += 1) {
			(uint256 _validFrom, uint256 _validTo) = BaseToken(_tokens[from]).validity();
			validFromArray[i] = _validFrom;
			validToArray[i] = _validTo;
			metadataArray[i] = BaseToken(_tokens[from]).metadata();
			tokenAddressesArray[i] = _tokens[from];
			from += 1;
		}
		return (validFromArray, validToArray, metadataArray, tokenAddressesArray);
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
		whenNotPaused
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
	function balanceOf(address account, address[] memory tokens)
		public
		view
		override
		onlyValidTokens(tokens)
		returns (uint256[] memory)
	{
		uint256[] memory balances = new uint256[](tokens.length);
		uint256 tokensLen = tokens.length;
		for (uint256 i = 0; i < tokensLen; i += 1) {
			balances[i] = BaseToken(tokens[i]).balanceOf(account);
		}
		return balances;
	}

	/// @inheritdoc IOrganization
	function knownTransaction(uint256 txid) public view override returns (bool) {
		return _transactions[txid] != bytes32(0x0);
	}

	/// @inheritdoc IOrganization
	function transfer(
		address to,
		address[] memory tokens,
		uint256[] memory amounts
	) public override whenNotPaused onlyValidTokens(tokens) {
		require(tokens.length == amounts.length, "Organization: tokens and amount length mismatch");

		uint256 value = 0;
		uint256 tokensLen = tokens.length;
		for (uint256 i = 0; i < tokensLen; i += 1) {
			address token = tokens[i];
			uint256 amount = amounts[i];
			// Send tokens and lock them at the recipient account ; enforcing transfer validity
			require(
				BaseToken(token).forceTransfer(msg.sender, to, amount, true, false),
				"Organization: failed to send"
			);
			value = uint256(value).add(amount);
		}

		// solhint-disable-next-line reentrancy
		_transactions[_nextTxid] = _getTransactionAccountHash(msg.sender, to);
		emit Transfer(msg.sender, to, _nextTxid, value);
		_nextTxid = _nextTxid.add(1);
	}

	/// @inheritdoc IOrganization
	function adjust(
		uint256 txid,
		address from,
		address to,
		address[] memory tokens,
		int256[] memory amounts
	) public override whenNotPaused onlyAdmin onlyValidTransaction(txid, from, to) onlyValidTokens(tokens) {
		require(tokens.length == amounts.length, "Organization: tokens and amounts length mismatch");
		int256 totalAdjusted = 0;
		uint256 tokensLen = tokens.length;
		for (uint256 i = 0; i < tokensLen; i += 1) {
			int256 amount = amounts[i];
			if (amount >= 0) {
				require(totalAdjusted >= 0, "Organization: mixed adjustment signs");
				// We don't want to enforce transfer validity here
				require(
					BaseToken(tokens[i]).forceTransfer(from, to, uint256(amount), true, true),
					"Organization: failed to adjust"
				);
			} else {
				require(totalAdjusted <= 0, "Organization: mixed adjustment signs");
				// Inverse sender and recipient if amount is negative
				// We don't want to enforce transfer validity here
				require(
					BaseToken(tokens[i]).forceTransfer(to, from, uint256(-1 * amount), true, true),
					"Organization: failed to adjust"
				);
			}
			totalAdjusted = totalAdjusted.add(amount);
		}
		emit Adjusted(from, to, txid, totalAdjusted);
	}

	/// @inheritdoc IOrganization
	function swap(
		address account,
		address tokenFrom,
		address tokenTo,
		uint256 amountFrom,
		uint256 amountTo
	) public override whenNotPaused onlyAdmin onlyValidToken(tokenFrom) onlyValidToken(tokenTo) {
		BaseToken(tokenFrom).burn(account, amountFrom);
		BaseToken(tokenTo).mint(account, amountTo);
		emit Swapped(account, tokenFrom, tokenTo, amountFrom, amountTo);
	}

	/// @inheritdoc IOrganization
	function mint(
		address[] memory tokens,
		address[] memory accounts,
		uint256[] memory values
	) public override whenNotPaused onlyAdmin onlyValidTokens(tokens) {
		require(accounts.length == values.length, "Organization: accounts and values length mismatch");
		require(accounts.length == tokens.length, "Organization: accounts and tokens length mismatch");

		uint256 accountsLen = tokens.length;
		for (uint256 i = 0; i < accountsLen; i += 1) {
			IBaseToken(tokens[i]).mint(accounts[i], values[i]);
		}
		emit Minted();
	}

	/// @inheritdoc IOrganization
	function burn(
		address[] memory tokens,
		address[] memory accounts,
		uint256[] memory values
	) public override whenNotPaused onlyAdmin onlyValidTokens(tokens) {
		require(tokens.length == values.length, "Organization: tokens and values length mismatch");
		require(tokens.length == accounts.length, "Organization: tokens and accounts length mismatch");
		uint256 tokensLen = tokens.length;
		for (uint256 i = 0; i < tokensLen; i += 1) {
			IBaseToken(tokens[i]).burn(accounts[i], values[i]);
		}
		emit Burned();
	}

	/// @inheritdoc IOrganization
	function mintUniques(
		address[] memory tokens,
		address[] memory accounts,
		uint256[] memory tokenIds
	) public override whenNotPaused onlyAdmin onlyValidTokens(tokens) {
		require(accounts.length == tokenIds.length, "Organization: accounts and values length mismatch");
		require(accounts.length == tokens.length, "Organization: accounts and tokens length mismatch");
		uint256 tokensLen = tokens.length;
		for (uint256 i = 0; i < tokensLen; i += 1) {
			IUniqueToken(tokens[i]).mint(accounts[i], tokenIds[i]);
		}
		emit MintedUniques();
	}

	/// @inheritdoc IOrganization
	function burnUniques(address[] memory tokens, uint256[] memory tokenIds)
		public
		override
		whenNotPaused
		onlyAdmin
		onlyValidTokens(tokens)
	{
		require(tokens.length == tokenIds.length, "Organization: tokens and values length mismatch");
		uint256 tokensLen = tokens.length;
		uint256 totalBurned = 0;
		while (totalBurned < tokensLen) {
			IUniqueToken(tokens[totalBurned]).burn(tokenIds[totalBurned]);
			totalBurned += 1;
		}
		emit BurnedUniques(totalBurned);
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

	/// @inheritdoc Pausable
	function paused() public view override(IOrganization, Pausable) returns (bool) {
		return super.paused();
	}

	/************************************************/
	/*************** INTERNAL METHODS ***************/
	/************************************************/

	/**
	 * @dev Returns what will be used as `accountHash` in the Transaction struct
	 * It corresponds to a hash of `from|to`, and can be checked against given from and to accounts
	 */
	function _getTransactionAccountHash(address from, address to) internal pure returns (bytes32) {
		return keccak256(abi.encodePacked(from, to));
	}

	/**
	 * @dev Ensures that the given token is registered in this contract
	 */
	function _ensureTokenValidity(address token) internal view {
		require(hasToken(token), "Organization: unknown token");
	}
}
