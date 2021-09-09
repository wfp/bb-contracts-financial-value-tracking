// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

interface IBaseToken is IERC20 {
	/**
	 * @dev Emitted when editing state changed
	 */
	event EditStateChange(bool editState);

	/**
	 * @dev Emitted when role accounting is edited
	 */
	event RoleAccountingEdited(
		bytes32 indexed role,
		uint256 minted,
		uint256 burned,
		uint256 spendIn,
		uint256 spendOut,
		uint256 adjustIn,
		uint256 adjustOut
	);

	/**
	 * @dev Emitted when global accounting is edited
	 */
	event GlobalAccountingEdited(uint256 minted, uint256 burned);

	/**
	 * @dev Emitted when metadata changed
	 */
	event MetadataChange(bytes32 metadata);

	/**
	 * @dev Returns the current token's validity period (valid from and to),
	 * as a UNIX timestamp (in s.)
	 * returns 0,0 if not an expiring token
	 */
	function validity() external view virtual returns (uint256 validFrom, uint256 validUntil);

	/**
	 * @dev Returns the address of the registered Organization (this should be immutable)
	 */
	function organization() external view returns (address);

	/**
	 * @dev allows the organization to be changed (upgraded) by the admin manager
	 * this is super dangerous and should only be used under advisment as there are certain
	 * interfaces that need to be maintained and may brick the contract if not properly done.
	 */
	function changeOrganization(address _newOrganization) external;

	/**
	 * @dev returns if the contract is in editing state
	 */
	function isEditing() external view returns (bool);

	/**
	 * @dev allows admin manager to set the editing state of the contract
	 */
	function edit(bool _editing) external;

	/**
	 * @dev allows admin to set the metadata
	 */
	function setMetadata(bytes32 _metadata) external;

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
	 * @dev allows the change of role accounting by a manager when in editing state
	 */
	function setRoleAccounting(
		bytes32 role,
		uint256 minted,
		uint256 burned,
		uint256 spendIn,
		uint256 spendOut,
		uint256 adjustIn,
		uint256 adjustOut
	) external;

	/**
	 * @dev allows the change of global accounting by a manager when in editing state
	 */
	function setGlobalAccounting(uint256 _minted, uint256 _burned) external;

	/**
     * @dev Moves `amount` tokens from `sender` to `recipient` without using the
     * allowance mechanism, but enforcing the caller to be the organization contract.
	 * This will enforce the transfer validity, and will update the `spend` accounting for the accounts
     * Returns a boolean value indicating whether the operation succeeded.
     * If is adjust is true, will treat accounting like an adjustment
     * Emits a {IERC20-Transfer} event.

     * Requirements:
	 * - the caller must be the `organization()` account
     */
	function forceTransfer(
		address sender,
		address recipient,
		uint256 amount,
		bool checkValidity,
		bool isAdjust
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
