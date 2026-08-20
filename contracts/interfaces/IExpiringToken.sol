// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./IBaseToken.sol";

interface IExpiringToken is IBaseToken {
	/**
	 * @dev Emitted when the token validity is updated
	 */
	event UpdatedValidity(uint256 validFrom, uint256 validUntil);

	/**
	 * @dev Returns whether the Token is currently valid
	 */
	function isValid() external view returns (bool);

	/**
	 * @dev Updates the current validity dates for the Expiring token.
	 *
	 * Emits an {UpdatedValidity} event.
	 *
	 * Requirement:
	 * - the caller must be an `ORG_ADMIN`
	 */
	function updateValidity(uint256 validFrom, uint256 validUntil) external;
}
