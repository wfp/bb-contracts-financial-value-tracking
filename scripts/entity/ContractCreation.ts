import { Entity, Column, PrimaryColumn, Connection } from "typeorm";
import Web3 from "web3";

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
	static async findOne(db: Connection, web3: Web3, _contractAddress: string): Promise<ContractCreation> {
		const contractAddress = Web3.utils.toChecksumAddress(_contractAddress);
		const repo = db.getRepository(ContractCreation);
		const saved = await repo.findOne({ where: { address: contractAddress } });
		if (saved) {
			return saved;
		}

		let minBN = 0;
		let maxBN = await web3.eth.getBlockNumber();
		while (maxBN - minBN > 1) {
			console.log(`> Getting code between ${minBN.toLocaleString()} and ${maxBN.toLocaleString()}`);
			const bn = minBN + Math.floor((maxBN - minBN) / 2);
			const code = await web3.eth.getCode(contractAddress, bn);
			const isCodeEmpty = /^(0x)?$/.test(code);

			if (isCodeEmpty) {
				minBN = bn;
			} else {
				maxBN = bn;
			}
		}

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
