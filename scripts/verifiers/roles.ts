import addresses from "../importers/addresses.json";
import { ethers } from "ethers";
import { abi } from "../../artifacts/contracts/Organization.sol/Organization.json";

const network = process.env.NETWORK ? process.env.NETWORK : "";
const provider = new ethers.providers.JsonRpcProvider(network);

export const verifyRoles = async () => {
	const orgs = addresses.orgs;
	const walletAddresses = addresses.walletAddresses;
	for (let i = 0; i < walletAddresses.length; i++) {
		const currentOrg = orgs.find((x) => x.name == walletAddresses[i].org.toLowerCase());
		const orgAddress = currentOrg ? currentOrg.address : "";
		const org = new ethers.Contract(orgAddress, abi, provider);
		const role = await org.userRole(walletAddresses[i].newProxy);
		console.log({ role });
		if (role == "0x0000000000000000000000000000000000000000000000000000000000000000") {
			console.log({ currentOrg, org: walletAddresses[i].org });
			throw new Error(`failed to verify ${walletAddresses[i].address} ${orgs[i].address}`);
		}
	}
};
