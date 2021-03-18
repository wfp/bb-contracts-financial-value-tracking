## `BaseToken`





### `onlyOrganization()`



Throws if called by any account other than the organization.

### `onlyOrgAdmin()`



Throws if called by any account that is not an admin in the organization


### `constructor(string _name, string _symbol, address _org)` (public)





### `organization() → address` (public)



See {IBaseToken-organization}.

### `freeBalanceOf(address account) → uint256` (public)



See {IBaseToken-freeBalanceOf}.

### `lockedBalanceOf(address account) → uint256` (public)



See {IBaseToken-lockedBalanceOf}.

### `totalAccounting() → uint256 minted, uint256 burned, uint256 locked` (public)



See {IBaseToken-totalAccounting}.

### `accountingFor(bytes32 role) → uint256 minted, uint256 burned, int256 balances` (public)



See {IBaseToken-totalAccounting}.

### `transfer(address _to, uint256 _value) → bool` (public)



`transfer`s are disabled ; they should come from the `organization` contract

### `transferFrom(address _from, address _to, uint256 _value) → bool` (public)



`transfer`s are disabled ; they should come from the `organization` contract

### `send(address sender, address recipient, uint256 value) → bool` (external)



See {IBaseToken-send}.

### `lock(address account, uint256 amount) → bool` (external)



See {IBaseToken-lock}.

### `unlock(address account, uint256 amount) → bool` (external)



See {IBaseToken-unlock}.

### `mint(address account, uint256 amount) → bool` (external)



See {IBaseToken-mint}.

### `burn(address account, uint256 amount) → bool` (external)



See {IBaseToken-burn}.

### `_role(address _account) → bytes32` (internal)





### `_beforeTokenTransfer(address from, address to, uint256 amount)` (internal)



Using the _beforeTokenTransfer hook to update the accounting data:
  - Token transfers **cannot** be from or to the `0x0` address
  - This means that any transfer from `0x0` is a mint, and to `0x0` is a burn

### `_lock(address account, uint256 amount)` (internal)





### `_unlock(address account, uint256 amount)` (internal)






