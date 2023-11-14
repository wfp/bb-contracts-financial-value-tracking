# Building-Blocks-Phase-3

## Overview

This sub-directory contains all the code related to the smart-contracts of the BuildingBlocks
project.

Current version is _v2_, and all contracts are in the `contracts/v2` directory.
Some auto-generated documentation can be seen in the `docs` directory.

As we are using a PoA system, we figured that using a Dispatcher for contract upgrades was
not needed, and thus all data migration that might happen will be handled by import and export
scripts.

For a more in-depth explaination of how the smart-contracts work, see the `V2.md` document.

## Setup

Install the dependencies:
```bash
npm install
```

## Building

To build the contracts, as well as docs and types (Typescript):

```bash
npm run build
```

The contracts will be built in the `build` directory. It contains the ABI and
bytecode for each contracts.

The auto-generated documentation, build with [solidity-docgen](https://github.com/OpenZeppelin/solidity-docgen),
can be found in the `docs/v2` directory.

Types for Typescript are auto-generated, to be used with _Truffle_ or _Web3_. They can
be found in the `types` directory.


## Testing

### Unit-tests

To run all the unit tests:

```bash
npm test
```

This will run a test node and run unit tests against it, recording some gas usages during
the process, and printing them in a table at the end.


### Coverage

The run tests recording their coverage, run:
```bash
npm run coverage
```

This will generate a coverage report in the `coverage` directory, in HTML files (see `coverage/index.html`),
which are not commited.

It will also generate a `coverage.txt` file, which summarize the results, and can be accessed here.


### Linting

To run linting:

```bash
npm run lint
```

This will lint the smart-contracts with [EthLint](https://github.com/duaraghav8/Ethlint), as welll
as the Typescript files through _eslint_ and the Typescript compiler.


### Slither

Make sure _Sliter_ is already setup (see [here](https://github.com/crytic/slither)).

To analyze the contracts, and run an analysis of the modifiers, you can run:
```bash
./scripts/slither.sh
```

The first part of the script will run Slither on the contracts with the default detectors and
print out warnings and errors.

The second part will check the contract methods' modifiers, against some manually crafted lists
of functions that should or shouldn't have specific modifiers.

As the lists are mostly manually constructed, this is prone the breakage, and should be
updated regularly.


### Echidna

There is an [Echidna](https://github.com/crytic/echidna/) test contract set-up,
that will try to emulate worflows, such as top-ups, transfers, reset, clean-ups,
etc.

The test contract is called `BuildingBlocksV2_ETest.d.ts`.

Ensure that `echidna` is installed and available, and run:

```bash
./scripts/echidna.sh
```

This might take some time to run, as it is trying as many combination of transactions to tirgger
an error.


## Benchmarks

There are a couple of benchmarking scripts included. They try to benchmark some specific methods
to figure out what the gas usage will be, depending on some paramaters. For some benchmarks, there
are too many dependant parameters for these to be accurate, but it should give an overall overview
of the gas usages.

To run the benchmarks, `parity-ethereum` should be installed, then run:
```bash
./scripts/run-benchmarks.sh
```

This will run the benchmarks for single methods, and then the full benchmark, simulating
a few weeks of transactions.

Most of the parameters (number of weeks, vendors, etc.) can be tweaked from this file: `scripts/benchmarks/config.ts`.

Running the benchmarks will create a new directory with stats exported, for later analysis. The path of this directory
is set in the `config.ts` mentioned above, which by default is `/tmp/bb-data/stats`. Some statistics per method are printed,
as well as gas usage over time computed from the full-benchmark, as CSV files.

## Import/Export

All the data migration scripts are contained in the `scripts/migrations` directory. The idea here, is that for
each (non-compatible) versions of the contracts (so far, only 2), there should be a script to export the data,
and another one to import data. Having this for every versions enables data-migration between versions, as well
as an easy way to back-up data, in case of a new contract (but same version) being deployed.

All the data are by default saved in the `migration-data` directory.
The `params.json` file contains the list of autorities, vendors and beneficiaries, as well
as the list of tokens. To have a better idea of the format, check the generated file from the
_Generate test data_ section.

### Generate test data

In order to test the import/export and contract methods, one can generate random test data.
To do so, run:

```bash
ts-node scripts/migrations/generate-test.ts
```

This generates the `params.json` file with the configured number of beneficiaries, vendors and
authorities.
It also generate accounts data in the `generated-{DATE}` folder (`DATE` being the current date-time).

### Deploying contracts without Migration

Follow this [README](./scripts/deployment/README.md).

### Deploying contracts with Migration

In order to import data, the contracts must initially be deployed.

First, one must have a private key available to sign transactions. If not already available, or for
testing, one can be generated here https://iancoleman.io/bip39/.

The content of the private key must be in the first line of a file, and can be whether the hex-encoded private
key, or a mnemonic phrase. The filepath of the key must then be added to one of the `.env` files (eg. `.env.dev`
for local testing). By default, the private key should be in `/tmp/wfp-owner`.

To deploy the contracts, with a local node running, run the following command:
```bash
NODE_ENV=dev ts-node scripts/migrations/v1/deploy.ts
NODE_ENV=dev ts-node scripts/migrations/v2/deploy.ts
```

Where `NODE_ENV` is one of `wfp_staging, wfp_prod, dev` (corresponding to the `.env` file).

This will output the new contracts addresses, which can be added to the corresponding `.env` file.


### Importing data

When the `.env` file is setup, to import data, just run:
```bash
NODE_ENV=[...] ts-node scripts/migrations/v1/import.ts
```
Note that here the script is importing data into the `v1` contract, but other versions can be used.

The script will list all the currently available backups (including the generated test data, if available),
and once the correct data set selected, will import all the data on chain, here in the V1 contract.

For the V2 contract, this will also register the beneficiaries and create their Beneficiary Proxy contracts
if not already available.

### Exporting the data

To export data, just run:
```bash
NODE_ENV=[...] ts-node scripts/migrations/v1/export.ts
```

Here, this will export the data from the `v1` contract, but the same script exists for the `v2`.

This will create a new directory in `migration-data` with the name `exported-{DATE}`.


### Update validity

There is script available to update the validity of a given set of tokens, at `scripts/migrations/v2/update_validity.ts`.
This can be used as such:
```bash
NODE_ENV=[...] ts-node scripts/migrations/v2/update_validity.ts <DATA_FILEPATH>
```

Where `DATA_FILEPATH` is the path of a file containing a JSON-encoded array of tokens, as such:
```typescript
interface ClusterData {
    token: string;
    cluster: string;
    valid_from: string;
    valid_until: string;
}
```

For example:
```JSON
[
    {
        "token": "CASH",
        "cluster": "0x12...34",
        "valid_from": "2020-05-08T17:35:15.774Z",
        "valid_until": "2020-06-08T17:35:15.774Z",
    }
]
```

Running this script will update the given tokens with the given validity dates.

### Misc

It is quite easy to write any script that is required. One can have a look at `scripts/migrations/v2/misc.ts` which
contains a couple of one-shot scripts that were run to gather different kind of information.

## BuildingBlocks Client

In order to facilitate the writting of the above-mentioned scripts, a small Typescript client has been written,
in the `bb-client` directory.

This client makes it easy to query the state of the V2 contract, eg. the list of tokens, while implementing
an efficient caching mechanism, based on the accounts and clusters version numbers.

It can be used as such:
```typescript
import { BuildingBlocksClient, BuildingBlocksClientConfig } from "bb-client";
import { FileDb, MemoryDb } from "bb-client/db";

const bb_db = new FileDb("/tmp/bb-tmp-data");
// Also available
// const mem_bb_db = new MemoryDb();

const bb_config: BuildingBlocksClientConfig = {
    building_blocks_address: bb_contract.options.address,
    world_contract_address: world_contract.options.address,
    web3: Config.web3,
};

const bb_client = new BuildingBlocksClient(bb_config, bb_db);
```

The caching is done by saving some data into a Db, which for now can be whether files (JSON files) or
in memory (which should be OK for small scripts).

Have a look at the `bb-client/index.ts` file for the available methods.
