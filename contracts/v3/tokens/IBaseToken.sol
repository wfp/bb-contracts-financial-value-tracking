// SPDX-License-Identifier: MIT

pragma solidity >=0.6.0 <0.8.0;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";


interface IBaseToken is IERC20 {
    /**
     * @dev Emitted when `value` tokens are moved from one account (`sender`) to
     * another (`recipient`) with the specified txid.
     *
     * Note that `value` may be zero.
     */
    event Sent(address indexed sender, address indexed recipient, bytes32 indexed txid, uint256 value);

    /**
     * @dev Emitted when an `adjustment` is performed on `txid`
     */
    event Adjusted(address indexed sender, address indexed recipient, bytes32 indexed txid, int256 adjustment);

	/**
	 * @dev Emitted when a transaction is finazlied, unlocking tokens for the `recipient`
	 */
	event Finalized(bytes32 indexed txid, address indexed sender, address indexed recipient, uint256 value);

	/**
	 * @dev Emitted when new tokens are minted to the `to` account
	 */
    event Minted(address indexed to, uint256 amount);

	/**
	 * @dev Emitted when tokens are burnt from the `from` account
	 */
    event Burned(address indexed from, uint256 amount);

	/**
	 * @dev Returns the address of the registered Organization (this should be immutable)
	 */
	function organization() external view returns (address);

	/**
	 * @dev @dev Returns total tokens held by an address (locked + transferable)
	 * @param account The address to query the total balance of
	 */
	function totalBalanceOf(address account) external returns (uint256 amount);

	/**
	 * @dev Returns tokens locked for a specified address
	 *
	 * @param account The address whose tokens are locked
	 */
	function tokensLocked(address account) external returns (uint256 amount);

	/**
	 * @dev Returns the current status of the given `txid`:
	 *   - `exists` is set to true if the transaction exists
	 *   - `finalized` is set to true if the transaction has been finalized
	 *   - `amount` is the transaction amount
	 */
	function statusOf(bytes32 txid) external view returns (bool exists, bool finalized, uint256 amount);

    /**
     * @dev Moves `amount` tokens from `sender` to `recipient` using the
     * allowance mechanism with the given txid. `amount` is then deducted
     * from the caller's allowance.
     * Returns a boolean value indicating whether the operation succeeded.
     *
     * Emits a {Transfer} and {Sent} event.

     * Requirements:
     * - the `txid` must be unique, and not yet seen
	 * - the caller must be the `organization()` account
	 * stores txid to => Struct tx sender, recipient amount
     */
    function send(bytes32 txid, address sender, address recipient, uint256 amount) external returns (bool);

	/**
	 * @dev Adjust a previously sent transaction, given its `txid`, with the specified adjustments.
     *
     * Emits a {Adjusted} event.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
	 * - `txid` must already be set
	 * - `from` or `to` accounts must have enough balance in each token to perform the adjustment
	 * stores txid to => Struct tx sender, recipient amount
	 */
	function adjust(bytes32 txid, address from, address to, int256 adjustment) external returns (bool);

	/**
	 * @dev Finalize a transaction, unlocking tokens for the recipieitn
	 * @param sender Address of sender (used to verify the recipient)
	 * @param recipient Address of recipient, claiming back tokens
	 * @param txid The txid of the tokens to unlock
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
	 * - the txid should correspond to a previous transaction from `sender` to `recipient`, not yet unlocked
	 */
	function finalize(bytes32 txid, address sender, address recipient) external returns (uint256);

	/**
     * @dev Creates `amount` tokens and assigns them to `account`, increasing
     * the total supply.
     *
     * Emits {Minted} and {IERC20-Transfer} events.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
     * - `account` cannot be the zero address.
     */
    function mint(address account, uint256 amount) external returns (bool);

	/**
     * @dev Removes `amount` tokens and from `account`, decreasing the total supply.
     *
     * Emits {Burned} and {IERC20-Transfer} events.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
     * - `account` cannot be the zero address.
     */
    function burn(address account, uint256 amount) external returns (bool);
}
