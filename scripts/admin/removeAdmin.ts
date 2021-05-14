import { abi } from "../../artifacts/contracts/Organization.sol/Organization.json"
import { abi as systemAbi } from "../../artifacts/contracts/ens/SystemRegistrar.sol/SystemRegistrar.json";
import { abi as accessAbi } from "../../artifacts/contracts/SystemAccessControl.sol/SystemAccessControl.json";

import { ethers } from "ethers"
import addresses from "../importers/addresses.json";
require("dotenv").config();

const deployer = process.env.DEPLOYER_KEY ? process.env.DEPLOYER_KEY : "";
const network = process.env.NETWORK ? process.env.NETWORK : "";
const newAdmin = process.env.ADMIN_ADDRESS ? process.env.ADMIN_ADDRESS : "";
const provider = new ethers.providers.JsonRpcProvider(network);
const admin = new ethers.Wallet(deployer, provider);

 async function fixAdmins() {
	const systemRegistrar = new ethers.Contract(addresses.systemRegistrar, systemAbi, provider);
	const organizations = addresses.orgs
	for (let i = 0; i < organizations.length; i++) {
		const orgInstance = new ethers.Contract(organizations[i].address, abi, provider);
		const org = orgInstance.connect(admin)
		await org.grantRole(await org.ORG_ADMIN_MANAGER_ROLE(), newAdmin)
		await org.renounceRole(await org.ORG_ADMIN_MANAGER_ROLE(), admin.address)
		await org.renounceRole(await org.ORG_ADMIN_ROLE(), admin.address)
	}

	const accessAddress = await systemRegistrar.accessControl();
	const accessInstance = new ethers.Contract(accessAddress, accessAbi, provider);
	const access = accessInstance.connect(admin);

	await access.grantRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), newAdmin);
	await access.renounceRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), admin.address);
	await access.renounceRole(await systemRegistrar.USER_ADMIN(), admin.address);

}

fixAdmins()
