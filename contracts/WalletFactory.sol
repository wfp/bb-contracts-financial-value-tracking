// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./interfaces/IWalletFactory.sol";
import "./interfaces/ISystemRegistrar.sol";
import "./ProxyWallet.sol";

contract WalletFactory is IWalletFactory {
	ISystemRegistrar private immutable _registrar;

	/**
	 * @dev Ensures that the caller is a user admin of the System Registrar
	 */
	modifier onlyUserAdmin() {
		require(_registrar.accessControl().isUserAdmin(msg.sender), "WalletFactory: not a user admin");
		_;
	}

	constructor(address _sysRegistrar) {
		_registrar = ISystemRegistrar(_sysRegistrar);
	}

	/// @inheritdoc IWalletFactory
	function registrar() public view override returns (address) {
		return address(_registrar);
	}

	/// @inheritdoc IWalletFactory
	function newWallet(bytes32 role) public override onlyUserAdmin {
		ProxyWallet wallet = new ProxyWallet();
		emit ProxyWalletCreated(address(wallet), role);
	}
}
