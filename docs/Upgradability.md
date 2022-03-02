# Upgradability

* Upgradability is not a binary concept, everything can be upgraded the concept is with how much pain. Thus this will not give a yes no but a pain level with upgrading each part of the system. Max pain includes re-writes possible full migration etc.

* The contracts were not meant to be upgradable but were built modularly so it is possible in certain areas. The concept with upgradability is what state is stored, does it need to be transfered and can it be transferred easily

* As well all upgrading should be taken seriously and may need to maintain certain function signatures


### SystemAccessControl -> Max Pain

* Top level of they system, may have cascading effects

### Factories -> Min Pain

* Can relaunch, and give the factory admin role
* However, the factory addresses in the system can not be updated, but are only there for reference and will lead to no further problem with the rest of the system.

### Organization -> Medium Pain

* Tokens hold their org address in it would need migration, 1 call per token
* Migration of registered IDs
* This is in docs but need to maintain certain function signatures or else can brick tokens

### Token -> Max Pain

* Tokens hold the state of the balances and accounting, will require migration

### Wallet -> Significant Pain (less than max more than medium)

* All state needs to be transferred, however it is limited to a single account. So all orgs would need to re grant it access, token balances for all tokens migrated

