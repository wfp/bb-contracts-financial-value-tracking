## `Ownable`



The Ownable contract has an owner address, and provides basic authorization control
functions, this simplifies the implementation of "user permissions".

### `only_owner()`



Throws if called by any account other than the owner.


### `constructor()` (internal)



The Ownable constructor sets the original `owner` of the contract to the sender
account.

### `isOwner() → bool` (public)





### `getOwner() → address` (public)





### `transferOwnership(address newOwner)` (external)



Allows the current owner to transfer control of the contract to a newOwner.



### `OwnershipTransferred(address previousOwner, address newOwner)`





