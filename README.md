# Financial Value Transfer Tracking (FVTT)

Smart contracts for tracking the transfer of financial value in humanitarian assistance programmes. Deployed on a private permissioned Ethereum blockchain, these contracts enable multiple organisations to independently manage tokenised assistance (cash, food, etc.) with full on-chain auditability.

## Overview

The system provides:

- **Multi-organisation isolation** — each organisation operates its own contract with independent transfer rules
- **Role-based token accounting** — tracks minted, burned, spent, and adjusted values per user role (beneficiary, vendor, etc.)
- **Proxy wallets** — enables organisations to act on behalf of users without sharing private keys
- **ENS-based registry** — discoverable contract and organisation addresses via name resolution
- **Time-bound tokens** — assistance that automatically expires outside a validity window

## Quick Start

### Prerequisites

- [Foundry](https://book.getfoundry.sh/getting-started/installation)

### Build

```bash
forge build
```

### Test

```bash
forge test
```

### Deploy (local)

```bash
anvil &
forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --broadcast
```

## Project Structure

```
contracts/
├── Organization.sol          # Per-org token operations (mint, burn, transfer, adjust, swap)
├── OrganizationFactory.sol   # Deploys and registers new organisations
├── TokenFactory.sol          # Deploys and registers new tokens
├── ProxyWallet.sol           # Delegated execution wallet for users
├── WalletFactory.sol         # Deploys proxy wallets
├── SystemAccessControl.sol   # System-wide role management
├── Strings.sol               # Utility library
├── tokens/
│   ├── BaseToken.sol         # ERC-20 perpetual token with role accounting
│   ├── ExpiringToken.sol     # ERC-20 with validity window
│   └── UniqueToken.sol       # ERC-721 non-fungible token
├── interfaces/               # Contract interfaces
├── ens/
│   ├── SystemRegistrar.sol   # ENS registry backbone
│   ├── RestrictedResolver.sol
│   ├── RoleResolver.sol
│   └── interfaces/           # Inlined ENS interfaces
└── misc/
    └── ValidatorSet.sol      # PoA validator management

script/
├── Deploy.s.sol              # System deployment
├── Admin.s.sol               # Role management operations
├── Verify.s.sol              # Post-deployment health checks
├── EnsDemo.s.sol             # ENS integration demo
└── StressTest.s.sol          # Load testing

test/                         # Foundry Solidity tests (102 tests)
docs/                         # Architecture and design documentation
```

## Tech Stack

| Component | Version |
|-----------|---------|
| Solidity | 0.8.35 |
| EVM Target | Prague |
| Framework | Foundry |
| Token Standards | ERC-20, ERC-721 |
| Access Control | OpenZeppelin 5.x |
| Name Resolution | ENS (inlined) |

## Documentation

- [Architecture Overview](docs/architecture.md) — System components and high-level design
- [Access Control](docs/access-control.md) — Roles, permissions, and authorisation model
- [Token Data Model](docs/tokens.md) — Token types, fields, accounting structures
- [Transaction Flows](docs/transactions.md) — Step-by-step transaction lifecycle
- [System Registrar & ENS](docs/registrar.md) — Name resolution and organisation registry
- [Deployment & Operations](docs/operations.md) — Deploy, admin scripts, upgradability

### API Reference

```bash
forge doc --build    # generates to api-docs/
forge doc --serve    # browse at http://localhost:3000
```

## License

AGPL-3.0
