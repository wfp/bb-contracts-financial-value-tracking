import { ethers } from "ethers";
import { abi } from "../../artifacts/contracts/v1/dispatcher.sol/Dispatcher.json";
import { abi as v1Abi } from "../../artifacts/contracts/v1/v1.sol/BuildingBlocksV1.json";

const addresses = require("./v1Addresses.json");
require("dotenv").config();

const deployer = process.env.DEPLOYER_KEY ? process.env.DEPLOYER_KEY : "";
const network = process.env.HTTP ? process.env.HTTP : "";
const address = addresses.dispatcherAddress;
const newOwner = "0x002edcd722837d36bd52eed70480ed0026ab3232";
const admin = async () => {
	const provider = new ethers.providers.JsonRpcProvider(network);
	const admin = new ethers.Wallet(deployer, provider);

	const dispatcherInstance = new ethers.Contract(address, abi, provider);
	const dispatcher = dispatcherInstance.connect(admin);

	const v1Instance = new ethers.Contract(address, v1Abi, provider);
	const v1 = v1Instance.connect(admin);

	const tx0 = await v1.addAuthorised(newOwner, { gasLimit: ethers.BigNumber.from("20000000") });
	await tx0.wait();
	console.log({ tx0 });
	const tx1 = await v1.removeAuthorised(admin.address, { gasLimit: ethers.BigNumber.from("20000000") });
	await tx1.wait();
	console.log({ tx1 });
	const tx2 = await dispatcher.changeOwner(newOwner);
	await tx2.wait();
	console.log("done");
};
admin();
