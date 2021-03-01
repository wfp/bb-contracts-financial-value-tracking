// SPDX-License-Identifier: BSD-2
pragma solidity ^0.7.0;


/**
 * The Organization interface
 * This contract should be mainly used as an operator for a set of tokens,
 * enabling mining, burning, transfers and cross-token swaps.
 * It is in same way a partial implementation of the ERC1155
 */
interface IOrganization {
    /**
     * @dev Emitted when `values` tokens of token type `id`s are transferred from `from` to `to`.
     */
    event Transfer(address indexed from, address indexed to, bytes32 indexed category, bytes32 txid, bytes32[] ids, uint256[] values);

    /**
     * @dev Emitted when `values` tokens of token type `id` are mined to `accounts`.
     */
    event Minted(bytes32 indexed id, address[] accounts, uint256[] values);

    /**
     * @dev Emitted when `values` tokens of token type `id` are burnt from `accounts`.
     */
    event Burned(bytes32 indexed id, address[] accounts, uint256[] values);

    /**
     * @dev Emitted when `adjustments` are performed on the given token `ids` for `txid`
     */
    event Adjusted(address indexed from, address indexed to, bytes32 indexed txid, bytes32[] ids, int256[] adjustments);

	/**
	 * @dev Emitted when a new `token` is registered with `id`.
	 */
	event TokenAdded(address indexed token, bytes32 indexed id);

	/**
	 * @dev Emitted when a `token` with `id` is removed.
	 */
	event TokenRemoved(address indexed token, bytes32 indexed id);

	/**
	 * @dev Emitted when a new transfer direction is authorized
	 */
	event AuthorizedTransfer(bytes32 indexed fromRole, bytes32 indexed toRole);

	/**
	 * @dev Emitted when a transfer direction is revoked
	 */
	event RevokedTransfer(bytes32 indexed fromRole, bytes32 indexed toRole);

    /**
     * @dev Returns the number of tokens registered. Can be used
     * together with {getTokenAt} to enumerate all tokens.
     */
	function getTokensCount() external view returns (uint256);

    /**
     * @dev Returns one of the token. `index` must be a
     * value between 0 and {getTokensCount}, non-inclusive.
     *
     * Tokens are not sorted in any particular way, and their ordering may
     * change at any point.
     *
     * WARNING: When using {getTokenAt} and {getTokensCount}, make sure
     * you perform all queries on the same block. See the following
     * https://forum.openzeppelin.com/t/iterating-over-elements-on-enumerableset-in-openzeppelin-contracts/2296[forum post]
     * for more information.
     */
	function getTokenAt(uint256 index) external view returns (bytes32 id, bytes32 category, address token);

	/**
	 * Returns the address and category of the given token ID
	 */
	function getToken(bytes32 id) external view returns (uint256 index, bytes32 category, address token);

    /**
     * @dev Batched version of {balanceOf}
     *
     * Requirements:
     * - `accounts` and `ids` must have the same length.
     */
    function balanceOf(address account, uint256[] calldata ids) external view returns (uint256[] memory);

	/**
	 * @dev Register a new token with the specified `id` of the given `category` (eg. `keccak256("food")`)
     *
     * Emits a {TokenAdded} event.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE` or be the system's `TokenFactory` (which checks the ORG_ADMIN_ROLE sender).
	 * - the `token` must be a `IToken` token, implementing this interface
	 */
	function registerToken(bytes32 id, address token) external;

	/**
	 * @dev Removes a token with the specified `id`.
     *
     * Emits a {TokenRemoved} event.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE`.
	 */
	function removeToken(bytes32 id) external;

	/**
     * @dev Batched version of transfer
     *
     * Emits a {Transfer} event.
     *
     * Requirements:
     * - `ids` and `amounts` must have the same length.
	 * - `txid` must be unique (haven't been used before)
	 * - all token `ids` *must* have the same `category`
     */
    function transfer(bytes32 txid, address to, bytes32[] calldata ids, uint256[] calldata amounts) external;

	/**
	 * @dev Adjust a previously sent transaction, given its `txid`, with the specified adjustments.
     *
     * Emits a {Adjusted} event.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE`.
     * - `ids` and `adjustments` must have the same length.
	 * - `txid` must already be set
	 * - `from` or `to` accounts must have enough balance in each token to perform the adjustment
	 */
	function adjust(bytes32 txid, address from, address to, bytes32[] calldata ids, int256[] calldata adjustments) external;

	/**
	 * @dev Batched version of mint. Mint new tokens
	 * for the specified accounts to the specified id
     *
     * Emits a {Minted} event.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE`.
	 */
    function mint(bytes32 id, address[] memory to, uint256[] memory values) external;

	/**
	 * @dev Batched version of burn. Burns tokens
	 * for the specified accounts from the specified id
     *
     * Emits a {Burned} event.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE`.
	 */
    function burn(bytes32 id, address[] memory accounts, uint256[] memory values) external;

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
	 * with role `toRole`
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
