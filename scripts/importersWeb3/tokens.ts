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
	admin: any,
	provider: any,
	tokenInfo: TokenInfo[],
	systemRegistrar: SystemRegistrar,
	access: any,
	nonceManager: NonceManager,
): Promise<any> {
	const tokenFactoryAddress = await systemRegistrar.methods.tokenFactory().call();
	const token = new provider.eth.Contract(abi, tokenFactoryAddress);
	const nonce0 = nonceManager.getNext(admin.address);

	const tx0 = await access.methods
		.grantRole(await systemRegistrar.methods.ADMIN_MANAGER_ROLE().call(), tokenFactoryAddress)
		.send({ from: admin.address, nonce: nonce0, gasLimit: ethers.BigNumber.from("20000000") });
	await provider.eth.getTransactionReceipt(tx0.transactionHash);

	nonceManager.addTx(tx0.transactionHash, admin.address, nonce0);
	nonceManager.setMined(tx0.transactionHash);
	const tokenAddresses: TokenAddresses[] = [];
	for (let i = 0; i < tokenInfo.length; i++) {
		//TODO verify org naming
		const orgNameForToken = `${tokenInfo[i].symbol.split("-")[0]}-${tokenInfo[i].symbol.split("-")[1]}`;
		const name = ethers.utils.namehash(`${orgNameForToken}.org`);
		const orgAddressForToken = await systemRegistrar.methods.addr(name).call();

		const tx = await token.methods
			.newExpiringToken(
				tokenInfo[i].id,
				tokenInfo[i].symbol,
				tokenInfo[i].symbol,
				decimals,
				orgAddressForToken,
				tokenInfo[i].validity.validFrom,
				tokenInfo[i].validity.validUntil,
			)
			.send({
				from: admin.address,
				nonce: nonceManager.getNext(admin.address),
				gasLimit: ethers.BigNumber.from("29000000"),
			});
		const txReceipt = await provider.eth.getTransactionReceipt(tx.transactionHash);
		nonceManager.addTx(tx.transactionHash, admin.address, nonceManager.getCurrent(admin.address));
		nonceManager.setMined(tx.transactionHash);

		const address = txReceipt.logs[2].topics[2].substr(0, 2) + txReceipt.logs[2].topics[2].substr(26);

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
