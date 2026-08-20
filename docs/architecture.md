# Architecture Overview

This repository contains the smart contracts for the **Financial Value Transfer Tracking (FVTT)** application, a decentralised application deployed on a private permissioned Ethereum blockchain network for humanitarian assistance.

The FVTT contracts govern the transfer of value (as tokens) between wallets, with strict governance enforcing transfer rules. The system is designed for multi-organisation participation, where each organisation independently manages its own tokens, beneficiaries, and vendors.

## System Components

```mermaid
graph TD
    SR[SystemRegistrar] -->|deploys & registers| SAC[SystemAccessControl]
    SR -->|deploys & registers| TF[TokenFactory]
    SR -->|deploys & registers| WF[WalletFactory]
    SR -->|deploys & registers| OF[OrganizationFactory]
    SR -->|owns| ENS[ENS Registry]

    OF -->|creates| ORG[Organization]
    TF -->|creates| BT[BaseToken]
    TF -->|creates| ET[ExpiringToken]
    TF -->|creates| UT[UniqueToken]
    WF -->|creates| PW[ProxyWallet]

    ORG -->|registers & operates| BT
    ORG -->|registers & operates| ET
    ORG -->|registers & operates| UT
    PW -->|authorized execute| ORG
```

### System Registrar

The backbone of the system. A single SystemRegistrar is deployed per network and acts as a global ENS-based registry for all contracts, organisations, and accounts. On deployment, it automatically creates:

- `SystemAccessControl` — system-wide role management
- `TokenFactory` — deploys new tokens
- `WalletFactory` — deploys proxy wallets
- `OrganizationFactory` — deploys organisations

All of these are discoverable via ENS-style name resolution (e.g. `token-factory.contracts`, `wfp.org`).

### Organization

Each humanitarian organisation deploys its own Organization contract. This is the operational boundary for value transfer: it holds a registry of tokens, enforces role-based transfer rules, and orchestrates all minting, burning, transfers, adjustments, and swaps.

An organisation can deploy multiple Organization contracts if different transfer rules are needed for different country contexts.

### Tokens

Tokens represent the actual value being transferred. Three types exist:

| Type | Standard | Description |
|------|----------|-------------|
| **BaseToken** | ERC-20 | Perpetual fungible token — no expiry |
| **ExpiringToken** | ERC-20 | Fungible token with a validity window — transfers blocked outside the date range |
| **UniqueToken** | ERC-721 | Non-fungible token — optionally transferable |

All fungible tokens include role-based accounting that tracks minted, burned, spent, and adjusted values per role.

### Proxy Wallet

A smart-contract wallet that allows organisations to act on behalf of users (beneficiaries, vendors) without sharing private keys. Each wallet holds a mapping of which keys are authorised to call which organisation contracts.

This enables multi-organisation participation: the same wallet can be shared across organisations, with each organisation authorising its own key for its own contract.

### Factories

Factory contracts handle deployment and registration in a single transaction:

- **TokenFactory** — deploys a token and registers it in the specified Organisation
- **WalletFactory** — deploys a ProxyWallet
- **OrganizationFactory** — deploys an Organisation and registers it in the SystemRegistrar

## Access Control

The system uses a two-tier role model:

**System level** (SystemAccessControl):
- `ADMIN_MANAGER_ROLE` — can manage all system-level roles and register contracts/organisations
- `USER_ADMIN` — can register user accounts and create wallets

**Organisation level** (per Organization contract):
- `ORG_ADMIN_MANAGER_ROLE` — can grant/revoke org admin roles
- `ORG_ADMIN_ROLE` — can mint, burn, transfer, adjust, pause, and manage tokens

## Transaction Lifecycle

1. **Top-up**: An org admin mints tokens to a beneficiary's proxy wallet
2. **Transfer**: The beneficiary (via proxy wallet) transfers tokens to a vendor
3. **Adjustment**: An org admin can adjust a previous transaction (positive or negative)
4. **Swap**: An org admin can convert tokens between types for a user (burn one, mint another)
5. **Reclaim**: An org admin burns tokens from an account

All transfers are governed by an authorisation matrix (`fromRole → toRole`) configured per organisation.

### System Flow

```mermaid
sequenceDiagram
    %% System Flow (all dashed lines are internal calls)

    participant sys_admin_manager
    participant sys_admin
    participant org_admin_manager
    participant org_admin
    participant user_from
    participant org_factory
    participant system_registrar
    participant token_factory
    participant org_contract
    participant token_contract
    participant token_contract2
    participant wallet_factory
    participant proxy_wallet

    Note over sys_admin_manager: new org flow
    sys_admin_manager->>org_factory: newOrganization()
    org_factory-->>system_registrar: registerOrg()
    system_registrar-->>system_registrar: registers organization

    Note over sys_admin: new token flow
    sys_admin->>token_factory: newExpiringToken() / newPerpetualToken()
    token_factory-->>system_registrar: registerToken()
    system_registrar-->>system_registrar: registers token

    Note over org_admin_manager: new admin flow
    org_admin_manager->>org_contract: grantRole()
    org_contract-->>org_admin: creates role

    Note over org_admin: mint flow
    org_admin->>org_contract: mint()
    org_contract-->>token_contract: mint()
    token_contract-->>token_contract: updates balances

    Note over org_admin: burn flow
    org_admin->>org_contract: burn()
    org_contract-->>token_contract: burn()
    token_contract-->>token_contract: updates balances

    Note over org_admin: transfer flow
    org_admin->>org_contract: authorizeTransfer()
    user_from->>org_contract: transfer()
    org_contract-->>token_contract: forceTransfer()
    token_contract-->>token_contract: updates balances

    Note over org_admin: adjust flow
    org_admin->>org_contract: adjust(txId)
    org_contract-->>token_contract: forceTransfer()
    token_contract-->>token_contract: updates balances

    Note over org_admin: swap flow
    org_admin->>org_contract: swap()
    org_contract-->>token_contract: burn()
    token_contract-->>token_contract: updates balances
    org_contract-->>token_contract2: mint()
    Note right of token_contract2: would need to go through token creation flow too
    token_contract2-->>token_contract2: updates balances

    Note over sys_admin: create proxy wallet flow
    sys_admin->>wallet_factory: newWallet()
    org_admin->>org_contract: adjustRole()
    Note over org_admin_manager,org_admin: give role (ex. beneficiary)
    org_admin->>proxy_wallet: authorize()
    Note right of proxy_wallet: authorize user for org. All calls can be routed through execute() function

    Note over org_admin_manager: token adjustment flow
    org_admin_manager->>token_contract: edit(true)
    org_admin->>token_contract: setRoleAccounting()
    org_admin->>token_contract: setGlobalAccounting()
```
