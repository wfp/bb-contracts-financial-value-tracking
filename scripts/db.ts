import "reflect-metadata";

import path from "path";
import { createConnection } from "typeorm";
import Web3 from "web3";
import { ChainConfig } from "./entity/ChainConfig";
import { ContractCreation } from "./entity/ContractCreation";


const DB_FILEPATH = path.resolve(__dirname, "../db.sqlite");

export async function getDbConnection(web3: Web3) {
	const connection = await createConnection({
        type: "sqlite",
        database: DB_FILEPATH,
		entities: [
			ChainConfig,
			ContractCreation,
		],
		synchronize: true,
		logging: false,
	});

	const chainId = await web3.eth.getChainId();
	const dbChainId = await ChainConfig.getChainId(connection);

	// Save chain ID on first run
	if (dbChainId === null) {
		await ChainConfig.setChainId(connection, chainId);
	} else if (chainId !== dbChainId) {
		throw new Error(`Invalid chain: ${dbChainId} stored, but connected to ${chainId}`);
	}

	return connection;
}
