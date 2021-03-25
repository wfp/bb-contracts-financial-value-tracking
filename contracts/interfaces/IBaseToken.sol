// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

interface IBaseToken is IERC20 {
	/**
	 * @dev Emitted when new tokens are minted to the `to` account
	 */
	event Minted(address indexed to, uint256 amount);

	/**
	 * @dev Emitted when tokens are burnt from the `from` account
	 */
	event Burned(address indexed from, uint256 amount);

	/**
	 * @dev Emitted when a new category is added
	 */
	event AddedCategory(bytes32 indexed category);

	/**
	 * @dev Emitted when a category is removed
	 */
	event RemovedCategory(bytes32 indexed category);

	/**
	 * @dev Returns the address of the registered Organization (this should be immutable)
	 */
	function organization() external view returns (address);

	/**
	 * @dev Returns the list of this token's categories
	 */
	function categories() external view returns (bytes32[] memory);

	/**
	 * @dev Returns whether the given category is valid for this token
	 * A category could be eg. `keccak256("FOOD")`
	 */
	function isValidCategory(bytes32 category) external view returns (bool);

	/**
	 * @dev Returns the global accounting values for `totalMinted` and `totalBurned`
	 * Note that this should always be true:
	 *    - `totalSupply == totalMinted - totalBurned`
	 *    - `totalBurned <= totalMinted`
	 */
	function globalAccounting() external view returns (uint256 minted, uint256 burned);

	/**
	 * @dev Returns the accounting data for a specific role.
	 */
	function roleAccounting(bytes32 role)
		external
		view
		returns (
			uint256 minted,
			uint256 burned,
			uint256 spendIn,
			uint256 spendOut,
			uint256 adjustIn,
			uint256 adjustOut
		);

	/**
     * @dev Moves `amount` tokens from `sender` to `recipient` without using the
     * allowance mechanism, but enforcing the caller to be the organization contract.
	 * This will enforce the transfer validity, and will update the `spend` accounting for the accounts
     * Returns a boolean value indicating whether the operation succeeded.
     *
     * Emits a {IERC20-Transfer} event.

     * Requirements:
	 * - the caller must be the `organization()` account
     */
	function send(
		address sender,
		address recipient,
		uint256 amount
	) external returns (bool);

	/**
     * @dev Moves `amount` tokens from `sender` to `recipient` without using the
     * allowance mechanism, but enforcing the caller to be the organization contract.
	 * This will **not** enforce the transfer validity, and will update the `adjust` accounting for the accounts
     * Returns a boolean value indicating whether the operation succeeded.
     *
     * Emits a {IERC20-Transfer} event.

     * Requirements:
	 * - the caller must be the `organization()` account
     */
	function adjust(
		address sender,
		address recipient,
		uint256 amount
	) external returns (bool);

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

	/**
	 * @dev Add a new category as valid for this token
	 *
	 * Emits {AddedCategory} event.
	 *
	 * Requirements:
	 * - the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
	 */
	function addCategory(bytes32 category) external;

	/**
	 * @dev Removes category as valid for this token
	 *
	 * Emits {RemovedCategory} event.
	 *
	 * Requirements:
	 * - the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
	 */
	function removeCategory(bytes32 category) external;
}
