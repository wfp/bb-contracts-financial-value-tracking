import addresses from "../importers/addresses.json";
import { abi as accessAbi } from "../../artifacts/contracts/SystemAccessControl.sol/SystemAccessControl.json";
import { abi as systemAbi } from "../../artifacts/contracts/ens/SystemRegistrar.sol/SystemRegistrar.json";
import { ethers } from "ethers";
require("dotenv").config();

const deployer = process.env.DEPLOYER_KEY ? process.env.DEPLOYER_KEY : "";
const network = process.env.HTTP ? process.env.HTTP : "";
const newAdmin = "";
const provider = new ethers.providers.JsonRpcProvider(network);
const admin = new ethers.Wallet(deployer, provider);

const verifyAdmin = async () => {
	const systemRegistrar = new ethers.Contract(addresses.systemRegistrar, systemAbi, provider);
	const accessAddress = await systemRegistrar.accessControl();
	const accessInstance = new ethers.Contract(accessAddress, accessAbi, provider);
	const access = accessInstance.connect(admin);
	const isAdmin = await access.hasRole(await systemRegistrar.USER_ADMIN(), admin.address);
	const isManagerAdmin = await access.hasRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), admin.address);
	const isNewManagerAdmin = await access.hasRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), newAdmin);
	console.log({ isAdmin, isManagerAdmin, isNewManagerAdmin });
	if (isAdmin || isManagerAdmin || !isNewManagerAdmin) {
		throw new Error(`failed to verify, still admin of at system admin level`);
	}
};

verifyAdmin();
