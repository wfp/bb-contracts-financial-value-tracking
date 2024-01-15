# Exporting account data

## V2

### Requirements

In order to run the export, you need:
- `docker` installed
- Access to an archive node (eg `wfp-production-archive-node-1`)

### Setup

The export scripts expects there to be a Postresql database available (where it will store contract creation blocks,
contract events, on-chain transactions, ...), as well as an Archive node queryable.

To run the Postgresql database, the easiest way is via docker, with this command:

```
docker run --name bb-smartcontracts-db -e POSTGRES_PASSWORD=mysecretpassword -e POSTGRES_DB=bb-smartcontracts -p 5432:5432 -d postgres
```

To make the Archive node locally accessible, you can use this command (that will make the WS RPC server locally available):

```
ssh -L 8546:localhost:8546 wfp-production-archive-node-1
```

### Usage

There are 2 ways to run the export:
1. Via a generated snapshot file
2. Querying the archive node for data at a specific block number

The best is by generating a snapshot file, but it requires 2 more steps and at least 4GB of cache available.

#### Snapshot Export

To generate a snapshot on any node (it doesn't have to be an archive node), this command can be run:
```
parity --chain /home/parity/chainspec.json --db-path /data/chains snapshot ./wfp-production-snapshot.bin
```

This will generate in a few minutes (~20 I think) the snapshot file, and store it at the given filepath.
Note that the node must be stopped beforehand.

With this snapshot generated, the file (~500MB) should be downloaded on the local machine, via `rsync` or `scp`.

With this snapshot locally available, the export command is:
```
NODE_OPTIONS=--max_old_space_size=4096 npx ts-node scripts/exporters/v2.ts --data ./data --snapshot ./wfp-production-snapshot.bin
```

It should be noted that the first part tells NodeJS to use up to 4GB of RAM (by default it's around 2GB).
It can be set in a `.bashrc` file, or run before with `export NODE_OPTIONS=--max_old_space_size=4096`.

The `--data` option specifies a folder where the export script will create the exported data files (3 CSV files).

It should be noted that using the snapshot file means that the export script computes it self the storage keys
of where to fetch the storage data from, without calling the smartcontract and so executing any smartcontract logic.
This means that it's highly dependant on the way Solidity is storing the data on-chain, and might break if using
another Solidity version. This was tested against Solidity v0.6 and is working on the current production contracts.

#### Remote Export

If we want to export data by querying the archive node directly, this command can be used:
```
NODE_OPTIONS=--max_old_space_size=4096 npx ts-node scripts/exporters/v2.ts --data ./data --at <BLOCK_NUMBER>
```

The `BLOCK_NUMBER` value must be of an existing block number.

This will be ~100x slower than using a Snapshot file, but should require less RAM overall.

### Exported data

The export script will create 3 files in the specified `data` directory:
- `accounts.csv` listing all the accounts (`address, id, role`)
- `ledgers.csv` listing all the tokens (`id, kind, validFrom, validUntil`)
- `tokens.csv` listing all accounts' balance (for each token) (`accountAddress, accountId, tokenId, balance`)

To produce these exports, the script will:
- Fetch all the `TopUp` events from the contract (this could take ~5 minutes)
- Fetch all the `topUp` transactions (based on the previously retrieved events, this could take ~15 minutes) ; in order to retrieve the beneficiaries of the system
- Fetch all the `AddedVendor` events (~1min30) to list the system's vendors
- Fetch all the `BeneficiaryRegistered` events (~3min) to list beneficiaries' registered ID

However, the script will cache the events and transactions retrieval in DB, so subsequent runs should take less than 30 seconds each.

With all this, the script now knows the accounts and the tokens. To export the actual account ledgers (so their balance on
each token), it takes ~5 minutes to run by using the snapshot method (and ~6 hours calling the Archive node, remotely).
