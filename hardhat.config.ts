import { HardhatUserConfig, task } from "hardhat/config";
import { TASK_COMPILE_SOLIDITY_GET_ARTIFACT_FROM_COMPILATION_OUTPUT } from "hardhat/builtin-tasks/task-names";
import "@nomiclabs/hardhat-ethers";
import "@nomiclabs/hardhat-waffle";
import "@typechain/hardhat";
import "hardhat-gas-reporter";
import "solidity-coverage";

require("dotenv").config();

const optimizerSettings = {
	settings: {
		optimizer: {
			enabled: true,
			// Optimize for how many times you intend to run the code.
			// Lower values will optimize more for initial deployment cost, higher
			// values will optimize more for high-frequency usage.
			runs: 200,
		},
		outputSelection: {
			"*": {
				"*": ["devdoc", "userdoc", "metadata"],
				"": [],
			},
		},
	},
}

// You need to export an object to set up your config
// Go to https://hardhat.org/config/ to learn more
/**
 * @type import('hardhat/config').HardhatUserConfig
 */
const config: HardhatUserConfig = {
	defaultNetwork: "hardhat",
	networks: {
		hardhat: {
			blockGasLimit: 30_000_000,
			gas: 30_000_000,
			allowUnlimitedContractSize: true,
		},
		frontier: {
			url: "http://0.0.0.0:8545",
			accounts: [
				"0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e342",
				"0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e002",
				"0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e003",
				"0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e004",
				"0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e005",
				"0xb9a8b671a1d46b581b2b4ec01b39fa2d25d69228771e5011e50ca6cc951d33be",
				"0xe2033d436ce0614acc1ee15bd20428b066013f827a15cc78b063f83ac0baae64",
				"0xa17dd5704f87a9cd9bf78b552dc5ffc501399f64cab4cd724589d4d6fbb42db5",
			],
			chainId: 16962,
		},
		frontier2: {
			url: "http://0.0.0.0:8546",
			accounts: [
				"0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e342",
				"0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e002",
				"0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e003",
				"0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e004",
				"0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e005",
				"0xb9a8b671a1d46b581b2b4ec01b39fa2d25d69228771e5011e50ca6cc951d33be",
				"0xe2033d436ce0614acc1ee15bd20428b066013f827a15cc78b063f83ac0baae64",
				"0xa17dd5704f87a9cd9bf78b552dc5ffc501399f64cab4cd724589d4d6fbb42db5",
			],
		},
		yem: {
			url: "https://***REMOVED***@rpc.testing.wfp.parity.io",
			// url: "http://wfp-testing-rpc-f6db465ff6dff80e.elb.eu-central-1.amazonaws.com:8545",
			accounts: [
				"0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e342",
				"0xb9a8b671a1d46b581b2b4ec01b39fa2d25d69228771e5011e50ca6cc951d33be",
				"0xe2033d436ce0614acc1ee15bd20428b066013f827a15cc78b063f83ac0baae64",
				"0xa17dd5704f87a9cd9bf78b552dc5ffc501399f64cab4cd724589d4d6fbb42db5",
			],
		},
		"wfp-production": {
			url: "http://127.0.0.1:8545",
			chainId: 16962,
		},
		"bds-local": {
			url: "http://127.0.0.1:8545",
			accounts: [
				"0xb9a8b671a1d46b581b2b4ec01b39fa2d25d69228771e5011e50ca6cc951d33be",
				"0xe2033d436ce0614acc1ee15bd20428b066013f827a15cc78b063f83ac0baae64",
				"0xa17dd5704f87a9cd9bf78b552dc5ffc501399f64cab4cd724589d4d6fbb42db5",
				"0x2e1d0fa418766f7a54421745631be952639ce5f68842a8ac80081cebfa64bdbf",
			],
			mining: {
				auto: false,
				interval: 5000,
			},
		},
	},
	solidity: {
		compilers: [
			{
				version: "0.7.6",
				...optimizerSettings,
			},
			{
				version: "0.4.18",
				...optimizerSettings,
			},
		],
	},
};

// Copy over the `metadata`, `userdoc` and `devdoc` compilation outputs to the Artifacts
// in order for TypeChain to generate comments for methods and events
task(TASK_COMPILE_SOLIDITY_GET_ARTIFACT_FROM_COMPILATION_OUTPUT).setAction(async (taskArgs, __, runSuper) => {
	const input = await runSuper();

	if (taskArgs?.contractOutput?.metadata && !input.metadata) {
		input.metadata = taskArgs.contractOutput.metadata;
	}
	if (taskArgs?.contractOutput?.devdoc && !input.devdoc) {
		input.devdoc = taskArgs.contractOutput.devdoc;
	}
	if (taskArgs?.contractOutput?.userdoc && !input.userdoc) {
		input.userdoc = taskArgs.contractOutput.userdoc;
	}

	return input;
});

export default config;
