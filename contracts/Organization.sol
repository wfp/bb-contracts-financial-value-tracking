// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/math/SafeMath.sol";
import "@openzeppelin/contracts/math/SignedSafeMath.sol";
import "@openzeppelin/contracts/utils/EnumerableSet.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

import "./interfaces/IBaseToken.sol";
import "./interfaces/IOrganization.sol";


contract Organization is IOrganization, Pausable, AccessControl {
	using SafeMath for uint256;
	using SignedSafeMath for int256;

	// @todo This could be more efficient, needing only 2 storage slots for a single-token
	// transfer:
	// 		- 1st slot : (status | accounts[0:16] | tokens_count)
	// 		- 2nd slot : (amount as uint96 | token_address)[100] (set length to 100 so it doesn't need to write the length)
	struct Transaction {
		// Stores the transaction status
		TransactionStatus status;
		// Hash of `from | to` that *must* be checked when operating on this transaction
		bytes32 accounts;
		// List of valid tokens at the time of the transction
		address[] tokens;
		// List of amounts taken from each valid tokens (could be 0)
		uint256[] amounts;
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
		require(_transactions[txid].accounts != bytes32(0x0), "Organization: unknown transaction");
		require(_transactions[txid].accounts == _getTransactionHash(from, to), "Organization: invalid transaction accounts");
		_;
	}

	modifier onlyWithStatus(bytes32 txid, TransactionStatus expectedStatus, string memory errorMsg) {
		require(_transactions[txid].status == expectedStatus, errorMsg);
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

	function getTransaction(bytes32 txid)
		public view override
		returns(TransactionStatus status, int256 adjustments, bytes32 accountsHash, address[] memory tokens, uint256[] memory amounts)
	{
		Transaction memory tr = _transactions[txid];
		return (tr.status, tr.adjustments, tr.accounts, tr.tokens, tr.amounts);
	}

    function transfer(bytes32 txid, bytes32 category, address to, address[] memory tokens, uint256[] memory amounts)
		public override
		onlyValidTokens(tokens)
		onlyWithStatus(txid, TransactionStatus.Unknown, "Organization: transaction already known")
	{
		require(tokens.length == amounts.length, "Organization: tokens and amount length mismatch");

		for (uint256 i = 0; i < tokens.length; i += 1) {
			address token = tokens[i];
			uint256 amount = amounts[i];
			// Send tokens and lock them at the recipient account
			IBaseToken(token).send(msg.sender, to, amount);
			IBaseToken(token).lock(to, amount);
		}

		_transactions[txid] = Transaction({
			status: TransactionStatus.Pending,
			tokens: tokens,
			amounts: amounts,
			accounts: _getTransactionHash(msg.sender, to),
			adjustments: 0
		});
    	emit Transfer(msg.sender, to, txid, category);
	}

	function reverse(bytes32 txid, address from, address to)
		public override
		onlyAdmin
		onlyValidTransaction(txid, from, to)
		onlyWithStatus(txid, TransactionStatus.Pending, "Organization: transaction not pending")
	{
		Transaction storage tr = _transactions[txid];
		for (uint256 i = 0; i < tr.tokens.length; i += 1) {
			uint256 amount = tr.amounts[i];
			address token = tr.tokens[i];
			// Unlock tokens at the recipient account and send them back to the initial sender
			IBaseToken(token).unlock(to, amount);
			IBaseToken(token).send(to, from, amount);
		}
		// Set the transaction status
		tr.status = TransactionStatus.Reversed;
		emit Reversed(from, to, txid);
	}

	function replay(bytes32 txid, address from, address to)
		public override
		onlyAdmin
		onlyValidTransaction(txid, from, to)
		onlyWithStatus(txid, TransactionStatus.Reversed, "Organization: transaction not reversed")
	{
		Transaction storage tr = _transactions[txid];
		for (uint256 i = 0; i < tr.tokens.length; i += 1) {
			uint256 amount = tr.amounts[i];
			address token = tr.tokens[i];
			// Send tokens again from the sender to the recipient, and lock the amount (same as with `transfer`)
			IBaseToken(token).send(from, to, amount);
			IBaseToken(token).lock(to, amount);
		}
		// Set the transaction status
		tr.status = TransactionStatus.Pending;
		emit Replayed(from, to, txid);
	}

	function finalize(bytes32 txid, address from, address to)
		public override
		onlyAdmin
		onlyValidTransaction(txid, from, to)
		onlyWithStatus(txid, TransactionStatus.Pending, "Organization: transaction not pending")
	{
		Transaction storage tr = _transactions[txid];
		for (uint256 i = 0; i < tr.tokens.length; i += 1) {
			uint256 amount = tr.amounts[i];
			address token = tr.tokens[i];
			// Unlock tokens for the recipient
			IBaseToken(token).unlock(to, amount);
		}
		// Set the transaction status
		tr.status = TransactionStatus.Finalized;
    	emit Finalized(from, to, txid);
	}

	function adjust(bytes32 txid, address from, address to, address token, int256 amount)
		public override
		onlyAdmin
		onlyValidToken(token)
		onlyValidTransaction(txid, from, to)
		onlyWithStatus(txid, TransactionStatus.Finalized, "Organization: transaction not finalized")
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
		_authorizedTransfers[fromRole][toRole] = true;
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

	function _getTransactionHash(address from, address to) internal pure returns (bytes32) {
		return keccak256(abi.encodePacked(from, to));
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
