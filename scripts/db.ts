/**
 * To run a PostgresDB:
 * 	docker run --name bb-smartcontracts-db -e POSTGRES_PASSWORD=mysecretpassword -e POSTGRES_DB=bb-smartcontracts -p 5432:5432 -d postgres
 */
import "reflect-metadata";

import path from "path";
import { createConnection } from "typeorm";
import Web3 from "web3";
import { ChainConfig } from "./entity/ChainConfig";
import { ContractCreation } from "./entity/ContractCreation";
import { ContractEvent } from "./entity/ContractEvent";
import { ChainTransaction } from "./entity/ChainTransaction";
import { ChainCheckpoint } from "./entity/ChainCheckpoint";

// const DB_FILEPATH = path.resolve(__dirname, "../db.sqlite");
const POSTGRESQL_URL = "postgresql://postgres:mysecretpassword@localhost:5432/bb-smartcontracts";

export async function getDbConnection(web3: Web3) {
	const connection = await createConnection({
		// type: "sqlite",
		// database: DB_FILEPATH,
		type: "postgres",
		url: POSTGRESQL_URL,
		entities: [ChainConfig, ChainCheckpoint, ContractCreation, ContractEvent, ChainTransaction],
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
