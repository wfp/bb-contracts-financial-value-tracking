import { abi } from "../../artifacts/contracts/Organization.sol/Organization.json";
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
const role = "0x123b642491709420c2370bb98c4e7de2b1bc05c5f9fd95ac4111e12683553c62";
const targetOrg = 1;
const currentOrgs = ["WFP-JOR", "WFP-BGD-COX", "WFP-BGD-DHK"];

async function fixAdmins() {
	const organizations = addresses.orgs;
	const currentOrg = organizations.find((x) => x.name == currentOrgs[targetOrg].toLowerCase());
	console.log({ organizations, currentOrg });
	const orgAddress = currentOrg ? currentOrg.address : "";
	const orgInstance = new ethers.Contract(orgAddress, abi, provider);
	const org = orgInstance.connect(admin);
	// const tx1 = await org.grantRole(await org.ORG_ADMIN_MANAGER_ROLE(), newAdmin);
	// await tx1.wait();
	const tx2 = await org.grantRole(await org.ORG_ADMIN_ROLE(), newAdmin);
	await tx2.wait();
	const tx3 = await org.adjustUserRole(newAdmin, role);
	await tx3.wait();
	// const tx4 = await org.renounceRole(await org.ORG_ADMIN_MANAGER_ROLE(), admin.address);
	// await tx4.wait();
	const tx5 = await org.renounceRole(await org.ORG_ADMIN_ROLE(), admin.address);
	await tx5.wait();
}

fixAdmins();
