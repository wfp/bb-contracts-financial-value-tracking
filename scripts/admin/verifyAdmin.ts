import addresses from "../importers/addresses.json";
import { ethers } from "ethers";
import { abi } from "../../artifacts/contracts/Organization.sol/Organization.json";
import { abi as systemAbi } from "../../artifacts/contracts/ens/SystemRegistrar.sol/SystemRegistrar.json";
import { abi as accessAbi } from "../../artifacts/contracts/SystemAccessControl.sol/SystemAccessControl.json";
require("dotenv").config();


const deployer = process.env.DEPLOYER_KEY ? process.env.DEPLOYER_KEY : "";
const network = process.env.NETWORK ? process.env.NETWORK : "";
const newAdmin = process.env.ADMIN_ADDRESS ? process.env.ADMIN_ADDRESS : "";
const provider = new ethers.providers.JsonRpcProvider(network);
const admin = new ethers.Wallet(deployer, provider);
console.log({newAdmin})

const verifyAdmin = async () => {
	const orgs = addresses.orgs;
	for (let i = 0; i < orgs.length; i++) {
		const org = new ethers.Contract(orgs[i].address, abi, provider);
		const orgAdminManager = await org.isAdminManager(admin.address)
		const orgAdmin = await org.isAdmin(admin.address)
		const newOrgAdminManager = await org.isAdminManager(newAdmin)
		console.log({orgAdminManager, orgAdmin, newOrgAdminManager})
		if (orgAdminManager || orgAdmin  || !newOrgAdminManager)  {
			throw new Error(`failed to verify, still admin of ${orgs[i].address}`);
		}
	}
	const systemRegistrar = new ethers.Contract(addresses.systemRegistrar, systemAbi, provider);
	const accessAddress = await systemRegistrar.accessControl();
	const accessInstance = new ethers.Contract(accessAddress, accessAbi, provider);
	const access = accessInstance.connect(admin);
	const isAdmin = await access.hasRole(await systemRegistrar.USER_ADMIN(), admin.address);
	const isManagerAdmin = await access.hasRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), admin.address);
	const isNewManagerAdmin = await access.hasRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), newAdmin);
	console.log({isAdmin, isManagerAdmin, isNewManagerAdmin})
	if (isAdmin || isManagerAdmin  || !isNewManagerAdmin)  {
		throw new Error(`failed to verify, still admin of at system admin level`);
	}
};

verifyAdmin();
