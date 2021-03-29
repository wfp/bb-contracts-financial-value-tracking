## `WalletFactory`





### `onlyUserAdmin()`



Ensures that the caller is a user admin of the System Registrar


### `constructor(address _sysRegistrar)` (public)





### `registrar() → address` (public)



Returns the address of the SystemRegistrar


### `newWallet(bytes32 role)` (public)



Creates a new Proxy Wallet contract, registering this new account with the given
role in the Registrar

Requirements:
- the caller must have the `USER_ADMIN_ROLE` in the SystemRegistrar


