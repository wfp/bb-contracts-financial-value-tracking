// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

/**
 * The Organization interface
 * This contract should be mainly used as an operator for a set of tokens,
 * enabling mining, burning, transfers and cross-token swaps.
 * It is in same way a partial implementation of the ERC1155
 */
interface IOrganization {
	enum TransactionStatus {
		Unknown,
		Pending,
		Reversed,
		Finalized
	}

    /**
     * @dev Emitted when `values` tokens of token type `id`s are transferred from `from` to `to`.
     */
    event Transfer(address indexed from, address indexed to, bytes32 indexed txid, bytes32 category);

    /**
     * @dev Emitted when the `txid` is reversed: funds are unlock for `to` and sent back to `from`
     */
    event Reversed(address indexed from, address indexed to, bytes32 indexed txid);

    /**
     * @dev Emitted when the `txid` is replayed: funds are sent from `from` to `to` and locked
     */
    event Replayed(address indexed from, address indexed to, bytes32 indexed txid);

    /**
     * @dev Emitted when adjustments are performed on the given `txid` for the given `adjustment` amount
     */
    event Adjusted(address indexed from, address indexed to, bytes32 indexed txid, int256 adjustment);

    /**
     * @dev Emitted when the `txid` is marked as finalized, and tokens are unlockedf for the `to` account
     */
	event Finalized(address indexed from, address indexed to, bytes32 indexed txid);

    /**
     * @dev Emitted `amount` tokens are swapped from `tokenFrom` to `tokenTo` for `account`
     */
	event Swapped(address indexed account, address indexed tokenFrom, address indexed tokenTo, uint256 amount);

	/**
	 * @dev Emitted when a new `token` is registered.
	 */
	event TokenAdded(address indexed token);

	/**
	 * @dev Emitted when a new transfer direction is authorized
	 */
	event AuthorizedTransfer(bytes32 indexed fromRole, bytes32 indexed toRole);

	/**
	 * @dev Emitted when a transfer direction is revoked
	 */
	event RevokedTransfer(bytes32 indexed fromRole, bytes32 indexed toRole);

    /**
     * @dev Returns whether the specified `account` is an admin of this Organization
     */
	function isAdmin(address account) external view returns (bool);

    /**
     * @dev Returns the role of the specified `account`. This should be read from the System Reigstrar
     */
	function role(address account) external view returns (bytes32);

    /**
     * @dev Returns whether `fromRole` is authorized to make transfers `toRole`
     */
	function isTransferAuthorized(bytes32 fromRole, bytes32 toRole) external view returns (bool);

    /**
     * @dev Returns the number of tokens registered. Can be used
     * together with {getTokenAt} to enumerate all tokens.
     */
	function getTokensCount() external view returns (uint256);

    /**
     * @dev Returns one of the token address and ID. `index` must be a
     * value between 0 and {getTokensCount}, non-inclusive.
     *
     * Tokens are not sorted in any particular way.
     *
     * WARNING: When using {getTokenAt} and {getTokensCount}, make sure
     * you perform all queries on the same block. See the following
     * https://forum.openzeppelin.com/t/iterating-over-elements-on-enumerableset-in-openzeppelin-contracts/2296[forum post]
     * for more information.
     */
	function getTokenAt(uint256 index) external view returns (address token, bytes32 tokenId);

	/**
	 * @dev Returns the registered token address corresponding to the given ID.
	 * Will return address(0x0) if not registered.
	 */
	function getTokenById(bytes32 tokenId) external view returns (address token);

	/**
	 * @dev Returns the registered token ID corresponding to the given address.
	 * Will return bytes32(0x0) if not registered.
	 */
	function getTokenByAddress(address token) external view returns (bytes32 tokenId);

	/**
	 * @dev Returns whether the specified `token` has already been registered
	 */
	function hasToken(address token) external view returns (bool);

	/**
	 * @dev Returns whether the specified `tokenId` has already been registered
	 */
	function hasTokenId(bytes32 tokenId) external view returns (bool);

	/**
	 * @dev Register a new token at the given address, with the specified ID.
	 * Both the address and the token ID must be unique, and thus not already registered in the contract.
     *
     * Emits a {TokenAdded} event.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE` or be the system's `TokenFactory` (which checks the ORG_ADMIN_ROLE sender).
	 * - the `token` must be a `IToken` token, implementing this interface
	 */
	function registerToken(address token, bytes32 tokenId) external;

    /**
     * @dev Batched version of {balanceOf}
     *
     * Requirements:
     * - `accounts` and `ids` must have the same length.
     */
    function balanceOf(address account, address[] calldata tokens) external view returns (uint256[] memory);

	/**
	 * @dev Returns the current transaction data, including the status, the adjustments, tokens (immutable) and amounts (immutable)
	 */
	function getTransaction(bytes32 txid)
		external view
		returns(TransactionStatus status, int256 adjustments, bytes32 accountsHash, address[] memory tokens, uint256[] memory amounts);

	/**
     * @dev Transfer tokens (if they are valid) from the `msg.sender` account to the `to` recipient account.
     *
     * Emits a {Transfer} event.
     *
     * Requirements:
     * - `ids` and `amounts` must have the same length.
	 * - `txid` must be unique (haven't been used before)
	 * - all token `ids` *must* have the same `category`
     */
    function transfer(bytes32 txid, bytes32 category, address to, address[] calldata tokens, uint256[] calldata amounts) external;

	/**
     * @dev Reverse a pending transaction, sending tokens back to the initial sender, by first unlocking tokens
	 * at the initial recipient account
     *
     * Emits a {Reversed} event.
     *
     * Requirements:
	 * - `txid` must correspond to a pending transaction, from `from` to `to`
     */
	function reverse(bytes32 txid, address from, address to) external;

	/**
     * @dev Replay a reversed transaction, sending tokens back to the initial recipient, locking tokens
	 * at the initial recipient account after the transfer. This can be used if a `reverse` was done by mistake.
     *
     * Emits a {Replayed} event.
     *
     * Requirements:
	 * - `txid` must correspond to a reversed transaction, from `from` to `to`
     */
	function replay(bytes32 txid, address from, address to) external;

	/**
	 * @dev Adjust a finalized transaction by sending `amount` tokens between the `from` and `to` account
	 * depending on the sign of `amount` (negative means token are sent back to the initial sender).
	 * Tokens must be `free` in the account of the spender.
     *
     * Emits a {Adjusted} event.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE`.
	 * - `txid` must already be set and transaction must be finalized
	 * - `from` or `to` account must have enough balance in each token to perform the adjustment
	 */
	function adjust(bytes32 txid, address from, address to, address token, int256 amount) external;

	/**
     * @dev Finalize a pending transaction, by unlocking tokens at the recipient account.
     *
     * Emits a {Finalized} event.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE`.
	 * - `txid` must correspond to a pending transaction, from `from` to `to`
     */
	function finalize(bytes32 txid, address from, address to) external;

	/**
     * @dev Swap the specified `amount` of tokens for the `account` from `tokenFrom`
	 * to `tokenTo`, by burning `tokenFrom` tokens and minting `tokenTo` ones.
     *
     * Emits a {Swapped} event.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE`.
     */
	function swap(address account, address tokenFrom, address tokenTo, uint256 amount) external;

	/**
	 * @dev Batched version of mint. Mint new tokens
	 * for the specified accounts to the specified token
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE`.
	 */
    function mint(address token, address[] memory accounts, uint256[] memory values) external;

	/**
	 * @dev Batched version of burn. Burns tokens
	 * for the specified accounts from the specified token
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE`.
	 */
    function burn(address token, address[] memory accounts, uint256[] memory values) external;

    /**
     * @dev Pauses all token transfers.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE`.
     */
    function pause() external;

    /**
     * @dev Unpauses all token transfers.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE`.
     */
    function unpause() external;

    /**
     * @dev Enables transfers from accounts with role `fromRole` to accounts
	 * with role `toRole`. If `fromRole` and `toRole` are *both* `0x0`, all
	 * transfers will be authorized
     *
     * Emits a {AuthorizedTransfer} event.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE`.
     */
    function authorizeTransfer(bytes32 fromRole, bytes32 toRole) external;

    /**
     * @dev Disables transfers from accounts with role `fromRole` to accounts
	 * with role `toRole`
     *
     * Emits a {RevokedTransfer} event.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE`.
     */
    function revokeTransfer(bytes32 fromRole, bytes32 toRole) external;
}
