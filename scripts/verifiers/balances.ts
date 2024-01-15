import addresses from "../importers/addresses.json";
import { ethers } from "ethers";
import { abi } from "../../artifacts/contracts/tokens/BaseToken.sol/BaseToken.json";
import { TokenAddresses } from "../data-types";

const network = process.env.NETWORK ? process.env.NETWORK : "";
const provider = new ethers.providers.JsonRpcProvider(network);

export const verifyBalances = async () => {
	const balances = addresses.tokenInfo;
	for (let i = 0; i < balances.length; i++) {
		const token = new ethers.Contract(balances[i].tokenAddress, abi, provider);
		const balance = await token.balanceOf(balances[i].account);
		console.log({ address: balances[i].account, balance: balance.toString(), token: balances[i].tokenAddress });
		if (balance.toString() === balances[i].balance) {
			throw new Error(`failed to verify ${balances[i].account}`);
		}
		const data = await provider.getCode(balances[i].account);

		if (data.toString() == "0x") {
			throw new Error(`failed to verify ${balances[i].account} not a proxy`);
		}
	}
};
