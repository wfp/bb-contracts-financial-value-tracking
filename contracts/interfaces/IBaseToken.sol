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
	 * @dev Returns the address of the registered Organization (this should be immutable)
	 */
	function organization() external view returns (address);

    /**
     * @dev Returns the total accounting values for `totalMinted` and `totalBurned`
	 * Note that this should always be true:
	 *    - `totalSupply == totalMinted - totalBurned`
	 *    - `totalBurned <= totalMinted`
     */
	function totalAccounting() external view returns(uint256 minted, uint256 burned);

    /**
     * @dev Returns the accounting data for a specific role. `balances` can be negative if the role
	 * of an account is modified (eg. `BENEF` gets 10 tokens via mint, the account changes to `BENEF_BIS`
	 * and spends 5 tokens ; `BENEF_BIS` balances will then be -5 and `BENEF` 10)
     */
	function accountingFor(bytes32 role) external view returns(uint256 minted, uint256 burned, int256 balances);

    /**
     * @dev Moves `amount` tokens from `sender` to `recipient` without using the
     * allowance mechanism, but enforcing the caller to be the organization contract.
     * Returns a boolean value indicating whether the operation succeeded.
     *
     * Emits a {IERC20-Transfer} event.

     * Requirements:
	 * - the caller must be the `organization()` account
     */
    function send(address sender, address recipient, uint256 amount) external returns (bool);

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
