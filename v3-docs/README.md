# BuildingBlocks - v3

After 2 iterations, we expect the v3 of the BuildingBlocks smart-contract system to be the latest *major* update.

One of the main goals of this update is to use as many Ethereum standards as possible, which increases the overall security of the system (those standards being well audited and widely used) as well as the simplicity of the system in general.

Useful links for (technical) context:

* OpenZeppelin smart-contracts: [https://github.com/OpenZeppelin/openzeppelin-contracts](https://github.com/OpenZeppelin/openzeppelin-contracts)

* OpenZeppelin documentation : [https://docs.openzeppelin.com/contracts/3.x/](https://docs.openzeppelin.com/contracts/3.x/)

* ENS smart-contracts: [https://github.com/ensdomains/ens](https://github.com/ensdomains/ens)

* ENS resolvers : [https://github.com/ensdomains/resolvers](https://github.com/ensdomains/resolvers)

* ENS documentation : [https://docs.ens.domains/](https://docs.ens.domains/)

# 1. Prerequisites

## AccessControl

The `AccessControl` base contract is part of the OpenZeppelin contracts set.

See [https://docs.openzeppelin.com/contracts/3.x/api/access](https://docs.openzeppelin.com/contracts/3.x/api/access)

It provides ways to restrict who can access the functions of a contract or when they can do it. AccessControl provides a general role based access control mechanism. Multiple hierarchical roles can be created and assigned each to multiple accounts.

For example, we can define a `MANAGER_ADMIN` role which will have access to most methods within the system. We can also define a `USER_ADMIN` role which only has access to methods that affect the registration of users (register/unregister users, edit their role, names, etc.).

This base contract will be used in different parts of the project to effortlessly enable restrictions for parts of the system.

# 2. Overall system architecture

The system can be divided into 4 different components:

## 1. The System Registrar

### Terminology

This is taken from this ENS docs: [https://docs.ens.domains/terminology](https://docs.ens.domains/terminology)

* *Label*: An individual component of a name, such as 'alice'.

* *Labelhash*: The keccak256 hash of an individual label.

* *Name*: An ENS identifier such as 'alice.eth'. Names may consist of multiple parts, called labels, separated by dots.

* *Namehash*: The algorithm used to process an ENS name and return a cryptographic hash uniquely identifying that name. Namehash takes a name as input and produces a *node*.

* *Node*: A cryptographic hash uniquely identifying a name.

* *Registrar*: A registrar is a contract responsible for allocating subdomains. Registrars can be configured at any level of ENS, and are pointed to by the owner field of the registry.

* *Resolver*: A resolver is a contract that maps from name to resource (eg, Ethereum account address, public key, content hash, etc). Resolvers are pointed to by the resolver field of the registry.

### Description

A single contract will be deployed on the network, and be used by all the other contracts and users of the system. This is the *System Registrar*, which implements and uses the ENS system.

![image alt text](image_0.png)

It can be seen as a dynamic registry, on which all needed information about the system will be recorded. This will include organizations, accounts, specific contracts, etc.

The *Registrar *is divided into 2 categories, called *domains*:

* Contracts

* Organizations

Each of these *domains* has exactly one *Resolver*, which is contract, extending the basic ENS resolvers already available. On each of these *Resolver*, data can be linked to one *name*: a name (*string*), an address (*address*) and some text (*string => string*).

For example, let’s look at the `wfp.org` *name*:

* The *domain* is `org` and the *label* is `wfp`

* The *Resolver* is the *Contracts Resolver*

* The `name` (in the Resolver) is set to `WFP`

* The `addr` (in the Resolver) is set to the contract address of the WFP Organization contract

### Access control

This contract will implement the `AccessControl` base-contract, with 2 defined roles:

* `ADMIN_MANAGER` : these accounts will have access to any write-methods within the contract

These methods are:

* Register/Unregister/Edit an organization ; limited to `ADMIN_MANAGER`
This should only be used to edit an organization’s contract address

* Register/Unregister/Edit a contract ; limited to `ADMIN_MANAGER`
This should only be used to edit a contract’s address (eg. `access-control`, `token-factory`)

At first, when this contract will be deployed, the sender account will initially be set as the only `ADMIN_MANAGER`. If needed, other `ADMIN_MANAGER` users can be added.

## 2. Proxy Wallets

A key component of the System, which was already present in the v2 but only used by beneficiaries, is the notion of *Proxy Wallet*.

The idea is that, instead of identifying users by an ethereum address (so the public key of a generated private key), we deploy a wallet contract on-chain for them, and use the address of this contract instead. This concept is already widely used, mainly by the concept of multisig wallets (cf. Gnosis Safe) or by smart wallet/social recovery wallets (cf. Vitalik’s post here [https://vitalik.ca/general/2021/01/11/recovery.html](https://vitalik.ca/general/2021/01/11/recovery.html)).

In our case, the contract will be very simple, holding a list of keys which has the right to call one Organization contract per set of keys. So let’s say there are 2 agencies : WFP and UNW. The user `UID_42` is registered within both agencies, with the same ID, and both agencies generated a unique key for the user. WFP generated the key `0xW01` and UNW `0xU02`.

Initially, one of the two agencies will have created a *ProxyWallet* contract for the user `UID_42`. Now, WFP will register the key `0xW01` in this *ProxyWallet* for the `wfp.org` contract, and UNW will register the `0xU02` key for the `unw.org` contract.

If the WFP system needs to send a transaction for the user, it will send a transaction to the *ProxyWallet* with the `0xW01` key, pointing to the `wfp.org` contract. The *ProxyWallet* will verify that this key is authorised to call the `wfp.org` contract, and will execute the call.

If the UNW system was to send a transaction with the `0xU02` key to the *ProxyWallet* pointing to the `wfp.org` contract, **the transaction will fail** since this key is **not** authorised to call the `wfp.org` contract, but only the `unw.org` one.

This is thus an easy way to share an account identifier across agencies, without the need for them to share the private keys. Note that this system is only useful if agencies are holding the users’ private keys for them. If each user had private access to their own private key, they would be the ones signing the transaction and not the agency, so this *ProxyWallet* wouldn’t be needed.

This can also be useful if we need to identify a group of people (eg. a family). To do so, instead of authorizing 1 key for each organization, we would authorize N keys per organization for a group of N persons, each key being the private key of 1 individual.

![image alt text](image_1.png)

## 3. Token Factory

The main component of this system will be the tokens themselves. Each organization will be able to create as many tokens as necessary, which can have different sets of rules.

The most common ones will be *Expiring Tokens*. These are tokens created with a start and end date, outside of which the token will not be valid. These parameters will be editable by any of the organization administrators.

Another token that could be used in the system would be *Perpetual Tokens*. Those tokens don’t have any expiration date, and will always be spendable.

![image alt text](image_2.png)

The *Token Factory *contract will initially be created with those 2 options to choose from, and will be registered at `token-factory.contracts` in the *System Registrar*. This could be updated by a `ADMIN_MANAGER` in the future, with a new contract with more token options

## 4. Wallet Factory

Exactly as we have a Token Factory contract, the system has a Wallet Factory one that can be used to deploy new `ProxyWallet` contract on-chain, and directly register them in the System Registrar. This is optional, but reduces the number of transactions from 2 to 1 : without using the Wallet Factory, an admin must first create a new contract on-chain, and then register it in the System Registrar. With the Wallet Factory, these 2 steps are encapsulated into 1 transaction.

## 5. Organization

Each organization will have to deploy their own *Organization* contract. An *Organization* contract will hold a list of tokens, and will orchestrate all transfers within the organization between the different users. Rules regarding who can transfer tokens to whom will be global within one *Organization* contract. For this specific reason, an organization can choose to deploy multiple contracts for different locations, if rules differ between those locations. For example, the WFP organization can deploy a *WFP - Jordan *contract and another *WFP - Bangladesh* contract, each with specific transfer rules (eg. beneficiaries can transfer to other beneficiaries in Jordan, but not in Bangladesh).

This is only useful if we want different transfer authorization rules within the same organization (eg. vendors can send tokens to other vendors only in Bangladesh but not in Jordan).

The contract is divided into several components:

### Access control

Each organization contract will implement its own *AccessControl* logic: only one role will be defined:

* `ADMIN_MANAGER`
* `ORGANIZATION_ADMIN`

When the *Organization *contract is deployed, the sender of the transaction is automatically set as an `ADMIN_MANAGER`.
Then, any `ADMIN_MANAGER` can add or remove `ORGANIZATION_ADMIN` or `ADMIN_MANAGER` accounts.

`ORGANIZATION_ADMIN` accounts have then the power on the Organization contract to execute any administrative tasks (top-up, reclaims, etc.)

### Token registry

Each *Organization* contract will hold an append-only list of tokens registered in the organization, of which users can have access to. The list is append-only, so once a token is registered, it cannot be removed. It should be noted that in case of a wrongly added token, accounts’ balances can always be set to 0 if needed.

### Transactions

The Organization contract holds a list of all transactions that was executed via this Organization.
This ensures that a transaction ID (`txid`) can only be used once per `transfer`.

## Usage

Those links should be useful to get a general understanding of the contracts’ methods and interactions:

* [OpenZeppelin AccessControl documentation](https://docs.openzeppelin.com/contracts/3.x/api/access) (implemented by SystemAccessControl)

* [OpenZeppelin ERC20 documentation](https://docs.openzeppelin.com/contracts/3.x/api/token/erc20) (implemented by BaseToken)

* [The interfaces directory](https://dev.azure.com/worldfoodprogramme/BuildingBlocks/_git/BB-Smartcontracts?path=%2Fcontracts%2Finterfaces), holding all contracts’ interfaces

* [Web3JS ENS documentation](https://web3js.readthedocs.io/en/v1.3.4/web3-eth-ens.html#eth-ens)

### 1. Deploy the System Registrar

The very first step is to deploy the SystemRegistrar contract. This is the backbone of the v3 system. It acts as a registry for all the contracts used in the system, as well as all the accounts registered.

The [constructor](https://dev.azure.com/worldfoodprogramme/BuildingBlocks/_git/BB-Smartcontracts?path=%2Fcontracts%2Fens%2FSystemRegistrar.sol&version=GBv3&line=76&lineEnd=97&lineStartColumn=1&lineEndColumn=1&lineStyle=plain&_a=contents) does not require any argument. It will deploy the TokenFactory contract, as well as the WalletFactory and the SystemAccessControl ones. It also creates all the necessary resolvers for the 3 predefined domains (contracts, org and accounts).

With this contract, there are a few important public view methods available:

* `accessControl() returns (address)`

This method returns the address of the current SystemAccessControl control, which manages the roles for the system (admin-manager and user-admin).

* `tokenFactory() returns (address)`

This method returns the address of the current TokenFactory contract, which can be used to deploy and register new tokens.

* `walletFactory() returns (address)`

This method returns the address of the current WalletFactory contract, which can be used to deploy and register new proxy-wallets.

As this contract implements (some of) the ENS interface, it can directly be used in libraries such as Ethers or Web3JS to get information about currently registered contracts/accounts. For example, with Web3JS :

```
await web3.eth.ens.getAddress("token-factory.contracts");
```

will return the address of the TokenFactory contract.

See [here](https://dev.azure.com/worldfoodprogramme/BuildingBlocks/_git/BB-Smartcontracts?path=%2Fscripts%2FensDemo%2Fdemo-ens-integration.ts) for an example of a small Typescript script.

There are 2 main *write* methods: registerOrganization and registerContract which names are self-explanatory.

### 2. Add a new Organization

The first action on this contract should be to register a new Organization. To do so, an administrator of the Organization should deploy a new `Organization` contract, and communicate to a `ADMIN_MANAGER` the new contract address, as well as the *label* with which it should be registered (eg. `wfp`), and one or multiple accounts that will be used by the Organization as user administrators.

The only argument of the Organization contract’s constructor is the SystemRegistrar address.

With this information, the `ADMIN_MANAGER` will register the new contract under the given label (eg. `wfp.org`), and in subsequent transactions add as many `USER_ADMIN` as requested.

![image alt text](image_3.png)

The registerOrganization method will be used in the SystemRegitrar contract and the grantRole(bytes32 role, address account) method in the SystemAccessControl contract.

### 3. Create a new User

[TO BE COMPLETED BY JESSE]

### 4. Top-up accounts

In order to top-up accounts, an organization administrator must first create a token contract. There are 2 choices : ExpiringToken for tokens with a validity date, or PerpetualToken.

Those 2 methods are available on the TokenFactory contract:

```
function newExpiringToken(
    bytes32 tokenId,
    string calldata name,
    string calldata symbol,
    uint8 decimals,
    address organization,
    uint256 validFrom,
    uint256 validUntil
)

function newPerpetualToken(
    bytes32 tokenId,
    string calldata name,
    string calldata symbol,
    uint8 decimals,
    address organization
)
```

Calling one of these methods will create a new token contract, and register it in the specified organization contract with the given tokenId. These methods can only be called by an ORG_ADMIN for the specified organization.

When the token is created, the caller can find at which address it was created from:

* The emitted transaction event ExpiringTokenCreated or PerpetualTokenCreated

* Or, more easily, by calling:

    * `function getTokenById(bytes32 tokenId) returns (address token)`

The second method will return the address of the token.

With this token address, an organization admin can now call on the Organization contract:

```
function mint(
    address[] memory tokens,
    address[] memory accounts,
    uint256[] memory values
)
```


This will mint (create) new tokens for the specified accounts, with the specified values (the accounts and values array must thus have the same length).

### 5. Transfer tokens

In order to transfer tokens, the sender will have to call the `transfer` method in the Organization contract, whether directly, or through the WalletProxy.

```
function transfer(
    bytes32 txid,
    address to,
    address[] calldata tokens,
    uint256[] calldata amounts
)
```

The given `txid` should be a unique identifier for this transaction (it could be randomly generated for example).

The smart-contract will also check that the transfer is actually authorized. For the two accounts (`from` and `to`), it will fetch the role from the Organization, and check that transfers from `fromRole` to `toRole` are authorized. This is stored in this data structure:

```
mapping(bytes32 => mapping(bytes32 => bool)) private _authorizedTransfers;
```

Those methods are available to modify this authorization:

```
// Only admin can call those methods
function authorizeTransfer(bytes32 fromRole, bytes32 toRole);
function revokeTransfer(bytes32 fromRole, bytes32 toRole);

// Method to query whether a transfer is authorized
function isTransferAuthorized(bytes32 fromRole, bytes32 toRole) returns (bool)
```

Some transaction data will be stored in the Organization contract:

```
struct Transaction {
    // Hash of `from | to` that *must* be checked when operating on this
    // transaction
    bytes32 accountsHashCheck;
}
```

The `accountsHashCheck` field is storing the hash of `sender | recipient` to save storage (and thus reduce gas) ; and is used in adjustments to check that the adjustment is between the 2 accounts of the initial transaction. There’s no real need to store the sender and recipient separately, since this can easily be retrieved off-chain (looking at the transaction arguments, or at the emitted events).

### 6. Adjust a transfer

An adjustment can be made to a previously executed transaction. This method should be called:

```
function adjust(
    bytes32 txid,
    address from,
    address to,
    address[] calldata tokens,
    int256[] calldata amounts
)
```

The `txid` must correspond to a previously sent transaction, and the `from` and `to` accounts should be the same ones as used for the initial transaction.

The `amounts` list is of type `int1256`, which are signed-integers. This means that values can be negative or positive:

* A positive integer will be used to send more tokens from the initial sender to the initial recipient

* A negative integer will be used to send tokens back from the initial recipient to the initial sender

The `adjustments` field will be updated accordingly in the `Transaction` data structure.

### 7. Convert tokens

An organization administrator can use the `swap` method in order to convert tokens for a specified user. In practice, this will burn tokens in one contract, and mint some in another contract.

```
function swap(
    address account,
    address tokenFrom,
    address tokenTo,
    uint256 amountFrom,
    uint256 amountTo
)
```

### 8. Reclaim tokens

Organization administrators can reclaim tokens for an account, in the same way they can top-up accounts. The method is :

```
function burn(
    address[] memory tokens,
    address[] memory accounts[],
    uint256[] memory values
)
```

This will thus remove tokens from the `account` balance for the given `tokens`.

### 9. Accounting

Last but not least, accounting data is stored in each of the Token contracts, that should reflect the past actions that occurred.

It can be divided into 2 categories

#### 1. Global Accounting

This is the most straightforward data. It is represented by this data structure:

```
struct GlobalAccounting {
    uint256 minted;
    uint256 burned;
}

function globalAccounting() returns (uint256 minted, uint256 burned);
```


It is also really easy to understand:

* `minted` value is increased whenever new tokens are minted

* `burned` value is increased whenever tokens are burned

It should be noted that there is also the `totalSupply() returns (uint256)` method available, which should always satisfy: `totalSupply = totalMinted - totalBurned`.

#### 2. Role Accounting

This part is more tricky. This accounting data is stored separately for each role (denominated by a `bytes32` value). This is the data structure:

```
struct RoleAccounting {
    uint256 minted;
    uint256 burned;
    uint256 spendIn;
    uint256 spendOut;
    uint256 adjustIn;
    uint256 adjustOut;
}

function roleAccounting(bytes32 role)
    returns (
   	 uint256 minted,
   	 uint256 burned,
   	 uint256 spendIn,
   	 uint256 spendOut,
   	 uint256 adjustIn,
   	 uint256 adjustOut
    );
```

This accounting data is updated, for each role, whenever there is a mint, burn, spend or adjustment.

For example, the transaction `adjust(from, to, amount)` will update:

* `roleAccounting[fromRole].adjustOut += amount`

* `roleAccounting[toRole].adjustIn += amount`

Let’s take an example, with only 2 accounts, 1 beneficiary (B) and 1 vendor (V)

1. 42 tokens are **minted** to the beneficiary account

<table>
  <tr>
    <td></td>
    <td>Beneficiaries</td>
    <td>Vendors</td>
  </tr>
  <tr>
    <td>Minted</td>
    <td>42</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Burned</td>
    <td>0</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Spend In</td>
    <td>0</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Spend Out</td>
    <td>0</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Adjust In</td>
    <td>0</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Adjust Out</td>
    <td>0</td>
    <td>0</td>
  </tr>
</table>


2. The beneficiary B sends 8 tokens to the vendor V ; transaction #01 (TX01)

<table>
  <tr>
    <td></td>
    <td>Beneficiaries</td>
    <td>Vendors</td>
  </tr>
  <tr>
    <td>Minted</td>
    <td>42</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Burned</td>
    <td>0</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Spend In</td>
    <td>0</td>
    <td>8</td>
  </tr>
  <tr>
    <td>Spend Out</td>
    <td>8</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Adjust In</td>
    <td>0</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Adjust Out</td>
    <td>0</td>
    <td>0</td>
  </tr>
</table>


3. The TX01 is adjusted of +3 (so from B to V)

<table>
  <tr>
    <td></td>
    <td>Beneficiaries</td>
    <td>Vendors</td>
  </tr>
  <tr>
    <td>Minted</td>
    <td>42</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Burned</td>
    <td>0</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Spend In</td>
    <td>0</td>
    <td>8</td>
  </tr>
  <tr>
    <td>Spend Out</td>
    <td>8</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Adjust In</td>
    <td>0</td>
    <td>3</td>
  </tr>
  <tr>
    <td>Adjust Out</td>
    <td>3</td>
    <td>0</td>
  </tr>
</table>


4. The TX01 is adjusted of -2 (so from V to B)

<table>
  <tr>
    <td></td>
    <td>Beneficiaries</td>
    <td>Vendors</td>
  </tr>
  <tr>
    <td>Minted</td>
    <td>42</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Burned</td>
    <td>0</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Spend In</td>
    <td>0</td>
    <td>8</td>
  </tr>
  <tr>
    <td>Spend Out</td>
    <td>8</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Adjust In</td>
    <td>2</td>
    <td>3</td>
  </tr>
  <tr>
    <td>Adjust Out</td>
    <td>3</td>
    <td>2</td>
  </tr>
</table>


5. The vendor V reclaims 4 tokens

<table>
  <tr>
    <td></td>
    <td>Beneficiaries</td>
    <td>Vendors</td>
  </tr>
  <tr>
    <td>Minted</td>
    <td>42</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Burned</td>
    <td>0</td>
    <td>4</td>
  </tr>
  <tr>
    <td>Spend In</td>
    <td>0</td>
    <td>8</td>
  </tr>
  <tr>
    <td>Spend Out</td>
    <td>8</td>
    <td>0</td>
  </tr>
  <tr>
    <td>Adjust In</td>
    <td>2</td>
    <td>3</td>
  </tr>
  <tr>
    <td>Adjust Out</td>
    <td>3</td>
    <td>2</td>
  </tr>
</table>


At any point in time, the balance of the whole role can be computed as:

```
balance(role)
	= in(role) - out(role)
	= ( minted(role) + spendIn(role) + adjustIn(role) )
		* ( burned(role) + spendOut(role) + adjustOut(role) )
```

This gives us the most flexibility regarding which data can be presented on a UI.

