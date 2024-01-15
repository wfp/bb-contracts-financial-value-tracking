import { ethers } from "ethers";
import ProgressBar from "progress";
import { Entity, Column, PrimaryColumn, Connection, Index } from "typeorm";

import { chunk } from "../utils";
import { ChainCheckpoint } from "./ChainCheckpoint";
import { ContractCreation } from "./ContractCreation";

@Entity()
export class ContractEvent {
	@PrimaryColumn()
	id!: string;

	@Column()
	@Index()
	searchId!: string;

	@Column()
	address!: string;

	@Column({ type: "simple-array" })
	topics!: string[];

	@Column()
	data!: string;

	@Column()
	blockNumber!: number;

	@Column()
	logIndex!: number;

	@Column()
	transactionHash!: string;

	@Column()
	transactionIndex!: number;

	/**
	 * Finds all the events given the topics for the contract, since its creation
	 */
	static async getAll(
		db: Connection,
		_contractAddress: string,
		_topics: (string | null)[],
	): Promise<ContractEvent[]> {
		const contractAddress = ethers.utils.getAddress(_contractAddress);
		const topics = _topics.map((t) => (t === null ? t : t.toLowerCase()));

		const searchId = `${contractAddress}::${topics.join(";")}`;
		const repo = db.getRepository(ContractEvent);
		const allEvents = await repo.find({
			where: { searchId: searchId },
			order: { blockNumber: "ASC", transactionIndex: "ASC", logIndex: "ASC" },
		});
		return allEvents;
	}

	/**
	 * Finds all the events given the topics for the contract, since its creation
	 */
	static async findAll(
		db: Connection,
		provider: ethers.providers.Provider,
		_contractAddress: string,
		_topics: (string | null)[],
	): Promise<ContractEvent[]> {
		const contractAddress = ethers.utils.getAddress(_contractAddress);
		const topics = _topics.map((t) => (t === null ? t : t.toLowerCase()));

		const searchId = `${contractAddress}::${topics.join(";")}`;
		const searchHash = ethers.utils.id(searchId).slice(2);

		// Find the latest transaction added to DB
		const repo = db.getRepository(ContractEvent);
		const checkpointKey = `contract_events::${searchId}`;
		const [lastTx, checkpoint] = await Promise.all([
			repo.findOne({
				where: { searchId: searchId },
				order: { blockNumber: "DESC" },
			}),
			ChainCheckpoint.get(db, checkpointKey),
		]);

		// Start at least at the contract creation block ; and stop at most 10 blocks from head (in case of reorg.)
		let startBlockNumber: number;
		if (checkpoint !== null) {
			startBlockNumber = checkpoint;
		} else if (lastTx !== undefined) {
			startBlockNumber = lastTx.blockNumber;
		} else {
			const contractCreation = await ContractCreation.findOne(db, provider, contractAddress);
			startBlockNumber = contractCreation.blockNumber;
		}

		const endBlockNumber = (await provider.getBlockNumber()) - 10;

		const numBlocks = endBlockNumber - startBlockNumber + 1;
		// Batch size is the number of blocks in 1 batch : roughly 1/2d w/ 6s block time
		const batchSize = (60 / 12) * 60 * 24;
		const batchesCount = Math.ceil(numBlocks / batchSize);
		const blockBatches = Array.from(new Array(batchesCount)).map((_, i) => ({
			fromBlock: startBlockNumber + i * batchSize,
			toBlock: Math.min(endBlockNumber, startBlockNumber + (i + 1) * batchSize - 1),
		}));

		const progressBar = new ProgressBar(
			`  working [:bar] :percent :etas :elapseds (:current/:total) (:events new events)`,
			{
				complete: "=",
				incomplete: " ",
				width: 20,
				total: numBlocks,
			},
		);
		progressBar.render();
		let newEventsCount = 0;
		for (const blockBatch of blockBatches) {
			const web3Logs = await provider.getLogs({
				fromBlock: blockBatch.fromBlock,
				toBlock: blockBatch.toBlock,
				address: contractAddress,
				topics: topics as Array<string | Array<string>>,
			});
			const contractEvents = web3Logs.map(
				(log): ContractEvent =>
					repo.create({
						id: `${searchHash}_${log.transactionHash}_${log.logIndex.toString()}`,
						searchId: searchId,
						address: log.address,
						topics: log.topics,
						data: log.data,
						blockNumber: log.blockNumber,
						logIndex: log.logIndex,
						transactionHash: log.transactionHash,
						transactionIndex: log.transactionIndex,
					}),
			);
			newEventsCount += contractEvents.length;
			await db.transaction(async (entityManager) => {
				for (const chunkedEvents of chunk(contractEvents, 50)) {
					await entityManager
						.createQueryBuilder()
						.insert()
						.into(ContractEvent)
						.values(chunkedEvents)
						.onConflict(`("id") DO NOTHING`)
						.execute();
				}
				await ChainCheckpoint.set(db, checkpointKey, blockBatch.toBlock - 1);
			});
			progressBar.tick(blockBatch.toBlock - blockBatch.fromBlock + 1, { events: newEventsCount });
		}
		progressBar.terminate();

		const allEvents = await repo.find({
			where: { searchId: searchId },
			order: { blockNumber: "ASC", transactionIndex: "ASC", logIndex: "ASC" },
		});
		return allEvents;
	}
}
