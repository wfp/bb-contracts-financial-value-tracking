import { abi as systemAbi } from "../../artifacts/contracts/ens/SystemRegistrar.sol/SystemRegistrar.json";
import { abi as accessAbi } from "../../artifacts/contracts/SystemAccessControl.sol/SystemAccessControl.json";

import { ethers } from "ethers";
import addresses from "../importers/addresses.json";
require("dotenv").config();

const deployer = process.env.DEPLOYER_KEY ? process.env.DEPLOYER_KEY : "";
const network = process.env.HTTP ? process.env.HTTP : "";
const provider = new ethers.providers.JsonRpcProvider(network);
const admin = new ethers.Wallet(deployer, provider);
const newAdmin = "0x00ee7c588289bd5d3def9cc21f0d29d5804a1ed4";

async function fixAdmins() {
	const systemRegistrar = new ethers.Contract(addresses.systemRegistrar, systemAbi, provider);

	const accessAddress = await systemRegistrar.accessControl();
	const accessInstance = new ethers.Contract(accessAddress, accessAbi, provider);
	const access = accessInstance.connect(admin);

	const tx1 = await access.grantRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), newAdmin);
	await tx1.wait();
	const tx2 = await access.renounceRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), admin.address);
	await tx2.wait();
	const tx3 = await access.renounceRole(await systemRegistrar.USER_ADMIN(), admin.address);
	await tx3.wait();
}

fixAdmins();
