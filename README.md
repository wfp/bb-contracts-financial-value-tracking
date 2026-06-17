# Documentation

## Smart Contract Documentation

- [Architecture Overview](architecture.md) — System components, how they connect, high-level design
- [Access Control](access-control.md) — Roles, permissions, and authorisation model
- [Token Data Model](tokens.md) — Token types, fields, accounting structures
- [Transaction Flows](transactions.md) — Step-by-step transaction lifecycle (mint, transfer, adjust, swap, burn)
- [System Registrar & ENS](registrar.md) — Name resolution, organisation registry, account ID mapping
- [Deployment & Operations](operations.md) — Build, test, deploy, admin scripts, upgradability

## API Reference

Generate from NatSpec comments:

```bash
forge doc --build    # outputs to api-docs/
forge doc --serve    # browse at http://localhost:3000
```
