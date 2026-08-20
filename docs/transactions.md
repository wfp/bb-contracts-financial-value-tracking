# Transaction Flows

## Top-Up (Minting)

An org admin mints tokens to one or more accounts.

```
OrgAdmin → Organization.mint([tokens], [accounts], [amounts])
  → BaseToken.mint(account, amount)  // for each entry
  → Updates: globalAccounting.minted, roleAccounting[role].minted
  → Emits: Minted()
```

## Transfer (Spend)

A user (or their proxy wallet) sends tokens to another user.

```
User → Organization.transfer(to, [tokens], [amounts])
  → Checks: isTransferAuthorized(senderRole, recipientRole)
  → BaseToken.forceTransfer(from, to, amount, checkValidity=true, isAdjust=false)
  → Updates: roleAccounting[fromRole].spendOut, roleAccounting[toRole].spendIn
  → Records: _transactions[txid] = hash(from, to)
  → Emits: Transfer(from, to, txid, totalValue)
```

Transaction IDs are auto-incrementing (`_nextTxid`). Each transfer generates a unique txid.

### Via Proxy Wallet

```
Backend → ProxyWallet.execute(orgAddress, calldata)
  → Checks: _authorizations[orgAddress][msg.sender] == true
  → Forwards: Organization.transfer(...)  (msg.sender becomes the wallet address)
```

## Adjustment

An org admin corrects a previous transaction. Adjustments can be positive (send more from original sender to recipient) or negative (return tokens from recipient to sender).

```
OrgAdmin → Organization.adjust(txid, from, to, [tokens], [amounts])
  → Checks: knownTransaction(txid), accounts match original transaction
  → If amount >= 0: forceTransfer(from, to, amount, checkValidity=true, isAdjust=true)
  → If amount < 0:  forceTransfer(to, from, |amount|, checkValidity=true, isAdjust=true)
  → Updates: roleAccounting[role].adjustIn / adjustOut
  → Emits: Adjusted(from, to, txid, totalAdjusted)
```

All amounts in a single adjustment call must have the same sign (cannot mix positive and negative).

## Swap (Token Conversion)

An org admin converts tokens between types for a user.

```
OrgAdmin → Organization.swap(account, tokenFrom, tokenTo, amountFrom, amountTo)
  → BaseToken(tokenFrom).burn(account, amountFrom)
  → BaseToken(tokenTo).mint(account, amountTo)
  → Emits: Swapped(account, tokenFrom, tokenTo, amountFrom, amountTo)
```

## Reclaim (Burning)

An org admin removes tokens from accounts.

```
OrgAdmin → Organization.burn([tokens], [accounts], [amounts])
  → BaseToken.burn(account, amount)  // for each entry
  → Updates: globalAccounting.burned, roleAccounting[role].burned
  → Emits: Burned()
```

## Pause / Unpause

An org admin can pause all operations on an Organisation:

```
OrgAdmin → Organization.pause()   // blocks all transfers, mints, burns, adjustments, swaps
OrgAdmin → Organization.unpause() // resumes operations
```

Token-level operations also check the Organisation's paused state.
