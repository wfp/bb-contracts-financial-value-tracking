import addresses from "../importers/addresses.json";
import { ethers } from "ethers";
import { abi } from "../../artifacts/contracts/Organization.sol/Organization.json";
import { mapProxyToAddress } from "../importers/helpers"

const network = process.env.NETWORK ? process.env.NETWORK : "";
const provider = new ethers.providers.JsonRpcProvider(network);

export const verifyRoles = async () => {
	const orgs = addresses.orgs;
	const walletAddresses = addresses.walletAddresses
	for (let i = 0; i < orgs.length; i++) {
		const org = new ethers.Contract(orgs[i].address, abi, provider);
		for(let a = 0; a < walletAddresses.length; a++) {
			const role = await org.userRole(mapProxyToAddress(walletAddresses[a].address))
			console.log({role})
			if (role == "0x0000000000000000000000000000000000000000000000000000000000000000") {
				throw new Error(`failed to verify ${walletAddresses[a].address} ${orgs[i].address}`);
			}
		}
	}
};

