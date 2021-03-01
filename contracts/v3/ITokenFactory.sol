// SPDX-License-Identifier: BSD-2
pragma solidity ^0.7.0;


/**
 * The Token Factory interface
 * This contract should be used to create new token contracts, of specific types.
 * This contract *must* be registered at `token-factory.contracts` on the SystemRegistrar
 * Initially, 2 tokens type will be available:
 *     - Expiring Tokens: tokens with a start and end date, enabling transfers only between
 *       those 2 dates
 *     - Perpetual Tokens: tokens without a start or end date
 *
 * It will register tokens in the Organization contract, with the ID:
 *     keccak256(organization | symbol)
 * This ensure that there will only be 1 token with the given symbol per organization
 */
interface ITokenFactory {
	event ExpiringTokenCreated(address indexed organization, address indexed token, bytes32 id, string symbol, uint256 startDate, uint256 endDate);
	event PerpetualTokenCreated(address indexed organization, address indexed token, bytes32 id, string symbol);

	/**
	 * @dev Creates a new token contract, with a start and end date. Outside of this date range, no transfers will be allowed.
	 * Note that token mint and burn will still be available.
	 *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE` in the given `organization` contract
	 */
	function createExpiringToken(address organization, string calldata name, string calldata symbol, bytes32 category, uint256 startDate, uint256 endDate)
		external returns (address token);

	/**
	 * @dev Creates a new token contract, without any time limit.
	 *
     * Requirements:
     * - the caller must have the `ORG_ADMIN_ROLE` in the given `organization` contract
	 */
	function createPerpetualToken(address organization, string calldata name, string calldata symbol, bytes32 category)
		external returns (address token);
}
