import { Entity, Column, PrimaryColumn, Connection } from "typeorm";

@Entity()
export class ChainCheckpoint {
	@PrimaryColumn()
	id!: string;

	@Column()
	blockNumber!: number;

	static async get(db: Connection, key: string): Promise<number | null> {
		const checkpoint = await db.getRepository(ChainCheckpoint).findOne(key);
		if (!checkpoint) {
			return null;
		}
		return checkpoint.blockNumber;
	}

	static async set(db: Connection, key: string, blockNumber: number): Promise<void> {
		await db.getRepository(ChainCheckpoint).save({
			id: key,
			blockNumber: blockNumber,
		});
	}
}
