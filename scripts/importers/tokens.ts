import { abi } from "../../artifacts/contracts/TokenFactory.sol/TokenFactory.json";
import { abi as tokenAbi } from "../../artifacts/contracts/tokens/BaseToken.sol/BaseToken.json";
import { TypedEvent } from "../../typechain/commons";
import { SystemRegistrar } from "../../typechain";
import { TokenAddresses, TokenInfo, AccountingInfo } from "../data-types";
import { ethers } from "ethers";
import { Wallet } from "ethers";
import { NonceManager } from "../benchmarks/nonce-manager";

const addAccountingAndMetaData = async (
	ethers: any,
	provider: any,
	tokenAddress: string,
	tokenId: string,
	metaData: string,
	accountingInfo: AccountingInfo[],
	nonceManager: NonceManager,
	admin: Wallet,
) => {
	//filter
	const info = accountingInfo.filter((x) => x.tokenId == tokenId);
	const tokenInstance = new ethers.Contract(tokenAddress, tokenAbi, provider);
	const token = tokenInstance.connect(admin);
	const tx0 = await token.edit(true, {
		nonce: nonceManager.getNext(admin.address),
		gasLimit: ethers.BigNumber.from("29000000"),
	});
	await tx0.wait();
	nonceManager.addTx(tx0.hash, admin.address, nonceManager.getCurrent(admin.address));
	nonceManager.setMined(tx0.hash);
	for (let i = 0; i < info.length; i++) {
		console.log({ info: info[i], tokenAddress });
		const tx1 = await token.setRoleAccounting(
			info[i].role,
			info[i].minted,
			info[i].burned,
			info[i].spendIn,
			info[i].spendOut,
			info[i].adjustIn,
			info[i].adjustOut,
			{
				nonce: nonceManager.getNext(admin.address),
				gasLimit: ethers.BigNumber.from("29000000"),
			},
		);
		//0x8cadce1490c0b220d05eff2ad7498d2416b857f86be59313862f4e1459aa9cfc
		//0x7b2273796d626f6c223a225746502d4a4f522d4a4f442d464f44227d
		await tx1.wait();
		nonceManager.addTx(tx1.hash, admin.address, nonceManager.getCurrent(admin.address));
		nonceManager.setMined(tx1.hash);
	}
	const tx2 = await token.edit(false, {
		nonce: nonceManager.getNext(admin.address),
		gasLimit: ethers.BigNumber.from("29000000"),
	});
	await tx2.wait();
	nonceManager.addTx(tx2.hash, admin.address, nonceManager.getCurrent(admin.address));
	nonceManager.setMined(tx2.hash);
	const tx3 = await token.setMetadata(metaData, {
		nonce: nonceManager.getNext(admin.address),
		gasLimit: ethers.BigNumber.from("29000000"),
	});
	await tx3.wait();
	nonceManager.addTx(tx3.hash, admin.address, nonceManager.getCurrent(admin.address));
	nonceManager.setMined(tx3.hash);
};
export async function addTokens(
	admin: Wallet,
	provider: any,
	tokenInfo: TokenInfo[],
	accountinginfo: AccountingInfo[],
	systemRegistrar: SystemRegistrar,
	access: any,
	nonceManager: NonceManager,
): Promise<any> {
	const tokenFactoryAddress = await systemRegistrar.tokenFactory();
	const tokenFactory = new ethers.Contract(tokenFactoryAddress, abi, provider);
	const token = tokenFactory.connect(admin);
	const nonce0 = nonceManager.getNext(admin.address);
	const tx0 = await access.grantRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), token.address, {
		nonce: nonce0,
		gasLimit: ethers.BigNumber.from("20000000"),
	});
	await tx0.wait();
	nonceManager.addTx(tx0.hash, admin.address, nonce0);
	nonceManager.setMined(tx0.hash);
	const tokenAddresses: TokenAddresses[] = [];
	for (let i = 0; i < tokenInfo.length; i++) {
		//TODO verify org naming
		const orgNameForToken = tokenInfo[i].org.toLowerCase();
		const name = ethers.utils.namehash(`${orgNameForToken}.org`);
		const orgAddressForToken = await systemRegistrar.addr(name);
		const tx = await token.newExpiringToken(
			tokenInfo[i].id,
			tokenInfo[i].tokenName,
			tokenInfo[i].symbol,
			tokenInfo[i].tokenDecmial,
			orgAddressForToken,
			tokenInfo[i].validity.validFrom,
			tokenInfo[i].validity.validUntil,
			{
				nonce: nonceManager.getNext(admin.address),
				gasLimit: ethers.BigNumber.from("29000000"),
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
		await addAccountingAndMetaData(
			ethers,
			provider,
			address,
			tokenInfo[i].id,
			tokenInfo[i].tokenMetadata,
			accountinginfo,
			nonceManager,
			admin,
		);
		console.log({ name: tokenInfo[i].symbol });
		tokenAddresses.push({
			id: tokenInfo[i].id,
			address,
			name: tokenInfo[i].tokenName,
			symbol: tokenInfo[i].symbol,
			organizationAddress: orgAddressForToken,
			decimals: tokenInfo[i].tokenDecmial.toString(),
			validity: { validFrom: tokenInfo[i].validity.validFrom, validUntil: tokenInfo[i].validity.validUntil },
		});
	}
	return tokenAddresses;
}
