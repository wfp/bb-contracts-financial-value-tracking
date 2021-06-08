import { abi } from "../../artifacts/contracts/Organization.sol/Organization.json";
import { TypedEvent } from "../../typechain/commons";
import { SystemRegistrar } from "../../typechain";
import { AccountInfo, OrgAddresses } from "../data-types";
import { ethers, Wallet } from "ethers";
import { NonceManager } from "../benchmarks/nonce-manager";

function sleepIf(delay: any, nonce: any) {
	if (nonce % 10_000 === 0) {
		var start = new Date().getTime();
		while (new Date().getTime() < start + delay);
	}
}

export async function migrateUsers(
	admin: Wallet,
	provider: any,
	accountInfo: AccountInfo[],
	systemRegistrar: SystemRegistrar,
	access: any,
	organizations: OrgAddresses[],
	nonceManager: NonceManager,
): Promise<any> {
	const walletAddresses: AccountInfo[] = [];
	const tokenInfo: any = [];
	for (let i = 0; i < accountInfo.length; i++) {
		for (let t = 0; t < organizations.length; t++) {
			const orgFactory = new ethers.Contract(organizations[t].address, abi, provider);
			const org = orgFactory.connect(admin);
			// TODO remove this statment before larger demo
			// if (accountInfo[i].ledger.size > 0) {
			const role = ethers.utils.hexlify(ethers.utils.formatBytes32String(accountInfo[i].role));
			console.log({ role, address: accountInfo[i].address, iterations: i });
			const tx = await org.adjustUserRole(accountInfo[i].address, role, {
				nonce: nonceManager.getNext(admin.address),
			});
			nonceManager.addTx(tx.hash, admin.address, nonceManager.getCurrent(admin.address));
			nonceManager.setMined(tx.hash);
			const iterator = accountInfo[i].ledger[Symbol.iterator]();
			sleepIf(105000, nonceManager.getCurrent(admin.address));
			for (const item of iterator) {
				const tokenAddress = await org.getTokenById(item[0]);
				if (tokenAddress.toString() !== "0x0000000000000000000000000000000000000000") {
					const tx2 = await org.mint(tokenAddress, [accountInfo[i].address], [item[1]], {
						nonce: nonceManager.getNext(admin.address),
					});
					nonceManager.addTx(tx2.hash, admin.address, nonceManager.getCurrent(admin.address));
					nonceManager.setMined(tx2.hash);

					sleepIf(105000, nonceManager.getCurrent(admin.address));

					console.log(tx2.hash, item[0], tokenAddress, [accountInfo[i].address], [item[1]]);
					if (nonceManager.getCurrent(admin.address) % 10_000 === 0) {
						tokenInfo.push({ account: accountInfo[i].address, tokenAddress, balance: item[1] });
					}
				}
			}
		}
		walletAddresses.push(accountInfo[i]);
		//TODO verify org naming
	}
	return { walletAddresses, tokenInfo };
}
