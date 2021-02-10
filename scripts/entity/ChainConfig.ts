import {Entity, Column, PrimaryColumn, Connection} from "typeorm";

const CONFIG_ID = "0";

@Entity()
export class ChainConfig {
    @PrimaryColumn()
    id!: string;

    @Column()
	chainId!: number;

	static async getChainId(db: Connection): Promise<number | null> {
		const config = await db.getRepository(ChainConfig).findOne(CONFIG_ID);
		if (!config) {
			return null;
		}
		return config.chainId;
	}

	static async setChainId(db: Connection, chainId: number): Promise<void> {
		await db.getRepository(ChainConfig).save({
			id: CONFIG_ID,
			chainId: chainId,
		});
	}
}
