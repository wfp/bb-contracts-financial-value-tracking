# System Registrar & ENS

## Overview

The SystemRegistrar implements an ENS (Ethereum Name Service) compatible registry, providing human-readable name resolution for all system contracts and organisations.

## Domains

The registrar manages two top-level domains:

| Domain | Purpose | Example |
|--------|---------|---------|
| `contracts` | System infrastructure contracts | `token-factory.contracts` |
| `org` | Registered organisations | `jordan.org` |

Each domain has a RestrictedResolver that stores addresses, names, text records, and roles.

## Pre-registered Contracts

On deployment, the SystemRegistrar automatically registers:

| Name | Node Constant | Contract |
|------|--------------|----------|
| `access-control.contracts` | `ACCESS_CONTROL_NODE` | SystemAccessControl |
| `token-factory.contracts` | `TOKEN_FACTORY_NODE` | TokenFactory |
| `wallet-factory.contracts` | `WALLET_FACTORY_NODE` | WalletFactory |
| `organization-factory.contracts` | `ORGANIZATION_FACTORY_NODE` | OrganizationFactory |

## Resolving Addresses

```solidity
// Get a contract address by node hash
address tokenFactory = registrar.addr(registrar.TOKEN_FACTORY_NODE());

// Get an organisation address
bytes32 node = keccak256(abi.encodePacked(ORGANIZATION_NODE, keccak256("jordan")));
address orgAddr = registrar.addr(node);
```

## Account ID Registry

The SystemRegistrar also maintains a cross-organisation account ID mapping:

```solidity
// Register an account ID for an org
registrar.registerId(id, orgAddress, accountAddress, orgsToCheck);

// Look up an ID across all orgs
(address[] memory accounts, address[] memory orgs) = registrar.getIdForEveryOrg([], id);
```

This enables visibility into which accounts exist across organisations without requiring organisations to share private keys or internal data. The mapping is:

```
accountIds[id][org] → account address
```

This supports off-chain deduplication: an external system can query whether a given beneficiary ID already has assistance from another organisation.

## Organisation Management

```solidity
// Register a new org (requires ADMIN_MANAGER_ROLE)
registrar.registerOrganization(label, orgAddress);

// Query registered orgs
uint256 count = registrar.getOrganizationLength();
address org = registrar.getOrganizationAt(index);
address[] memory allOrgs = registrar.getAllOrgs();
```
