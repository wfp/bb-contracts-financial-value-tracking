import path from "path";
import fs from "fs";

import fetch from "node-fetch";
import HDWalletProvider from "@truffle/hdwallet-provider";
import dotenv from "dotenv";
import Web3 from "web3";
import { AbiItem } from "web3-utils";

import { BuildingBlocksV1 } from "../types/web3-v1-contracts/BuildingBlocksV1.js";
import { BuildingBlocksV2 } from "../types/web3-v1-contracts/BuildingBlocksV2.js";
import { World } from "../types/web3-v1-contracts/World.js";

interface BuiltContract {
	abi: AbiItem[];
	bytecode: string;
}

const BuildingBlocksV1Contract = JSON.parse(
	fs.readFileSync(path.resolve(__dirname, "../build/contracts/BuildingBlocksV1.json")).toString(),
) as BuiltContract;
const BuildingBlocksV2Contract = JSON.parse(
	fs.readFileSync(path.resolve(__dirname, "../build/contracts/BuildingBlocksV2.json")).toString(),
) as BuiltContract;
const WorldContract = JSON.parse(
	fs.readFileSync(path.resolve(__dirname, "../build/contracts/World.json")).toString(),
) as BuiltContract;
const BeneficiaryProxyContract = JSON.parse(
	fs.readFileSync(path.resolve(__dirname, "../build/contracts/BeneficiaryProxy.json")).toString(),
) as BuiltContract;

const ENV_KEY = "NODE_ENV";
const ENVS: { [key: string]: string } = {
	wfp_staging: "wfp_staging",
	wfp_prod: "wfp_prod",
	dev: "dev",
};

const env = process.env[ENV_KEY];

if (!env || !ENVS[env]) {
	console.error(`Failed to parse ${ENV_KEY} env. var: should be one of ${Object.keys(ENVS).join(", ")}`);
	process.exit(1);
}

const env_filename = ".env." + ENVS[env];
const env_filepath = path.resolve(__dirname, "../", env_filename);

const result = dotenv.config({ path: env_filepath });

if (result.error || !result.parsed) {
	console.error(`Failed to parse ENV file: ${result.error}`);
	process.exit(1);
}

const keys = {
	BUILDING_BLOCKS_V1_CONTRACT: true,
	BUILDING_BLOCKS_V2_CONTRACT: true,
	WOLRD_CONTRACT: true,
	RPC_URL: true,
	OWNER_KEY_FILEPATH: true,
};

const required_keys: (keyof typeof keys)[] = ["RPC_URL", "OWNER_KEY_FILEPATH"];

for (const key of required_keys) {
	if (!result.parsed[key]) {
		console.error(`The env var ${key} is not set.`);
		process.exit(1);
	}
}

const parsed_env = result.parsed as { [key in keyof typeof keys]: string };

const owner_key_filepath = path.resolve(parsed_env.OWNER_KEY_FILEPATH);
const owner_key = fs.readFileSync(owner_key_filepath).toString().split("\n")[0];

if (!owner_key) {
	console.error(`Failed to find owner key at ${owner_key_filepath}`);
	process.exit(1);
}

const web3Provider = /^wss?/.test(parsed_env.RPC_URL)
	? new Web3.providers.WebsocketProvider(parsed_env.RPC_URL, { timeout: 60_000 })
	: new Web3.providers.HttpProvider(parsed_env.RPC_URL, { timeout: 60_000 });
// const provider = new HDWalletProvider({
// 	mnemonic: { phrase: owner_key },
// 	providerOrUrl: httpProvider,
// });
// // const provider = new HDWalletProvider(owner_key, NODE_URL);
// console.log(`Using owner: ${provider.getAddress(0)}`);

// const web3 = new Web3((provider as unknown) as any);
const web3 = new Web3(web3Provider);

const bb_v1_instance = (new web3.eth.Contract(
	BuildingBlocksV1Contract.abi,
	parsed_env.BUILDING_BLOCKS_V1_CONTRACT,
) as unknown) as BuildingBlocksV1;
const bb_v2_instance = (new web3.eth.Contract(
	BuildingBlocksV2Contract.abi,
	parsed_env.BUILDING_BLOCKS_V2_CONTRACT,
) as unknown) as BuildingBlocksV2;
const world_instance = (new web3.eth.Contract(WorldContract.abi, parsed_env.WOLRD_CONTRACT) as unknown) as World;

interface ConfigI {
	BuildingBlocksV1: BuildingBlocksV1;
	BuildingBlocksV2: BuildingBlocksV2;
	World: World;

	BeneficiaryProxyContract: typeof BeneficiaryProxyContract;
	BuildingBlocksV1Contract: typeof BuildingBlocksV1Contract;
	BuildingBlocksV2Contract: typeof BuildingBlocksV2Contract;
	WorldContract: typeof WorldContract;

	// provider: HDWalletProvider;
	web3: Web3;
}

const Config: ConfigI = {
	BuildingBlocksV1: bb_v1_instance,
	BuildingBlocksV2: bb_v2_instance,
	World: world_instance,

	BeneficiaryProxyContract,
	BuildingBlocksV1Contract,
	BuildingBlocksV2Contract,
	WorldContract,

	// provider: httpProvider,
	web3,
};

export default Config;
