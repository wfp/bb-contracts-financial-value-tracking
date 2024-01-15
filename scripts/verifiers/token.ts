import addresses from "../importers/addresses.json";
import { ethers } from "ethers";
import { abi } from "../../artifacts/contracts/Organization.sol/Organization.json";
import { TokenAddresses } from "../data-types";

const network = process.env.NETWORK ? process.env.NETWORK : "";
const provider = new ethers.providers.JsonRpcProvider(network);

export const verifyTokens = async () => {
	const token: TokenAddresses[] = addresses.tokens;
	for (let i = 0; i < token.length; i++) {
		const org = new ethers.Contract(token[i].organizationAddress, abi, provider);
		const address = await org.getTokenById(token[i].id);
		const id = await org.getTokenByAddress(token[i].address);
		console.log({ address, id, token: token[i].address, tokenId: token[i].id });
		if (address !== token[i].address || id !== token[i].id) {
			throw new Error(`failed to verify ${org[i].address}`);
		}
	}
};
