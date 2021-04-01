import * as ethers from "ethers";
import path from "path";
import fs from "fs-extra";
import { Connection } from "typeorm";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";

import { IBuildingBlocksV2, IBuildingBlocksV2__factory, IWorldV2, IWorldV2__factory } from "../../typechain";
import { getDbConnection } from "../db";
import { ChainTransaction } from "../entity/ChainTransaction";
import { ContractCall } from "../entity/ContractCall";
import { ContractEvent } from "../entity/ContractEvent";
import { readSnapshot, StateStorage } from "../read-snapshot";
import { asyncBatch, chunk, getProgressBar } from "../utils";
import { V2AccountInfo, V2BeneficiaryInfo, V2TokenInfo } from "./v2-types";
import { V2SnapshotExporter } from "./v2-from-snapshot";
import { AccountInfo, AccountRole, OrganizationData, TokenInfo } from "../data-types";
import { writeOrganizationData } from "./writer";

interface JsonBigNumber {
	hex: string;
	type: "BigNumber";
}

type TopUpInput = [
	// accounts
	string[],
	// amounts
	JsonBigNumber[],
	// tokenId
	string,
	// validFrom
	JsonBigNumber,
	// validUntil
	JsonBigNumber,
	// clusterId
	string,
	// metadata
	string,
];

type AccountClustersResult = [string[], ethers.BigNumber[], ethers.BigNumber[]] & {
	clusterIds: string[];
	clusterBalances: ethers.BigNumber[];
	clusterVersions: ethers.BigNumber[];
};

interface ExportV2ConstructorParams {
	bbv2: IBuildingBlocksV2;
	world: IWorldV2;

	exportBlockNumber: number;
	stateStorage: StateStorage | null;
}

interface ExportV2BaseOptions {
	// Address of the BuildingBlocksV2 contract
	bbv2: string;
	// Address of the World contract
	world: string;
}

/**
 * Exporting data from a generated Parity snapshot, at the given filepath
 */
interface ExportV2SnapshotOption extends ExportV2BaseOptions {
	kind: "snapshot";
	snapshotFilepath: string;
}

/**
 * Exporting data from an archive remote node, at the given block-number
 */
interface ExportV2RemoteOption extends ExportV2BaseOptions {
	kind: "remote";
	blockNumber: number;
}

type ExportV2Options = ExportV2SnapshotOption | ExportV2RemoteOption;

class ExporterV2 {
	db: Connection;
	provider: ethers.providers.Provider;

	bbv2: IBuildingBlocksV2;
	world: IWorldV2;

	exportBlockNumber: number;
	stateStorage: StateStorage | null;

	constructor(db: Connection, provider: ethers.providers.Provider, params: ExportV2ConstructorParams) {
		this.db = db;
		this.provider = provider;

		this.bbv2 = params.bbv2;
		this.world = params.world;
		this.exportBlockNumber = params.exportBlockNumber;
		this.stateStorage = params.stateStorage;
	}

	static async new(db: Connection, provider: ethers.providers.Provider, options: ExportV2Options) {
		const bbv2 = IBuildingBlocksV2__factory.connect(options.bbv2, provider);
		const world = IWorldV2__factory.connect(options.world, provider);

		let exportBlockNumber: number;
		let stateStorage: StateStorage | null = null;
		if (options.kind === "snapshot") {
			const snapshotFilepath = path.resolve(options.snapshotFilepath);
			try {
				fs.statSync(snapshotFilepath);
			} catch (error) {
				if (error.code === "ENOENT") {
					throw new Error(`Failed to open snapshot file at ${snapshotFilepath}`);
				}
				throw new Error(`Failed to open snapshot file: ${error.message}`);
			}

			const { state, manifest } = await readSnapshot(snapshotFilepath, bbv2.address);
			exportBlockNumber = manifest.blockNumber;
			stateStorage = state;
		} else {
			exportBlockNumber = options.blockNumber;
		}

		const latestBlockNumber = await provider.getBlockNumber();
		if (exportBlockNumber > latestBlockNumber) {
			throw new Error(`Invalid export block-number: higher than current ${latestBlockNumber}`);
		}

		const params: ExportV2ConstructorParams = {
			bbv2,
			world,
			exportBlockNumber,
			stateStorage,
		};

		return new ExporterV2(db, provider, params);
	}

	async run() {
		console.log(`> Exporting data at ${this.exportBlockNumber}`);

		const { beneficiaries, tokens } = await this.fetchTopupData();
		const vendors = await this.fetchVendors();

		const tokenData = await this.fetchTokenData([...tokens.values()].map((t) => t.clusterId));
		const tokenIds = new Set([...tokens.values()].map((tok) => tok.tokenId));

		const vendorAccounts: V2AccountInfo[] = [...vendors.values()].map((vendor) => ({
			address: vendor,
			role: AccountRole.Vendor,
			tokenIds: tokenIds,
		}));

		const benefAccounts: V2AccountInfo[] = [...beneficiaries.values()].map((benef) => ({
			...benef,
			role: AccountRole.Beneficiary,
		}));

		const allAccounts = [...vendorAccounts, ...benefAccounts];
		let accountLedgers: Map<string, Map<string, number>>;
		if (this.stateStorage) {
			console.log(`> Fetching ${allAccounts.length.toLocaleString()} accounts' ledgers from Snapshot...`);
			accountLedgers = this.fetchLedgersFromSnapshot(allAccounts, this.stateStorage);
		} else {
			console.log(`> Fetching ${allAccounts.length.toLocaleString()} accounts' ledgers from Remote Node...`);
			accountLedgers = await this.fetchLedgersRemotely(allAccounts);
		}

		const accountInfos: AccountInfo[] = allAccounts.map(
			(acc): AccountInfo => ({
				address: acc.address,
				ledger: accountLedgers.get(acc.address) || new Map<string, number>(),
				id: ethers.utils.keccak256(acc.address),
				role: acc.role,
			}),
		);
		const tokenInfos: TokenInfo[] = [...tokens.values()].map(
			(tok): TokenInfo => {
				const tokData = tokenData.get(tok.clusterId);

				return {
					id: tok.clusterId,
					symbol: tok.tokenId,
					validity: tokData
						? {
								validFrom: tokData.validFrom,
								validUntil: tokData.validUntil,
						  }
						: undefined,
				};
			},
		);

		const organizationData: OrganizationData = {
			tokens: tokenInfos,
			accounts: accountInfos,
		};
		return organizationData;
	}

	async fetchLedgersRemotely(accounts: V2AccountInfo[]) {
		const ledgers = new Map<string, Map<string, number>>();
		await asyncBatch(
			accounts,
			async (acc) => {
				const accLedger = await this.fetchAccountLedger(acc.address, acc.tokenIds);
				ledgers.set(acc.address, accLedger);
			},
			{
				progress: true,
				concurrency: 25,
			},
		);
		return ledgers;
	}

	fetchLedgersFromSnapshot(accounts: V2AccountInfo[], state: StateStorage) {
		const progressBar = getProgressBar(accounts.length);
		const ledgers = new Map<string, Map<string, number>>();
		for (const account of accounts) {
			const accData = V2SnapshotExporter.fetchAccount(account.address, state, account.tokenIds);
			ledgers.set(account.address, accData.ledger);
			progressBar.tick();
		}
		return ledgers;
	}

	async fetchVendors() {
		console.log(`> Fetching AddedVendor data...`);
		const searchTopics = this.bbv2.filters.AddedVendor(null).topics as [string];
		const events = await ContractEvent.findAll(this.db, this.provider, this.bbv2.address, searchTopics);

		const vendors = new Set(
			events.map((log) => {
				const decodedLog = this.bbv2.interface.decodeEventLog("AddedVendor", log.data, log.topics);
				return decodedLog[0] as string;
			}),
		);
		console.log(`  Found ${events.length.toLocaleString()} AddedVendor events and ${vendors.size} added vendors`);

		await asyncBatch([...vendors.values()], async (vendorAcc) => {
			const calldata = this.bbv2.interface.encodeFunctionData("isVendor", [vendorAcc]);
			const callResult = await ContractCall.call(
				this.db,
				this.provider,
				this.bbv2.address,
				calldata,
				this.exportBlockNumber,
			);
			const isVendor = (this.bbv2.interface.decodeFunctionResult("isVendor", callResult) as [boolean])[0];
			if (!isVendor) {
				vendors.delete(vendorAcc);
			}
		});
		console.log(`  Found ${vendors.size} current vendors`);
		console.log("");

		return vendors;
	}

	async fetchTopupData() {
		console.log(`> Fetching TopUp data...`);
		const searchTopics = this.bbv2.filters.TopUp(null, null).topics as [string];
		const events = await ContractEvent.findAll(this.db, this.provider, this.bbv2.address, searchTopics);
		console.log(`  Found ${events.length.toLocaleString()} TopUp events\n`);

		const topUpTxHashes = new Set(events.map((e) => e.transactionHash));
		const topUpTxs = await ChainTransaction.findAll(this.db, this.provider, topUpTxHashes, this.bbv2.interface);

		const beneficiaries = new Map<string, V2BeneficiaryInfo>();
		const tokens = new Map<string, V2TokenInfo>();

		for (const tx of topUpTxs.values()) {
			const input = tx.decodedInput as TopUpInput;
			const accounts = input[0];
			const tokenId = input[2];
			const clusterId = input[5];
			const metadata = input[6];

			for (const acc of accounts) {
				const curBenefInfo = beneficiaries.get(acc);

				if (!curBenefInfo) {
					beneficiaries.set(acc, { address: acc, tokenIds: new Set([tokenId]) });
				} else {
					if (!curBenefInfo.tokenIds.has(tokenId)) {
						curBenefInfo.tokenIds.add(tokenId);
						beneficiaries.set(acc, curBenefInfo);
					}
				}
			}
			const curToken = tokens.get(clusterId);
			if (!curToken) {
				tokens.set(clusterId, {
					clusterId: clusterId,
					tokenId: tokenId,
					metadata: metadata,
				});
			} else {
				if (curToken.tokenId !== tokenId) {
					throw new Error(`Found category ID with multiple token IDs: ${clusterId} @ ${tokenId}`);
				}
			}
		}
		console.log(
			`  Found ${beneficiaries.size.toLocaleString()} beneficiaries and ${tokens.size.toLocaleString()} tokens`,
		);
		console.log("");

		return { beneficiaries, tokens };
	}

	async fetchAccountLedger(account: string, tokenIds: Set<string>) {
		// Maximum number of clusters for a given token ID
		const maxLen = ethers.BigNumber.from(1).shl(128);
		// Ledger from cluster ID to current balance
		const accountLedger = new Map<string, number>();
		await Promise.all(
			[...tokenIds.values()].map(async (tokenId) => {
				const input = this.bbv2.interface.encodeFunctionData("getAccountClusters", [
					account,
					tokenId,
					0,
					maxLen,
				]);
				const result = await ContractCall.call(
					this.db,
					this.provider,
					this.bbv2.address,
					input,
					this.exportBlockNumber,
				);
				const accountClusters = this.bbv2.interface.decodeFunctionResult(
					"getAccountClusters",
					result,
				) as AccountClustersResult;

				for (const [idx, clusterId] of accountClusters.clusterIds.entries()) {
					const balance = accountClusters.clusterBalances[idx].toNumber();
					if (balance > 0) {
						accountLedger.set(clusterId, balance);
					}
				}
			}),
		);

		return accountLedger;
	}

	async fetchTokenData(clusterIds: string[]) {
		console.log(`> Fetching ${clusterIds.length} tokens data`);
		const clusters = new Map<
			string,
			{
				validFrom: number;
				validUntil: number;
				metadata: string;
			}
		>();
		await asyncBatch(
			chunk(clusterIds, 50),
			async (batchClusterIds) => {
				const clustersData = await this.bbv2.getTokenClusters(batchClusterIds, {
					blockTag: this.exportBlockNumber,
				});
				for (const [i, metadata] of clustersData.metadata.entries()) {
					clusters.set(batchClusterIds[i], {
						metadata,
						validFrom: clustersData.validFrom[i].toNumber(),
						validUntil: clustersData.validUntil[i].toNumber(),
					});
				}
			},
			{ concurrency: 5, progress: true },
		);
		console.log(`  Done\n`);
		return clusters;
	}

	/**
	 * Returns a Registry in the form of a Map proxyWalletAddress => registeredId
	 */
	async fetchRegistryData(): Promise<Map<string, string>> {
		console.log(`> Fetching BeneficiaryRegistered data...`);
		const searchTopics = this.world.filters.BeneficiaryRegistered(null, null).topics as [string];
		const events = await ContractEvent.findAll(this.db, this.provider, this.world.address, searchTopics);
		console.log(`  Found ${events.length.toLocaleString()} BeneficiaryRegistered events`);

		const registry = new Map<string, string>();
		for (const log of events) {
			const decodedLog = this.world.interface.decodeEventLog("BeneficiaryRegistered", log.data, log.topics) as [
				string,
				string,
			] & {
				beneficiaryId: string;
				proxy: string;
			};

			registry.set(decodedLog.proxy, decodedLog.beneficiaryId);
		}
		console.log(`  Found ${registry.size.toLocaleString()} registered beneficiaries`);
		console.log("");

		return registry;
	}
}

/**
 * Exporting data for V2 is done in several ways (mix of event fetching + calling the contract).
 * All the calls to the contract are made against a specific block, and thus must be called on an Archive Node.
 * This is done to ensure that the data doesn't get updated during the export.
 * 		- The beneficiaries (several 100Ks) are fetched by fetching the TopUp event from the BBv2 contract
 *        and decoded the input data. A list of beneficiaries is given as a parameter, and this will be used to
 *        compute the list of beneficiaries
 * 		- To get the vendors, we are fetching the AddedVendor events and then calling the contract to see if they are
 * 		  still vendors.
 * 		- We fetch the `BeneficiaryRegistered` from the World contract to find out the registered ID for each beneficiary
 * 		  proxy wallet.
 * 		- The tokens (tokenID + clusterID) is directly parsed from the `topUp` calls arguments
 * 		- The Ledger data (balances for each cluster) is fetched by calling the contract directly.
 *
 * TODO:
 * 		- [ ] Fetch the tokens validity dates
 * 		- [ ] (Opt.) Cache values at specific block ; eg. the list of vendors/benefs/etc.
 * 		- [x] Export the list of tokens (CSV w/ ID, validity date, generated name + symbol ?)
 * 		- [x] Export the list of accounts (address, is a contract boolean, registered ID if any, role)
 * 		- [x] Export the ledgers (CSV with address, token ID (which here is the cluster ID), balance)
 * 		- [ ] Make the whole script configurable (contract addresses, export block, etc.)
 */
async function main() {
	const args = yargs(hideBin(process.argv))
		.option("data", {
			alias: "d",
			type: "string",
			description: "Path of the data directory",
			demandOption: true,
		})
		.option("snapshot", {
			alias: "s",
			type: "string",
			description: "Path to the snapshot file",
			demandOption: false,
		})
		.option("at", {
			type: "number",
			description: "Block number to export the data at",
			demandOption: false,
		})
		.check((args) => {
			if (args.at && args.snapshot) {
				throw new Error(`Please select --snapshot or --at (not both)`);
			}
			if (!args.at && !args.snapshot) {
				throw new Error(`Please select --snapshot or --at`);
			}
			return true;
		}).argv;

	const dataDirpath = path.resolve(args.data);
	await fs.ensureDir(dataDirpath);
	console.log(`> Writting data to ${dataDirpath}`);

	const provider = new ethers.providers.WebSocketProvider("ws://localhost:8546");
	const db = await getDbConnection(provider);

	const BBV2_CONTRACT_ADDRESS = "0x7E8191c591f32bf4B0a06f65cc64F4138AbC1c94";
	//  Only used for the BeneficiaryRegistry
	const WORLD_CONTRACT_ADDRESS = "0x4Aa3566377b44BDC4aAF01ead2B499A8e55A0c27";

	const exporterBaseOptions: ExportV2BaseOptions = {
		world: WORLD_CONTRACT_ADDRESS,
		bbv2: BBV2_CONTRACT_ADDRESS,
	};
	const exporterParams: ExportV2Options = args.snapshot
		? {
				...exporterBaseOptions,
				kind: "snapshot",
				snapshotFilepath: path.resolve(args.snapshot),
		  }
		: {
				...exporterBaseOptions,
				kind: "remote",
				blockNumber: args.at as number,
		  };
	const exporter = await ExporterV2.new(db, provider, exporterParams);
	const orgData = await exporter.run();

	await writeOrganizationData(dataDirpath, orgData);

	await db.close();
	provider.destroy();
}

main().catch((error) => {
	console.error(`[ERROR] ${error.message}`);
	process.exit(1);
});
