// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./interfaces/IOrganization.sol";
import "./interfaces/ITokenFactory.sol";
import "./tokens/BaseToken.sol";
import "./tokens/ExpiringToken.sol";
import "./tokens/UniqueToken.sol";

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
		string calldata name,
		string calldata symbol,
		uint8 decimals,
		address organization,
		uint256 validFrom,
		uint256 validUntil
	) public override onlyOrgAdmin(organization) {
		ExpiringToken token = new ExpiringToken(name, symbol, decimals, organization, validFrom, validUntil);
		IOrganization(organization).registerToken(address(token), tokenId);
		emit ExpiringTokenCreated(organization, address(token), symbol, validFrom, validUntil);
	}

	/// @inheritdoc ITokenFactory
	function newPerpetualToken(
		bytes32 tokenId,
		string calldata name,
		string calldata symbol,
		uint8 decimals,
		address organization
	) public override onlyOrgAdmin(organization) {
		BaseToken token = new BaseToken(name, symbol, decimals, organization);
		IOrganization(organization).registerToken(address(token), tokenId);
		emit PerpetualTokenCreated(organization, address(token), symbol);
	}

	/// @inheritdoc ITokenFactory
	function newUniqueToken(
		bytes32 tokenId,
		string calldata name,
		string calldata symbol,
		address organization,
		bool isTransferable
	) public override onlyOrgAdmin(organization) {
		UniqueToken token = new UniqueToken(name, symbol, organization, isTransferable);
		IOrganization(organization).registerToken(address(token), tokenId);
		emit UniqueTokenCreated(organization, address(token), symbol, isTransferable);
	}
}
