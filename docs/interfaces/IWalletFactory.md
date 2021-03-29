## `IWalletFactory`

The Wallet Factory interface
This contract should be used to create new ProxyWallet contracts, and register them in the SystemRegistrar




### `registrar() → address` (external)



Returns the address of the SystemRegistrar


### `newWallet(bytes32 role)` (external)



Creates a new Proxy Wallet contract, registering this new account with the given
role in the Registrar

Requirements:
- the caller must have the `USER_ADMIN_ROLE` in the SystemRegistrar


### `ProxyWalletCreated(address wallet, bytes32 role)`



Emitted when a new ProxyWallet is created

