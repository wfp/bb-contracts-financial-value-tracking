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


contract Organization is IOrganization, Pausable, AccessControl {
	using SafeMath for uint256;
	using SafeMath for uint128;
	using SignedSafeMath for int256;
	using SafeCast for uint256;

	struct Transaction {
		// Hash of `from | to` that *must* be checked when operating on this transaction
		bytes16 accounts;
		// Sum of all the amounts transfered, which is the overall transaction value
		uint128 value;
		// Sum of all adjustments after finalization
		int256 adjustments;
	}

	mapping(bytes32 => mapping(bytes32 => bool)) _authorizedTransfers;
	mapping(bytes32 => Transaction) private _transactions;

	// Mapping from token ID (bytes32) to the token contract address
	mapping(bytes32 => address) private _tokensAddress;
	// Mapping from token contract address to token ID (bytes32)
	mapping(address => bytes32) private _tokensId;
	// List of registered token addresses
	address[] private _tokens;

	// Accounts w/ `ORG_SUPER_ADMIN_ROLE` can add/remove `ORG_ADMIN` accounts
    bytes32 public constant ORG_SUPER_ADMIN_ROLE = keccak256("ORG_SUPER_ADMIN_ROLE");
	// Only accounts w/ `ORG_ADMIN_ROLE` can execute `onlyAdmin` actions
    bytes32 public constant ORG_ADMIN_ROLE = keccak256("ORG_ADMIN_ROLE");

	/*****************************************/
	/*************** MODIFIERS ***************/
	/*****************************************/

	modifier onlyAdmin {
		require(isAdmin(msg.sender), "Organization: not an admin");
		_;
	}

	modifier onlyValidToken(address token) {
		require(hasToken(token), "Organization: unknown token");
		_;
	}

	modifier onlyValidTokens(address[] memory tokens) {
		for (uint256 i = 0; i < tokens.length; i += 1) {
			require(hasToken(tokens[i]), "Organization: unknown token");
		}
		_;
	}

	modifier onlyValidTransaction(bytes32 txid, address from, address to) {
		require(_transactions[txid].accounts != bytes16(0x0), "Organization: unknown transaction");
		require(_transactions[txid].accounts == _getTransactionHash(from, to), "Organization: invalid transaction accounts");
		_;
	}

	constructor() {
		// Accounts w/ `ORG_SUPER_ADMIN_ROLE` can grant/revoke other `ORG_SUPER_ADMIN` accounts
		_setRoleAdmin(ORG_SUPER_ADMIN_ROLE, ORG_SUPER_ADMIN_ROLE);
		// Accounts w/ `ORG_SUPER_ADMIN_ROLE` can grant/revoke `ORG_ADMIN` accounts
		_setRoleAdmin(ORG_ADMIN_ROLE, ORG_SUPER_ADMIN_ROLE);
		// By default, the contract creator is an `ORG_SUPER_ADMIN`
        _setupRole(ORG_SUPER_ADMIN_ROLE, msg.sender);

	}

	function isAdmin(address account) public view override returns (bool) {
		return hasRole(ORG_ADMIN_ROLE, account);
	}

	function role(address account) public view override returns (bytes32) {
		return bytes32(0x0);
	}

	/***********************************************/
	/*************** TOKENS REGISTRY ***************/
	/***********************************************/

	function getTokensCount() public view override returns (uint256) {
		return _tokens.length;
	}

	function getTokenAt(uint256 index) public view override returns (address token, bytes32 id) {
		require(index < _tokens.length, "Organization: index out of bounds");
		token = _tokens[index];
		return (token, _tokensId[token]);
	}

	function getTokenById(bytes32 tokenId) public view override returns (address token) {
		return _tokensAddress[tokenId];
	}

	function getTokenByAddress(address token) public view override returns (bytes32 tokenId) {
		return _tokensId[token];
	}

	function hasToken(address token) public view override returns (bool) {
		return _tokensId[token] != bytes32(0x0);
	}

	function hasTokenId(bytes32 tokenId) public view override returns (bool) {
		return _tokensAddress[tokenId] != address(0x0);
	}

	function registerToken(address token, bytes32 tokenId) public override onlyAdmin {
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

    function balanceOf(address account, address[] calldata tokens) public view override returns (uint256[] memory) {
		uint256[] memory balances = new uint256[](tokens.length);
		for (uint256 i = 0; i < tokens.length; i += 1) {
			require(hasToken(tokens[i]), "Organization: token not registered");
			balances[i] = IBaseToken(tokens[i]).balanceOf(account);
		}
		return balances;
	}

	function getTransaction(bytes32 txid) public view override returns(uint256 value, int256 adjustments) {
		Transaction memory tr = _transactions[txid];
		return (tr.value, tr.adjustments);
	}

    function transfer(bytes32 txid, bytes32 category, address to, address[] memory tokens, uint256[] memory amounts)
		public override
		onlyValidTokens(tokens)
	{
		require(_transactions[txid].accounts == bytes16(0x0), "Organization: transaction already known");
		require(tokens.length == amounts.length, "Organization: tokens and amount length mismatch");

		uint256 value = 0;
		for (uint256 i = 0; i < tokens.length; i += 1) {
			address token = tokens[i];
			uint256 amount = amounts[i];
			// Send tokens and lock them at the recipient account
			IBaseToken(token).send(msg.sender, to, amount);
			value = uint256(value).add(amount);
		}

		_transactions[txid] = Transaction({
			accounts: _getTransactionHash(msg.sender, to),
			value: value.toUint128(),
			adjustments: 0
		});
    	emit Transfer(msg.sender, to, txid, category);
	}

	function adjust(bytes32 txid, address from, address to, address token, int256 amount)
		public override
		onlyAdmin
		onlyValidToken(token)
		onlyValidTransaction(txid, from, to)
	{
		if (amount >= 0) {
			IBaseToken(token).send(from, to, uint256(amount));
		} else {
			// Inverse sender and recipient if amount is negative
			IBaseToken(token).send(to, from, uint256(-1 * amount));
		}
		_transactions[txid].adjustments = _transactions[txid].adjustments.add(amount);
		emit Adjusted(from, to, txid, amount);
	}

	function swap(address account, address tokenFrom, address tokenTo, uint256 amount)
		public override
		onlyAdmin
		onlyValidToken(tokenFrom)
		onlyValidToken(tokenTo)
	{
		IBaseToken(tokenFrom).burn(account, amount);
		IBaseToken(tokenTo).mint(account, amount);

		emit Swapped(account, tokenFrom, tokenTo, amount);
	}

    function mint(address token, address[] memory accounts, uint256[] memory values)
		public override
		onlyAdmin
		onlyValidToken(token)
	{
		require(accounts.length == values.length, "Organization: accounts and values length mismatch");
		for (uint i = 0; i < accounts.length; i += 1) {
			IBaseToken(token).mint(accounts[i], values[i]);
		}
	}

    function burn(address token, address[] memory accounts, uint256[] memory values)
		public override
		onlyAdmin
		onlyValidToken(token)
	{
		require(accounts.length == values.length, "Organization: accounts and values length mismatch");
		for (uint i = 0; i < accounts.length; i += 1) {
			IBaseToken(token).burn(accounts[i], values[i]);
		}
	}

	/*******************************************************/
	/*************** TRANSFERS AUTHORIZATION ***************/
	/*******************************************************/

	function isTransferAuthorized(bytes32 fromRole, bytes32 toRole) public view override returns (bool) {
		// If 0x0 -> 0x0 is authorized, treat all transfers as valid
		if (_authorizedTransfers[bytes32(0x0)][bytes32(0x0)]) {
			return true;
		}
		return _authorizedTransfers[fromRole][toRole];
	}

    function authorizeTransfer(bytes32 fromRole, bytes32 toRole) public override onlyAdmin {
		_authorizedTransfers[fromRole][toRole] = true;
		emit AuthorizedTransfer(fromRole, toRole);
	}

    function revokeTransfer(bytes32 fromRole, bytes32 toRole) public override onlyAdmin {
		_authorizedTransfers[fromRole][toRole] = false;
		emit RevokedTransfer(fromRole, toRole);
	}

    function pause() public override onlyAdmin {
		_pause();
	}

    function unpause() public override onlyAdmin {
		_unpause();
	}

	/************************************************/
	/*************** INTERNAL METHODS ***************/
	/************************************************/

	function _getTransactionHash(address from, address to) internal pure returns (bytes16) {
		return bytes16(keccak256(abi.encodePacked(from, to)));
	}

	/**
	 * @dev Sets an array in storage to be of specific length. It uses inline assembly,
	 * so it should be used carefully, and might break in future updates of the Solidity compiler
	 * if the array layout changes.
	 * This however reduces gas usage when adding multiple elements to a storage array
	 */
    function _setLength(uint256[] storage st, uint256 len) internal {
        assembly {
            sstore(st.slot, len)
        }
    }
    function _setLength(address[] storage st, uint256 len) internal {
        assembly {
            sstore(st.slot, len)
        }
    }
}
