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
	admin: Wallet,
	provider: any,
	accountInfo: AccountInfo[],
	systemRegistrar: SystemRegistrar,
	organizations: OrgAddresses[],
	nonceManager: NonceManager,
): Promise<any> {
	const proxies: any = {};
	const proxyFactoryAddress = await systemRegistrar.walletFactory();
	const proxyFactory = new ethers.Contract(proxyFactoryAddress, factoryAbi, provider);
	const proxy = proxyFactory.connect(admin);
	const txReceipts = [];
	for (let i = 0; i < accountInfo.length; i++) {
		const role = ethers.utils.hexlify(ethers.utils.formatBytes32String(accountInfo[i].role));
		const tx = await proxy.newWallet(role, {
			nonce: nonceManager.getNext(admin.address),
			gasLimit: ethers.BigNumber.from("20000000"),
		});
		txReceipts.push(tx);
	}
	for (let i = 0; i < txReceipts.length; i++) {
		console.log("here")
		const txReceipt = await txReceipts[i].wait();
		const searchWalletCreatedEvent = txReceipt.events?.find((e: any) => e.event === "ProxyWalletCreated");

		const walletCreatedEvent = searchWalletCreatedEvent as TypedEvent<
			[string, string] & { wallet: string; role: string }
		>;

		const walletAddress = walletCreatedEvent.args.wallet;
		console.log("wallet address", walletAddress)

		const address: string = mapProxyToAddress(accountInfo[i].address);
		proxies[`${address}`] = walletAddress;
		const walletInstance = new ethers.Contract(walletAddress, abi, provider);
		const wallet = walletInstance.connect(admin);
		for (let t = 0; t < organizations.length; t++) {
			await wallet.authorize(organizations[t].address, address, {
				nonce: nonceManager.getNext(admin.address),
				gasLimit: ethers.BigNumber.from("20000000"),
			});
		}
	}
	writeFileSync(path.resolve(__dirname, "./userProxyMapping.json"), JSON.stringify([proxies]));
	return proxies;
}
