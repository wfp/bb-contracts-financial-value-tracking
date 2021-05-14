import addresses from "../importers/addresses.json";
import { ethers } from "ethers";
import { abi } from "../../artifacts/contracts/ens/SystemRegistrar.sol/SystemRegistrar.json";

const network = process.env.NETWORK ? process.env.NETWORK : "";
const provider = new ethers.providers.JsonRpcProvider(network);

export const verifyOrgs = async () => {
	const org = addresses.orgs;
	const registrar = new ethers.Contract(addresses.systemRegistrar, abi, provider);
	for (let i = 0; i < org.length; i++) {
		const name = ethers.utils.namehash(`${org[i].name}.org`);
		const address = await registrar.addr(name);
		const addressFromList = await registrar.getOrganizationAt(i);
		console.log({ name: org[i].name, address, addressFromList });
		if (address !== org[i].address || addressFromList !== org[i].address) {
			throw new Error(`failed to verify ${org[i].address}`);
		}
	}
};
