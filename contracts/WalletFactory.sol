// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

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
		_registrar.registerAccount(address(wallet), role);
		emit ProxyWalletCreated(address(wallet), role);
	}
}
