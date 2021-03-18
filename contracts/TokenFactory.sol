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

	function createExpiringToken(string calldata name, string calldata symbol, address organization, uint256 validFrom, uint256 validUntil)
		public override
		onlyOrgAdmin(organization)
	{
		ExpiringToken token = new ExpiringToken(name, symbol, organization, validFrom, validUntil);
		emit ExpiringTokenCreated(organization, address(token), symbol, validFrom, validUntil);
	}

	function createPerpetualToken(string calldata name, string calldata symbol, address organization)
		public override
		onlyOrgAdmin(organization)
	{
		BaseToken token = new BaseToken(name, symbol, organization);
		emit PerpetualTokenCreated(organization, address(token), symbol);
	}
}
