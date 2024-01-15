/**
 * To run a PostgresDB:
 * 	docker run --name bb-smartcontracts-db -e POSTGRES_PASSWORD=mysecretpassword -e POSTGRES_DB=bb-smartcontracts -p 5432:5432 -d postgres
 */
import "reflect-metadata";

import { ethers } from "ethers";
import { createConnection } from "typeorm";

import { ChainConfig } from "./entity/ChainConfig";
import { ContractCreation } from "./entity/ContractCreation";
import { ContractEvent } from "./entity/ContractEvent";
import { ChainTransaction } from "./entity/ChainTransaction";
import { ChainCheckpoint } from "./entity/ChainCheckpoint";
import { ContractCall } from "./entity/ContractCall";

const POSTGRESQL_URL = "postgresql://postgres:mysecretpassword@localhost:5432/bb-smartcontracts";

export async function getDbConnection(provider: ethers.providers.Provider) {
	const connection = await createConnection({
		// type: "sqlite",
		// database: DB_FILEPATH,
		type: "postgres",
		url: POSTGRESQL_URL,
		entities: [ChainConfig, ChainCheckpoint, ContractCreation, ContractEvent, ChainTransaction, ContractCall],
		synchronize: true,
		logging: false,
	});

	const network = await provider.getNetwork();
	const chainId = network.chainId;
	const dbChainId = await ChainConfig.getChainId(connection);

	// Save chain ID on first run
	if (dbChainId === null) {
		await ChainConfig.setChainId(connection, chainId);
	} else if (chainId !== dbChainId) {
		throw new Error(`Invalid chain: ${dbChainId} stored, but connected to ${chainId}`);
	}

	return connection;
}
