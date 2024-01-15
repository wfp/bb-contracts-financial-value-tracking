import { ethers } from "ethers";
import { Entity, Column, PrimaryColumn, Connection } from "typeorm";

@Entity()
export class ContractCall {
	@PrimaryColumn()
	id!: string;

	@Column()
	address!: string;

	@Column()
	input!: string;

	@Column()
	blockNumber!: number;

	@Column()
	result!: string;

	/**
	 * Given an archive node, calls the given input data on the given address, at the given block
	 * Caches this value for future use
	 */
	static async call(
		db: Connection,
		provider: ethers.providers.Provider,
		_contractAddress: string,
		input: string,
		blockNumber: number,
	): Promise<string> {
		const contractAddress = ethers.utils.getAddress(_contractAddress);

		const repo = db.getRepository(ContractCall);
		const id = `${contractAddress}::${ethers.utils.id(input)}::${blockNumber.toString()}`;
		const saved = await repo.findOne({ where: { id } });
		if (saved) {
			return saved.result;
		}

		const result = await provider.call({ to: contractAddress, data: input }, blockNumber);
		const call: ContractCall = {
			id,
			address: contractAddress,
			input: input,
			blockNumber: blockNumber,
			result: result,
		};
		await db
			.createQueryBuilder()
			.insert()
			.into(ContractCall)
			.values([call])
			.onConflict(`("id") DO NOTHING`)
			.execute();
		return call.result;
	}
}
