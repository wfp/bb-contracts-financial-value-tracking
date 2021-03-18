// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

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
	 * @dev Emitted when new tokens are minted to the `to` account
	 */
    event Locked(address indexed to, uint256 amount);

	/**
	 * @dev Emitted when tokens are burnt from the `from` account
	 */
    event Unlocked(address indexed from, uint256 amount);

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
	 * @dev Returns unlocked/free tokens held by an address ; those are tokens that can be spent
	 * @param account The address to query the free balance of
	 */
	function freeBalanceOf(address account) external view returns (uint256 amount);

	/**
	 * @dev Returns tokens locked for a specified address
	 * @param account The address whose tokens are locked
	 */
	function lockedBalanceOf(address account) external view returns (uint256 amount);

    /**
     * @dev Returns the total accounting values for `totalMinted`, `totalBurned` and
	 * `totalLocked`.
	 * Note that this should always be true:
	 *    - `totalSupply == totalMinted - totalBurned`
	 *    - `totalBurned <= totalMinted`
	 *    - `totalLocked <= totalSupply`
     */
	function totalAccounting() external view returns(uint256 minted, uint256 burned, uint256 locked);

    /**
     * @dev Returns the accounting data for a specific role. `balances` can be negative if the role
	 * of an account is modified (eg. `BENEF` gets 10 tokens via mint, the account changes to `BENEF_BIS`
	 * and spends 5 tokens ; `BENEF_BIS` balances will then be -5 and `BENEF` 10)
     */
	function accountingFor(bytes32 role) external view returns(uint256 minted, uint256 burned, int256 balances);

    /**
     * @dev Moves `amount` tokens from `sender` to `recipient` using the
     * allowance mechanism with the given txid. `amount` is then deducted
     * from the caller's allowance.
     * Returns a boolean value indicating whether the operation succeeded.
     *
     * Emits a {IERC20-Transfer} event.

     * Requirements:
	 * - the caller must be the `organization()` account
     */
    function send(address sender, address recipient, uint256 amount) external returns (bool);

	/**
     * @dev Locks `amount` tokens for the specified `account`
     *
     * Emits a {Locked} event.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
     * - `account` cannot be the zero address.
     */
    function lock(address account, uint256 amount) external returns (bool);

	/**
     * @dev Unlocks `amount` tokens from the specified `account`
     *
     * Emits a {Unlocked} event.
     *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
     * - `account` cannot be the zero address.
     */
    function unlock(address account, uint256 amount) external returns (bool);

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
