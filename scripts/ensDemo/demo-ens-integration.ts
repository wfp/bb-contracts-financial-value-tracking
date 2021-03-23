// import { artifacts } from "hardhat";
// import { ethers } from "ethers";
// import Web3 from "web3";

// import { getSigner } from "./helpers";

// const ensAddress = "0xC4f45A9F0531E0f09fa0571046Bc6012Ec78bDc7";
// const name = "AcCesS-control.contracts";

// const ethersIntegration = async () => {
// 	const network: ethers.providers.Network = {
// 		name: "dev",
// 		chainId: 1337,
// 		ensAddress,
// 	};

// 	const provider = new ethers.providers.JsonRpcProvider("http://localhost:8545", network);
// 	const signer = getSigner(ethers, provider);

// 	const ENS = await artifacts.readArtifact("SystemRegistrar");
// 	const ens = new ethers.Contract(ensAddress, ENS.abi, signer);

// 	console.log("ROLE", await ens.accountRole(ensAddress));
// 	// console.log("ACL", await (await ens.registerAccount(ensAddress, ethers.utils.id("BENEF"))).wait());

// 	const resolved = await provider.resolveName(name);
// 	console.log("ethers", { name, resolved });
// 	console.log("RES", await (await provider.getResolver(`${ensAddress}.accounts`)).getAddress());
// };

// const web3Integration = async () => {
// 	const web3 = new Web3("http://localhost:8545");
// 	web3.eth.ens.registryAddress = ensAddress;
// 	const address = await web3.eth.ens.getAddress(name);
// 	console.log("web3", { name, address });
// };

// async function main () {
// 	await ethersIntegration();
// }
// const hre = require("hardhat");
import hre from "hardhat";

async function main() {
	const SystemAccessControl = await hre.ethers.getContractFactory("SystemAccessControl");
	const SystemRegistrar = await hre.ethers.getContractFactory("SystemRegistrar");

	const sac = await SystemAccessControl.deploy();
	await sac.deployed();

	console.log("SystemAccessControl deployed at:", sac.address);

	const reg = await SystemRegistrar.deploy(sac.address);
	await reg.deployed();

	console.log("SystemRegistrar deployed at:", reg.address);
	console.log("");

	const account = "0xC4f45A9F0531E0f09fa0571046Bc6012Ec78bDc7";
	const role = hre.ethers.utils.id("ACCOUNT_ROLE");
	await reg.registerAccount(account, role);

	hre.ethers.provider.network.ensAddress = reg.address;
	console.log(
		`ENS: addr("access-control.contracts") is ${await hre.ethers.provider.resolveName("access-control.contracts")}`,
	);

	console.log(`ENS: addr("${account}.accounts") is ${await hre.ethers.provider.resolveName(`${account}.accounts`)}`);
	console.log(`ENS: role("${account}.accounts") is ${await reg.accountRole(account)}`);
}

main().catch((error) => {
	console.error(`[ERROR] ${error.message}`);
	process.exit(1);
});
