// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

/**
 * The Token Factory interface
 * This contract should be used to create new token contracts of specific types.
 * This contract *must* be registered at `token-factory.contracts` on the SystemRegistrar
 * Initially, 2 tokens type will be available:
 *     - Expiring Tokens: tokens with a start and end date, enabling transfers only between
 *       those 2 dates
 *     - Perpetual Tokens: tokens without a start or end date
 */
interface ITokenFactory {
	/**
	 * @dev Emitted when a new ExpiringToken is created
	 */
	event ExpiringTokenCreated(
		address indexed organization,
		address indexed token,
		string symbol,
		uint256 validFrom,
		uint256 validUntil
	);

	/**
	 * @dev Emitted when a new PerpetualToken is created
	 */
	event PerpetualTokenCreated(address indexed organization, address indexed token, string symbol);

	event UniqueTokenCreated(address indexed organization, address indexed token, string symbol, bool isTransferable);

	/**
	 * @dev Creates a new token contract, with a start and end date. Outside of this date range, no transfers will be allowed.
	 * Note that token mint and burn will still be available.
	 * It also registers this token in the specified `organization` contract
	 *
	 * Requirements:
	 * - the caller must have the `ORG_ADMIN_ROLE` in the given `organization` contract
	 */
	function newExpiringToken(
		bytes32 tokenId,
		string calldata name,
		string calldata symbol,
		uint8 decimals,
		address organization,
		uint256 validFrom,
		uint256 validUntil
	) external;

	/**
	 * @dev Creates a new token contract, without any time limit.
	 * It also registers this token in the specified `organization` contract
	 *
	 * Requirements:
	 * - the caller must have the `ORG_ADMIN_ROLE` in the given `organization` contract
	 */
	function newPerpetualToken(
		bytes32 tokenId,
		string calldata name,
		string calldata symbol,
		uint8 decimals,
		address organization
	) external;

	/**
	 * @dev Creates a new unique token contract.
	 * It also registers this token in the specified `organization` contract
	 *
	 * Requirements:
	 * - the caller must have the `ORG_ADMIN_ROLE` in the given `organization` contract
	 */
	function newUniqueToken(
		bytes32 tokenId,
		string calldata name,
		string calldata symbol,
		address organization,
		bool isTransferable
	) external;
}
