// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "./interfaces/IOrganization.sol";
import "./interfaces/ITokenFactory.sol";
import "./tokens/BaseToken.sol";
import "./tokens/ExpiringToken.sol";

contract TokenFactory is ITokenFactory {
	/**
	 * @dev Ensures that the caller is an admin of the specified `organization`
	 */
	modifier onlyOrgAdmin(address organization) {
		require(IOrganization(organization).isAdmin(msg.sender), "TokenFactory: not an organization admin");
		_;
	}

	/// @inheritdoc ITokenFactory
	function newExpiringToken(
		bytes32 tokenId,
		bytes32 category,
		string calldata name,
		string calldata symbol,
		uint8 decimals,
		address organization,
		uint256 validFrom,
		uint256 validUntil
	) public override onlyOrgAdmin(organization) {
		ExpiringToken token = new ExpiringToken(category, name, symbol, decimals, organization, validFrom, validUntil);
		IOrganization(organization).registerToken(address(token), tokenId);
		emit ExpiringTokenCreated(organization, address(token), symbol, category, validFrom, validUntil);
	}

	/// @inheritdoc ITokenFactory
	function newPerpetualToken(
		bytes32 tokenId,
		bytes32 category,
		string calldata name,
		string calldata symbol,
		uint8 decimals,
		address organization
	) public override onlyOrgAdmin(organization) {
		BaseToken token = new BaseToken(category, name, symbol, decimals, organization);
		IOrganization(organization).registerToken(address(token), tokenId);
		emit PerpetualTokenCreated(organization, address(token), symbol, category);
	}
}
