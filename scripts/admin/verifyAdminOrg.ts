import addresses from "../importers/addresses.json";
import { ethers } from "ethers";
import { abi } from "../../artifacts/contracts/Organization.sol/Organization.json";
require("dotenv").config();

const deployer = process.env.DEPLOYER_KEY ? process.env.DEPLOYER_KEY : "";
const network = process.env.HTTP ? process.env.HTTP : "";
const newAdmin = "0x00ee7c588289bd5d3def9cc21f0d29d5804a1ed4";
const provider = new ethers.providers.JsonRpcProvider(network);
const admin = new ethers.Wallet(deployer, provider);
const targetOrg = 1;
const currentOrgs = ["WFP-JOR", "WFP-BGD-COX", "WFP-BGD-DHK"];

const verifyAdmin = async () => {
	const orgs = addresses.orgs;
	const currentOrg = orgs.find((x) => x.name == currentOrgs[targetOrg].toLowerCase());
	const orgAddress = currentOrg ? currentOrg.address : "";

	const org = new ethers.Contract(orgAddress, abi, provider);
	const orgAdminManager = await org.isAdminManager(admin.address);
	const orgAdmin = await org.isAdmin(admin.address);
	const newOrgAdminManager = await org.isAdminManager(newAdmin);
	const newOrgAdmin = await org.isAdmin(newAdmin);

	console.log(orgAdminManager, !orgAdmin, !newOrgAdminManager, newOrgAdmin);
	if (!orgAdminManager || orgAdmin || newOrgAdminManager || !newOrgAdmin) {
		throw new Error(`failed to verify, still admin of ${orgAddress}`);
	}
};

verifyAdmin();
