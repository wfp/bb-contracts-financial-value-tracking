// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./BaseToken.sol";
import "../interfaces/IExpiringToken.sol";

contract ExpiringToken is IExpiringToken, BaseToken {
	uint256 internal _validFrom;
	uint256 internal _validUntil;

	constructor(
		string memory _name,
		string memory _symbol,
		uint8 _decimals,
		address _org,
		uint256 validFrom,
		uint256 validUntil
	) BaseToken(_name, _symbol, _decimals, _org) {
		_updateValidity(validFrom, validUntil);
	}

	/// @inheritdoc IBaseToken
	function validity() public view override(BaseToken, IBaseToken) returns (uint256 validFrom, uint256 validUntil) {
		return (_validFrom, _validUntil);
	}

	/// @inheritdoc IExpiringToken
	function isValid() public view override returns (bool) {
		// solhint-disable-next-line not-rely-on-time
		return _validFrom <= block.timestamp && block.timestamp <= _validUntil;
	}

	/// @inheritdoc IExpiringToken
	function updateValidity(uint256 validFrom, uint256 validUntil) public override onlyAdmin {
		_updateValidity(validFrom, validUntil);
	}

	/**
	 * @dev Using the _isValidTransfer hook to ensure the token is currently valid if
	 * it's a standard transfer (not a mint nor burn)
	 */
	function _isValidTransfer(
		address from,
		address to,
		uint256 amount
	) internal override {
		if (from != address(0x0) && to != address(0x0)) {
			require(isValid(), "ExpiringToken: token is not valid");
		}
		super._isValidTransfer(from, to, amount);
	}

	/**
	 * @dev Update the validity dates, checking that they are correct, and
	 * emitting an {UpdatedValidity} event.
	 * NOTE: Updating the validity in the past or future is allowed
	 * as the organization's admin can later fix it if necessary.
	 */
	function _updateValidity(uint256 validFrom, uint256 validUntil) internal {
		require(validFrom > 0, "ExpiringToken: valid from is invalid");
		require(validUntil > validFrom, "ExpiringToken: valid until is too early");

		_validFrom = validFrom;
		_validUntil = validUntil;

		emit UpdatedValidity(validFrom, validUntil);
	}
}
