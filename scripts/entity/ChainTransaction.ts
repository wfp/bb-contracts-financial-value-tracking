import type * as ethers from "ethers";
import { Entity, PrimaryColumn, Column, Connection, In } from "typeorm";

import { asyncBatch, chunk, flatten, getProgressBar } from "../utils";

interface ChainLog {
	address: string;
	data: string;
	topics: string[];
	logIndex: number;
	decoded?: Record<string, string>;
}

@Entity()
export class ChainTransaction {
	@PrimaryColumn()
	hash!: string;

	@Column()
	blockHash!: string;

	@Column()
	blockNumber!: number;

	@Column()
	from!: string;

	@Column({ nullable: true, type: "text" })
	to!: string | null;

	@Column({ nullable: true, type: "text" })
	contractAddress!: string | null;

	@Column()
	gas!: string;

	@Column()
	gasPrice!: string;

	@Column()
	gasUsed!: string;

	@Column()
	input!: string;

	@Column({ type: "jsonb", array: false, nullable: true })
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	decodedInput!: Record<string, any> | null;

	@Column()
	isError!: boolean;

	@Column()
	nonce!: string;

	@Column()
	timestamp!: number;

	@Column()
	transactionIndex!: string;

	@Column()
	value!: string;

	@Column({ type: "jsonb", array: false, default: () => "'[]'", nullable: false })
	logs!: ChainLog[];

	static decodeEvent(log: ChainLog, iface?: ethers.utils.Interface) {
		if (!iface) {
			return null;
		}
		return iface.decodeEventLog(log.topics[0], log.data, log.topics);
	}

	static decodeFunction(input: string, iface?: ethers.utils.Interface) {
		if (!iface) {
			return null;
		}
		const signature = input.slice(0, 10);
		return iface.decodeFunctionData(signature, input);
	}

	static async findAll(
		dbConn: Connection,
		provider: ethers.providers.Provider,
		txHashes: Set<string>,
		iface?: ethers.utils.Interface,
	): Promise<Map<string, ChainTransaction>> {
		const repo = dbConn.getRepository(ChainTransaction);
		process.stdout.write(`  Fetching transactions in DB... `);
		const txInDb = flatten(
			await asyncBatch(chunk([...txHashes.values()], 50_000), (batchHashes) => {
				return repo.find({ hash: In(batchHashes) });
			}),
		);
		process.stdout.write(`${txInDb.length.toLocaleString()} found!\n`);

		const txResult = new Map(txInDb.map((tx) => [tx.hash, tx]));
		const missingTxHahes = [...txHashes.values()].filter((txHash) => !txResult.has(txHash));

		if (missingTxHahes.length > 0) {
			console.log(`> Fetching ${missingTxHahes.length.toLocaleString()} missing transactions`);
			const progressBar = getProgressBar(missingTxHahes.length);
			await asyncBatch(
				chunk(missingTxHahes, 20),
				async (txHashes) => {
					const txs = await Promise.all(
						txHashes.map(async (txHash) => {
							try {
								const [tx, receipt] = await Promise.all([
									provider.getTransaction(txHash),
									provider.getTransactionReceipt(txHash),
								]);
								const block = await provider.getBlock(tx.blockNumber as number);
								const decodedInput = ChainTransaction.decodeFunction(tx.data, iface);

								const chainTx: ChainTransaction = {
									hash: tx.hash,
									blockHash: tx.blockHash as string,
									blockNumber: tx.blockNumber as number,
									contractAddress: receipt.contractAddress ? receipt.contractAddress : null,
									from: tx.from,
									gas: tx.gasLimit.toString(),
									gasPrice: tx.gasPrice.toString(),
									gasUsed: receipt.gasUsed.toString(),
									input: tx.data,
									decodedInput: decodedInput,
									isError: !receipt.status,
									nonce: tx.nonce.toString(),
									timestamp: parseInt(block.timestamp.toString()),
									to: tx.to || null,
									transactionIndex: receipt.transactionIndex.toString(),
									value: tx.value.toString(),
									logs: receipt.logs.map((log) => {
										const chainLog: ChainLog = {
											address: log.address,
											topics: log.topics,
											data: log.data,
											logIndex: log.logIndex,
										};
										const decodedLog = ChainTransaction.decodeEvent(chainLog, iface);
										if (decodedLog !== null) {
											chainLog.decoded = decodedLog;
										}
										return chainLog;
									}),
								};
								return repo.create(chainTx);
							} catch (error) {
								console.error(`Failed to fetch tx ${txHash}`);
								throw error;
							}
						}),
					);

					await dbConn
						.createQueryBuilder()
						.insert()
						.into(ChainTransaction)
						.values(txs)
						.onConflict(`("hash") DO NOTHING`)
						.execute();
					progressBar.tick(txs.length);

					for (const tx of txs) {
						txResult.set(tx.hash, tx);
					}
				},
				{ progress: false, concurrency: 20 },
			);
		}

		return txResult;
	}
}
