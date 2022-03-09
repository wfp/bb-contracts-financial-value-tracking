import { ethers } from "ethers";
import { abi } from "../../artifacts/contracts/v1/dispatcher.sol/Dispatcher.json";

const addresses = require("./v1Addresses.json");
require("dotenv").config();

const deployer = process.env.DEPLOYER_KEY ? process.env.DEPLOYER_KEY : "";
const network = process.env.HTTP ? process.env.HTTP : "";
const address = addresses.dispatcherAddress;
const newOwner = "0x7d9DaB1c62565E95eE156c4d82883717Fcb94a4c";
const admin = async () => {
	const provider = new ethers.providers.JsonRpcProvider(network);
	const admin = new ethers.Wallet(deployer, provider);

	const v1Instance = new ethers.Contract(address, abi, provider);
	const v1 = v1Instance.connect(admin);

	const tx = await v1.changeOwner(newOwner);
	await tx.wait();
	console.log("done");
};
admin();
