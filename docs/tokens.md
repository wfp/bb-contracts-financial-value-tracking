# Token Data Model

## BaseToken (Perpetual ERC-20)

A fungible token with no expiry, representing a unit of assistance value.

### Contract Fields

| Field | Example | Description |
|-------|---------|-------------|
| `name` | `"Jordan JOD Food"` | Human-readable token name |
| `symbol` | `"JOR_JOD_FOOD"` | Short identifier |
| `decimals` | `2` | Precision (e.g. 2 = cents) |
| `organization` | `0xABC...` | The owning Organization contract |
| `metadata` | `"{"program":"food"}"` | Free-form string set by admins |
| `totalSupply` | `1000000` | Total tokens currently in existence |
| `editing` | `false` | Whether accounting is in edit mode |

### Per-Account

| Field | Description |
|-------|-------------|
| `balanceOf[account]` | Token balance for a given address |

### Role Accounting (per `bytes32` role)

Each user role tracks cumulative token flows:

| Field | Description |
|-------|-------------|
| `minted` | Total ever minted to accounts with this role |
| `burned` | Total burned from accounts with this role |
| `spendIn` | Received via standard transfers |
| `spendOut` | Sent via standard transfers |
| `adjustIn` | Received via admin adjustments |
| `adjustOut` | Sent via admin adjustments |

The balance for any role at any point in time:

```
balance(role) = (minted + spendIn + adjustIn) - (burned + spendOut + adjustOut)
```

### Global Accounting

| Field | Description |
|-------|-------------|
| `minted` | Total tokens ever minted across all roles |
| `burned` | Total tokens ever burned across all roles |

Invariant: `totalSupply == minted - burned`

---

## ExpiringToken (ERC-20 + Validity Window)

Inherits all BaseToken functionality, adding a time-bound validity window.

### Additional Fields

| Field | Example | Description |
|-------|---------|-------------|
| `validFrom` | `1704067200` | Unix timestamp when the token becomes transferable |
| `validUntil` | `1735689600` | Unix timestamp when the token expires |

### Behaviour

- Standard transfers are blocked if `block.timestamp` is outside `[validFrom, validUntil]`
- Minting and burning are always allowed regardless of validity
- Admins can update the validity window via `updateValidity()`

---

## UniqueToken (ERC-721)

A non-fungible token for tracking unique items or entitlements.

### Fields

| Field | Description |
|-------|-------------|
| `metadata` | Global `bytes32` metadata for the token collection |
| `isTransferable` | Whether token holders can transfer between themselves |
| `tokenURI(id)` | Per-token metadata URI |

### Global Accounting

| Field | Description |
|-------|-------------|
| `minted` | Total unique tokens ever minted |
| `burned` | Total unique tokens ever burned |

### Behaviour

- If `isTransferable` is false, all transfer attempts revert
- Safe transfers to contracts require the recipient to implement `IERC721Receiver`
