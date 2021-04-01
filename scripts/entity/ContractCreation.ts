import { ethers } from "ethers";
import { Entity, Column, PrimaryColumn, Connection } from "typeorm";

import { getProgressBar } from "../utils";

@Entity()
export class ContractCreation {
	@PrimaryColumn()
	address!: string;

	@Column()
	blockNumber!: number;

	/**
	 * Given an archive node, finds the block where the given contract address was deployed
	 * (assuming it has code, and is never destroyed)
	 */
	static async findOne(
		db: Connection,
		provider: ethers.providers.Provider,
		_contractAddress: string,
	): Promise<ContractCreation> {
		const contractAddress = ethers.utils.getAddress(_contractAddress);
		const repo = db.getRepository(ContractCreation);
		const saved = await repo.findOne({ where: { address: contractAddress } });
		if (saved) {
			return saved;
		}

		console.warn(`  Trying to find contract ${contractAddress} creation block...`);
		const curBN = await provider.getBlockNumber();
		const progress = getProgressBar(100);
		let minBN = 0;
		let maxBN = curBN;
		while (maxBN - minBN > 1) {
			// console.warn(`> Getting code between ${minBN.toLocaleString()} and ${maxBN.toLocaleString()}`);
			progress.update(1 - (maxBN - minBN) / curBN);
			const bn = minBN + Math.floor((maxBN - minBN) / 2);
			const code = await provider.getCode(contractAddress, bn);
			const isCodeEmpty = /^(0x)?$/.test(code);

			if (isCodeEmpty) {
				minBN = bn;
			} else {
				maxBN = bn;
			}
		}
		progress.terminate();
		console.warn(`  Created at ${maxBN}\n`);

		const contractCreation: ContractCreation = { address: contractAddress, blockNumber: maxBN };
		await db
			.createQueryBuilder()
			.insert()
			.into(ContractCreation)
			.values([contractCreation])
			.onConflict(`("address") DO NOTHING`)
			.execute();
		return contractCreation;
	}
}
