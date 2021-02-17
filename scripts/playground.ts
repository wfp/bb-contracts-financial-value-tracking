import { AbiItem } from "web3-utils";
import Web3EthAbi from "web3-eth-abi";

import config from "./config";
import { getDbConnection } from "./db";
import { ChainTransaction } from "./entity/ChainTransaction";
import { ContractCreation } from "./entity/ContractCreation";
import { ContractEvent } from "./entity/ContractEvent";
import { async_batch, get_progress_bar } from "./utils";

const AbiCoder = (Web3EthAbi as unknown) as Web3EthAbi.AbiCoder;

interface TopupInput {
	accounts: string[];
	amounts: string[];
	token_id: string;
	valid_from: string;
	valid_until: string;
	cluster_id: string;
	metadata: string;
}

const WORLD_CONTRACT = "0x8ce21fD88133Aa98551DF35ca3B7F460AaB993F9";
const BBV2_CONTRACT = "0xb1d8A5130a1F6B6878b6942bEfcDB4004248b5C4";

function analyzeEvents(events: ContractEvent[], abi: AbiItem[]) {
	// Mapping from event signature (topic0) to event name
	const eventNames = new Map(
		abi
			.filter((item) => item.type === "event")
			.map((item) => [AbiCoder.encodeEventSignature(item), item.name || ""]),
	);

	const eventsCounter = new Map<string, number>();
	for (const event of events) {
		eventsCounter.set(event.topics[0], (eventsCounter.get(event.topics[0]) || 0) + 1);
	}

	for (const [evSign, evCount] of eventsCounter) {
		const evName = eventNames.get(evSign) || "N-A";
		console.log(`\t${evCount.toLocaleString()} "${evName}" events`);
	}
}

async function main() {
	const web3 = config.web3;
	const db = await getDbConnection(web3);

	const latestBlock = await web3.eth.getBlock("latest");
	console.log(`> Block number: ${latestBlock.number.toLocaleString()}`);

	// console.log("> Fetching all World contract events...");
	// analyzeEvents(await ContractEvent.findAll(db, web3, WORLD_CONTRACT, []), config.WorldContract.abi);
	// console.log("");

	// console.log("> Fetching all BuildingBlocksV2 contract events...");
	// await ContractEvent.findAll(db, web3, BBV2_CONTRACT, []);
	// console.log("");

	const benefAbiItem = config.WorldContract.abi.find(
		(item) => item.name === "BeneficiaryRegistered" && item.type === "event",
	);
	if (!benefAbiItem) {
		throw new Error(`Failed to find TopUp event`);
	}
	const benefRegEvents = await ContractEvent.findAll(db, web3, WORLD_CONTRACT, [
		web3.eth.abi.encodeEventSignature(benefAbiItem),
	]);
	console.log(`> Found ${benefRegEvents.length} BeneficiaryRegistered events`);
	for (const log of benefRegEvents.slice(0, 2)) {
		const data = web3.eth.abi.decodeParameters(["string", "address"], log.data);
		const benefId = data[0] as string;
		const benefProxy = data[1] as string;
		console.log(`\t[${benefId}] ${benefProxy}`);
	}
	console.log("");

	const abiItem = config.BuildingBlocksV2Contract.abi.find((item) => item.name === "TopUp" && item.type === "event");
	if (!abiItem) {
		throw new Error(`Failed to find TopUp event`);
	}
	const topUpEvents = await ContractEvent.findAll(db, web3, BBV2_CONTRACT, [
		web3.eth.abi.encodeEventSignature(abiItem),
	]);
	console.log(`> Found ${topUpEvents.length} top-up events`);

	const txHashes = new Set(topUpEvents.map((ev) => ev.transactionHash));
	const txs = await ChainTransaction.findAll(db, web3, txHashes, config.BuildingBlocksV2Contract.abi);

	// Mapping from a beneficiary address to a set of clusters
	const beneficiaryClusters = new Map<string, Set<string>>();
	const allClusters = new Map<string, string>();
	for (const tx of txs.values()) {
		const decodedInput = tx.decodedInput as TopupInput | null;
		if (decodedInput === null) {
			console.warn(`! TX without decoded input: ${tx.hash}`);
			continue;
		}
		allClusters.set(decodedInput.cluster_id, decodedInput.token_id);
		for (const acc of decodedInput.accounts) {
			const clusters = beneficiaryClusters.get(acc) || new Set<string>();
			clusters.add(decodedInput.cluster_id);
			beneficiaryClusters.set(acc, clusters);
		}
	}
	console.log(`> Found ${beneficiaryClusters.size} beneficiaries`);
	await async_batch(
		[...beneficiaryClusters.entries()],
		async ([benef, clusters]) => {
			await Promise.all(
				[...clusters.values()].map(async (clusterId) => {
					const tokenId = allClusters.get(clusterId) as string;
					const accCluster = await (config.BuildingBlocksV2.methods.getAccountCluster(
						benef,
						tokenId,
						clusterId,
					) as any).call({}, latestBlock.number);
					return accCluster;
				}),
			);
		},
		{
			progress: true,
			concurrency: 200,
		},
	);

	// Stop provider
	(config.web3.currentProvider as any).disconnect();
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
