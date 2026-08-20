# Deployment & Operations

## Prerequisites

- [Foundry](https://book.getfoundry.sh/getting-started/installation) (forge, cast, anvil)
- Access to an Ethereum JSON-RPC endpoint on the target network

## Build

```bash
forge build
```

## Test

```bash
forge test
```

## Deploy

Fresh deployment (deploys SystemRegistrar + creates an Organisation):

```bash
forge script script/Deploy.s.sol --rpc-url $RPC_URL --broadcast
```

Add a new Organisation to an existing system:

```bash
SYSTEM_REGISTRAR_ADDR=0x... NEW_ORG_NAME=MyOrg ADMIN_ADDR=0x... \
  forge script script/Deploy.s.sol --rpc-url $RPC_URL --broadcast
```

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `SYSTEM_REGISTRAR_ADDR` | No | Existing SystemRegistrar address. If unset, deploys a new one. |
| `NEW_ORG_NAME` | No | Organisation name (default: `yem`) |
| `ADMIN_ADDR` | No | Additional admin address to grant roles to |

## Admin Operations

All admin operations are in `script/Admin.s.sol`:

```bash
# Add a USER_ADMIN
SYSTEM_REGISTRAR=0x... NEW_ADMIN=0x... \
  forge script script/Admin.s.sol --sig "addSystemUser()" --rpc-url $RPC --broadcast

# Transfer system admin to a new address (grants + renounces)
SYSTEM_REGISTRAR=0x... NEW_ADMIN=0x... \
  forge script script/Admin.s.sol --sig "removeAdminSystem()" --rpc-url $RPC --broadcast

# Transfer org admin to a new address
SYSTEM_REGISTRAR=0x... ORG_ADDR=0x... NEW_ADMIN=0x... \
  forge script script/Admin.s.sol --sig "removeAdminOrg()" --rpc-url $RPC --broadcast

# Verify handoff (read-only, no --broadcast)
SYSTEM_REGISTRAR=0x... NEW_ADMIN=0x... \
  forge script script/Admin.s.sol --sig "verifySystemAdmin()" --rpc-url $RPC
```

## Verification

Post-deployment health checks via `script/Verify.s.sol`:

```bash
# Verify organisation is registered
SYSTEM_REGISTRAR=0x... ORG_ADDR=0x... \
  forge script script/Verify.s.sol --sig "verifyOrg()" --rpc-url $RPC

# Verify tokens are registered
SYSTEM_REGISTRAR=0x... ORG_ADDR=0x... \
  forge script script/Verify.s.sol --sig "verifyTokens(address[])" "[0xToken1,0xToken2]" --rpc-url $RPC
```

## API Documentation

Generate API docs from NatSpec comments:

```bash
forge doc --build    # outputs to api-docs/
forge doc --serve    # local preview at http://localhost:3000
```

---

## Upgradability

The contracts are not proxy-upgradeable. Upgrades require redeployment and data migration. Pain levels by component:

| Component | Effort | Notes |
|-----------|--------|-------|
| **Factories** | Low | Redeploy and grant admin role. Old factory address in registrar becomes stale but causes no issues. |
| **Organization** | Medium | Tokens hold their org address — requires one `changeOrganization()` call per token. Registered IDs need migration. Must maintain interface compatibility or tokens will brick. |
| **Tokens** | High | Tokens hold all balance and accounting state. Full migration of balances required. |
| **Proxy Wallets** | Medium-High | All authorisations and token balances need migration. Each org must re-authorise. |
| **SystemAccessControl** | High | Top-level system contract. Cascading effects on all other contracts. |
