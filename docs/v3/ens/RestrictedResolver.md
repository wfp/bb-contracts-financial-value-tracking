## `RestrictedResolver`

A simple resolver for address, interface, name, text and role;
Restrict authorisation to the given role, checked on the SystemRegistrar's AccesControl contract




### `constructor(contract ISystemRegistrar _registrar, bytes32 _authorisedRole)` (public)





### `isAuthorised(bytes32 node) → bool` (internal)



Returns whether the sender is authorised to modify this Resolver. It checks the system's
access-control contract against the set role to check ; or if the sender is the registrar

### `supportsInterface(bytes4 interfaceID) → bool` (public)






