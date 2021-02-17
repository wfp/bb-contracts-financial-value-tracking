import { Entity, PrimaryColumn, Column, Connection, In } from "typeorm";
import Web3 from "web3";
import { AbiItem } from "web3-utils";
import Web3EthAbi from "web3-eth-abi";

import { async_batch, chunk, flatten, get_progress_bar } from "../utils";

const AbiCoder = (Web3EthAbi as unknown) as Web3EthAbi.AbiCoder;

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

	static decodeEvent(log: ChainLog, items: Map<string, AbiItem>) {
		const abiItem = items.get(log.topics[0] || "");
		if (!abiItem) {
			return null;
		}
		return AbiCoder.decodeLog(abiItem.inputs || [], log.data, log.topics.slice(1));
	}

	static decodeFunction(input: string, items: Map<string, AbiItem>) {
		const signature = input.slice(0, 10);
		const abiItem = items.get(signature);
		if (!abiItem) {
			return null;
		}
		const data = "0x" + input.slice(10);
		return AbiCoder.decodeParameters(abiItem.inputs || [], data);
	}

	static async findAll(
		dbConn: Connection,
		web3: Web3,
		txHashes: Set<string>,
		abi: AbiItem[],
	): Promise<Map<string, ChainTransaction>> {
		// Build mappings from event/function signature to ABI item (for later decoding)
		const eventAbiItems = new Map(
			abi.filter((item) => item.type === "event").map((item) => [AbiCoder.encodeEventSignature(item), item]),
		);
		const functionAbiItems = new Map(
			abi
				.filter((item) => item.type === "function")
				.map((item) => [AbiCoder.encodeFunctionSignature(item), item]),
		);

		const repo = dbConn.getRepository(ChainTransaction);
		process.stdout.write(`> Fetching transactions in DB... `);
		const txInDb = flatten(
			await async_batch(chunk([...txHashes.values()], 10_000), async (batchHashes) => {
				return repo.find({ hash: In(batchHashes) });
			}),
		);
		process.stdout.write(`${txInDb.length.toLocaleString()} found!\n`);

		const txResult = new Map(txInDb.map((tx) => [tx.hash, tx]));
		const missingTxHahes = [...txHashes.values()].filter((txHash) => !txResult.has(txHash));

		if (missingTxHahes.length > 0) {
			console.log(`> Fetching ${missingTxHahes.length.toLocaleString()} missing transactions`);
			const progressBar = get_progress_bar(missingTxHahes.length);
			await async_batch(
				chunk(missingTxHahes, 20),
				async (txHashes) => {
					const txs = await Promise.all(
						txHashes.map(async (txHash) => {
							try {
								const [tx, receipt] = await Promise.all([
									web3.eth.getTransaction(txHash),
									web3.eth.getTransactionReceipt(txHash),
								]);
								const block = await web3.eth.getBlock(tx.blockNumber as number);
								const decodedInput = ChainTransaction.decodeFunction(tx.input, functionAbiItems);

								return repo.create({
									hash: tx.hash,
									blockHash: tx.blockHash as string,
									blockNumber: tx.blockNumber as number,
									contractAddress: receipt.contractAddress ? receipt.contractAddress : null,
									from: tx.from,
									gas: tx.gas.toString(),
									gasPrice: tx.gasPrice,
									gasUsed: receipt.gasUsed.toString(),
									input: tx.input,
									decodedInput: decodedInput,
									isError: !receipt.status,
									nonce: tx.nonce.toString(),
									timestamp: parseInt(block.timestamp.toString()),
									to: tx.to || null,
									transactionIndex: receipt.transactionIndex.toString(),
									value: tx.value,
									logs: receipt.logs.map((log) => {
										const chainLog: ChainLog = {
											address: log.address,
											topics: log.topics,
											data: log.data,
											logIndex: log.logIndex,
										};
										const decodedLog = ChainTransaction.decodeEvent(chainLog, eventAbiItems);
										if (decodedLog !== null) {
											chainLog.decoded = decodedLog;
										}
										return chainLog;
									}),
								});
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
