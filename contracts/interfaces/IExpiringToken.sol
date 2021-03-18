// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "./IBaseToken.sol";


interface IExpiringToken is IBaseToken {
	/**
	 * @dev Emitted when the token validity is updated
	 */
	event UpdatedValidity(uint256 validFrom, uint256 validUntil);

	/**
	 * @dev Returns the current token's validity period (valid from and to),
	 * as a UNIX timestamp (in s.)
	 */
	function validity() external view returns (uint256 validFrom, uint256 validUntil);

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
