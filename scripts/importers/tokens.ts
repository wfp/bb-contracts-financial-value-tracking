import { abi } from "../../artifacts/contracts/TokenFactory.sol/TokenFactory.json";
import { abi as orgAbi } from "../../artifacts/contracts/Organization.sol/Organization.json";
import { TypedEvent } from "../../typechain/commons";
import { SystemRegistrar } from "../../typechain";
import { TokenAddresses, TokenInfo } from "../data-types";
import { ethers } from "ethers";
import { Wallet } from "ethers";
import { NonceManager } from "../benchmarks/nonce-manager";

const decimals = "2";

export async function addTokens(
	admin: Wallet,
	provider: any,
	tokenInfo: TokenInfo[],
	systemRegistrar: SystemRegistrar,
	access: any,
	nonceManager: NonceManager,
): Promise<any> {
	const tokenFactoryAddress = await systemRegistrar.tokenFactory();
	const tokenFactory = new ethers.Contract(tokenFactoryAddress, abi, provider);
	const token = tokenFactory.connect(admin);
	const nonce0 = nonceManager.getNext(admin.address);
	const tx0 = await access.grantRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), token.address, {nonce: nonce0, gasLimit: ethers.BigNumber.from("20000000")});
	await tx0.wait();
	nonceManager.addTx(tx0.hash, admin.address, nonce0);
	nonceManager.setMined(tx0.hash);
	const tokenAddresses: TokenAddresses[] = [];
	for (let i = 0; i < tokenInfo.length; i++) {
		//TODO verify org naming
		const orgNameForToken = `${tokenInfo[i].symbol.split("-")[0]}-${tokenInfo[i].symbol.split("-")[1]}`;
		const name = ethers.utils.namehash(`${orgNameForToken}.org`);
		const orgAddressForToken = await systemRegistrar.addr(name);

		const tx = await token.newExpiringToken(
			tokenInfo[i].id,
			tokenInfo[i].symbol,
			tokenInfo[i].symbol,
			decimals,
			orgAddressForToken,
			tokenInfo[i].validity.validFrom,
			tokenInfo[i].validity.validUntil,
			{
				nonce: nonceManager.getNext(admin.address),
				gasLimit: ethers.BigNumber.from("29000000")
			},
		);
		const txReceipt = await tx.wait();
		nonceManager.addTx(tx.hash, admin.address, nonceManager.getCurrent(admin.address));
		nonceManager.setMined(tx.hash);
		const searchTokenCreatedEvent = txReceipt.events?.find((e: any) => e.event === "ExpiringTokenCreated");

		const tokenCreatedEvent = searchTokenCreatedEvent as TypedEvent<
			[string, string] & { organization: string; token: string }
		>;

		const address = tokenCreatedEvent.args.token;
		console.log({ name: tokenInfo[i].symbol });
		tokenAddresses.push({
			id: tokenInfo[i].id,
			address,
			name: tokenInfo[i].symbol,
			symbol: tokenInfo[i].symbol,
			organizationAddress: orgAddressForToken,
			decimals,
			validity: { validFrom: tokenInfo[i].validity.validFrom, validUntil: tokenInfo[i].validity.validUntil },
		});
	}
	return tokenAddresses;
}
