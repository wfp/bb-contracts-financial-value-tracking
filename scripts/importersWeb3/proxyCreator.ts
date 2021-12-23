import { abi as factoryAbi } from "../../artifacts/contracts/WalletFactory.sol/WalletFactory.json";
import { abi } from "../../artifacts/contracts/ProxyWallet.sol/ProxyWallet.json";

import { TypedEvent } from "../../typechain/commons";
import { SystemRegistrar } from "../../typechain";
import { AccountInfo, OrgAddresses } from "../data-types";
import { ethers, Wallet } from "ethers";
import { NonceManager } from "../benchmarks/nonce-manager";
import { mapProxyToAddress, sleepIf } from "./helpers";
import { writeFileSync } from "fs";
import path from "path";

export async function createProxies(
	admin: any,
	provider: any,
	accountInfo: AccountInfo[],
	systemRegistrar: SystemRegistrar,
	organizations: OrgAddresses[],
	nonceManager: NonceManager,
): Promise<any> {
	const proxies: any = {};
	const proxyFactoryAddress = await systemRegistrar.methods.walletFactory().call();
	const proxy = new provider.eth.Contract(factoryAbi, proxyFactoryAddress);
	const txReceipts: any = [];
	for (let i = 0; i < accountInfo.length; i++) {
		const role = ethers.utils.hexlify(ethers.utils.formatBytes32String(accountInfo[i].role));
		console.log({ newAccount: i });
		const tx = proxy.methods.newWallet(role).send({
			from: admin.address,
			nonce: nonceManager.getNext(admin.address),
			gasLimit: ethers.BigNumber.from("500000"),
		});
		txReceipts.push(tx);

		nonceManager.addTx(tx.transactionHash, admin.address, nonceManager.getCurrent(admin.address));
		nonceManager.setMined(tx.transactionHash);
		sleepIf(600000, nonceManager.getCurrent(admin.address));
	}

	for (let i = 0; i < txReceipts.length; i++) {
		sleepIf(600000, nonceManager.getCurrent(admin.address));
		let txHash: any;
		let txReceipt: any;
		await txReceipts[i].then(function (receipt: any) {
			txReceipt = receipt;
		});

		console.log(txReceipt.events.ProxyWalletCreated.returnValues.wallet);
		const walletAddress = txReceipt.events.ProxyWalletCreated.returnValues.wallet;
		console.log("wallet address", walletAddress);

		const address: string = mapProxyToAddress(accountInfo[i].address);
		proxies[`${address}`] = walletAddress;
		const wallet = new provider.eth.Contract(abi, walletAddress);
		for (let t = 0; t < organizations.length; t++) {
			sleepIf(600000, nonceManager.getCurrent(admin.address));
			const tx2 = wallet.methods.authorize(organizations[t].address, address).send({
				from: admin.address,
				nonce: nonceManager.getNext(admin.address),
				gasLimit: ethers.BigNumber.from("60000"),
			});
			nonceManager.addTx(tx2.transactionHash, admin.address, nonceManager.getCurrent(admin.address));
			nonceManager.setMined(tx2.transactionHash);
		}
	}
	writeFileSync(path.resolve(__dirname, "./userProxyMapping.json"), JSON.stringify([proxies]));
	return proxies;
}
