## `BaseToken`





### `onlyAdmin()`



Throws if called by any account that is not an admin in the organization or the organization itself


### `constructor(bytes32 _category, string _name, string _symbol, uint8 _decimals, address _org)` (public)





### `organization() → address` (public)



See {IBaseToken-organization}.

### `categories() → bytes32[]` (public)



See {IBaseToken-categories}.

### `isValidCategory(bytes32 category) → bool` (public)



See {IBaseToken-isValidCategory}.

### `totalAccounting() → uint256 minted, uint256 burned` (public)



See {IBaseToken-totalAccounting}.

### `accountingFor(bytes32 role) → uint256 minted, uint256 burned, int256 balances` (public)



See {IBaseToken-totalAccounting}.

### `transfer(address recipient, uint256 amount) → bool` (public)



See {IERC20-transfer}.

### `transferFrom(address sender, address recipient, uint256 amount) → bool` (public)



See {IERC20-transferFrom}.

### `send(address sender, address recipient, uint256 amount, bool checkValidity) → bool` (public)



See {IBaseToken-send}.

### `mint(address account, uint256 amount) → bool` (public)



See {IBaseToken-mint}.

### `burn(address account, uint256 amount) → bool` (public)



See {IBaseToken-burn}.

### `addCategory(bytes32 category)` (public)



See {IBaseToken-addCategory}.

### `removeCategory(bytes32 category)` (public)



See {IBaseToken-removeCategory}.

### `_role(address _account) → bytes32` (internal)





### `_beforeTokenTransfer(address from, address to, uint256 amount)` (internal)



Using the _beforeTokenTransfer hook to update the accounting data:
  - Token transfers **cannot** be from or to the `0x0` address
  - This means that any transfer from `0x0` is a mint, and to `0x0` is a burn

### `_isValidTransfer(address from, address to, uint256 amount)` (internal)





### `_addCategory(bytes32 category)` (internal)





### `_removeCategory(bytes32 category)` (internal)






