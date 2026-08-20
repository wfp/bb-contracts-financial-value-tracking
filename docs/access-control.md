# Access Control

The system implements role-based access control at two levels.

## System Level (SystemAccessControl)

A single SystemAccessControl contract governs the entire network. It is deployed automatically by the SystemRegistrar.

| Role | Identifier | Can |
|------|-----------|-----|
| **ADMIN_MANAGER** | `keccak256("ADMIN_MANAGER_ROLE")` | Register contracts and organisations, manage all roles, configure the system |
| **USER_ADMIN** | `keccak256("USER_ADMIN")` | Create proxy wallets, register user accounts |

- `ADMIN_MANAGER` is its own admin (can grant/revoke itself)
- `ADMIN_MANAGER` is the admin for `USER_ADMIN` (can grant/revoke USER_ADMIN)
- The deployer of the SystemRegistrar is the initial `ADMIN_MANAGER`

## Organisation Level (per Organization)

Each Organization contract has its own independent role hierarchy.

| Role | Identifier | Can |
|------|-----------|-----|
| **ORG_ADMIN_MANAGER** | `keccak256("ORG_ADMIN_MANAGER_ROLE")` | Grant/revoke ORG_ADMIN_MANAGER and ORG_ADMIN roles |
| **ORG_ADMIN** | `keccak256("ORG_ADMIN_ROLE")` | Mint, burn, transfer, adjust, swap, pause, register tokens, manage user roles, configure transfer authorisations |

- `ORG_ADMIN_MANAGER` is its own admin
- `ORG_ADMIN_MANAGER` is the admin for `ORG_ADMIN`
- The creator of the Organization is the initial `ORG_ADMIN_MANAGER`

## User Roles (bytes32)

Within an Organisation, each account address is assigned a `bytes32` role via `adjustUserRole()`. These roles are used for:

1. **Transfer authorisation** — The Organisation maintains a mapping of `(fromRole, toRole) → bool` that determines which roles can transfer to which. For example, `BENEFICIARY → VENDOR` might be allowed while `VENDOR → BENEFICIARY` is not.

2. **Role accounting** — Token contracts track minted/burned/spent/adjusted values per role, enabling reporting by category.

Common roles include:
- `keccak256("BENEFICIARY")` — assistance recipients
- `keccak256("VENDOR")` — retailers who accept tokens

Setting both `fromRole` and `toRole` to `0x0` in `authorizeTransfer` enables all-to-all transfers regardless of assigned roles.

## Proxy Wallet Authorisation

The ProxyWallet has a separate authorisation layer:

- An Organisation admin can `authorize(org, account)` — granting `account` the ability to execute calls to `org` through the wallet
- An Organisation admin can `revoke(org, account)` — removing that authorisation
- When `execute(to, data)` is called, the wallet verifies the caller is authorised for the target contract before forwarding the call
