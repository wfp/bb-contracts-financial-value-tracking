// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

interface IBaseToken is IERC20 {
	/**
	 * @dev Returns the address of the registered Organization (this should be immutable)
	 */
	function organization() external view returns (address);

	/**
	 * @dev Returns this token's category
	 */
	function category() external view returns (bytes32);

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
		uint256 amount,
		bool checkValidity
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
	 * Emits a {IERC20-Transfer} event.
	 *
	 * Requirements:
	 * - the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
	 * - `account` cannot be the zero address.
	 */
	function mint(address account, uint256 amount) external returns (bool);

	/**
	 * @dev Removes `amount` tokens and from `account`, decreasing the total supply.
	 *
	 * Emits a {IERC20-Transfer} event.
	 *
	 * Requirements:
	 * - the caller must have the `ORG_ADMIN_ROLE` in `organization()` or be the `organization()` itself
	 * - `account` cannot be the zero address.
	 */
	function burn(address account, uint256 amount) external returns (bool);
}
