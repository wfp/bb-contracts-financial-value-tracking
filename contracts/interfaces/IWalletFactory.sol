// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

/**
 * The Wallet Factory interface
 * This contract should be used to create new ProxyWallet contracts, and register them in the SystemRegistrar
 */
interface IWalletFactory {
	/**
	 * @dev Emitted when a new ProxyWallet is created
	 */
	event ProxyWalletCreated(address indexed wallet, bytes32 indexed role);

	/**
	 * @dev Returns the address of the SystemRegistrar
	 * @return The address of the SystemRegistrar
	 */
	function registrar() external view returns (address);

	/**
	 * @dev Creates a new Proxy Wallet contract, logs the wallet creation as an event,
	 * does not store it in registrar
	 *
	 * Requirements:
	 * - the caller must have the `USER_ADMIN_ROLE` in the SystemRegistrar
	 */
	function newWallet(bytes32 role) external;
}
