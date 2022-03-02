# Migration Scripts

* Data needs to be prepped into accounting, accounts, ledgers, tokens csv
* A mapping of V2 proxy address to V2 EOA is needed in proxyMapping.json
### Starting assumptions

* 3 orgs
```const organizations = ["WFP-JOR", "WFP-BGD-COX", "WFP-BGD-DHK"];```

### main()

* launch point of contract, provider account is set up

### deploy()

* system is launched and system register is returned, system user admin role is granted to the deployer as well as  system admin manager

### getOrgData()

* Data from CSV is parsed and stored in memory

### addOrganizations()

* orgs from above are launched with factory
* they are given an ens lable based on the name above formatted to lowercase
* the deployer is granted the user admin role
* 4 authorize transfered called benificiaryRole vendorRole in every combination

### createProxies()

* Proxies are launched from proxy factory, all proxies are launched at once, then resolved one at a time (block time issue), from the resolution we can get the address of a proxy and match it to an account
* mapProxyToAddress takes the account recieved and maps proxy to eoa,
* eoa is then used going forward
* addresses and organizations authorized in wallet

### addTokens()

* token factory address grabbed from register
* org address for token grabbed from ens by label
* expiring token launched
* accounting and metadata set


### migrateUsers()

* user balances grabbed from data
* user given specified role
* tokens minted to user

### final

* all collected data stored in json in addresses.json

