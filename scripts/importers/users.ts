import { abi } from "../../artifacts/contracts/Organization.sol/Organization.json";
import { TypedEvent } from "../../typechain/commons";
import { SystemRegistrar } from "../../typechain";
import { AccountInfo, OrgAddresses } from "../data-types";
import { ethers, Wallet } from "ethers";
import { NonceManager } from "../benchmarks/nonce-manager";
import { mapProxyToAddress, mapNewProxyToAddress, sleepIf } from "./helpers";

const benificiaryRole = "0x8cadce1490c0b220d05eff2ad7498d2416b857f86be59313862f4e1459aa9cfc";
const vendorRole = "0x0aaf57387812c7f832412470a57567b5648a930069be49aa9c98d04f88520d34";

export async function migrateUsers(
	admin: Wallet,
	provider: any,
	accountInfo: AccountInfo[],
	systemRegistrar: SystemRegistrar,
	access: any,
	organizations: OrgAddresses[],
	nonceManager: NonceManager,
	proxies: any,
): Promise<any> {
	const walletAddresses: AccountInfo[] = [];
	const tokenInfo: any = [];
	for (let i = 0; i < accountInfo.length; i++) {
		for (let t = 0; t < organizations.length; t++) {
			const orgFactory = new ethers.Contract(organizations[t].address, abi, provider);
			const org = orgFactory.connect(admin);

			const role = accountInfo[i].role == "VENDOR" ? vendorRole : benificiaryRole;
			const userAddress = mapProxyToAddress(accountInfo[i].address);
			const address = mapNewProxyToAddress(userAddress, proxies);
			accountInfo[i].newProxy = address;
			console.log({ role, address, iterations: i, userAddress });
			const tx = await org.adjustUserRole(address, role, {
				nonce: nonceManager.getNext(admin.address),
				gasLimit: ethers.BigNumber.from("20000000"),
			});
			nonceManager.addTx(tx.hash, admin.address, nonceManager.getCurrent(admin.address));
			nonceManager.setMined(tx.hash);
			const iterator = accountInfo[i].ledger[Symbol.iterator]();
			sleepIf(240000, nonceManager.getCurrent(admin.address));
			for (const item of iterator) {
				const tokenAddress = await org.getTokenById(item[0]);
				if (tokenAddress.toString() !== "0x0000000000000000000000000000000000000000") {
					const tx2 = await org.mint([tokenAddress], [address], [item[1]], {
						nonce: nonceManager.getNext(admin.address),
						gasLimit: ethers.BigNumber.from("20000000"),
					});
					nonceManager.addTx(tx2.hash, admin.address, nonceManager.getCurrent(admin.address));
					nonceManager.setMined(tx2.hash);

					sleepIf(240000, nonceManager.getCurrent(admin.address));

					console.log(tx2.hash, item[0], tokenAddress, [address], [item[1]]);
					if (nonceManager.getCurrent(admin.address) % 10_000 === 0) {
						tokenInfo.push({
							account: address,
							eoa: userAddress,
							oldProxyAddress: accountInfo[i].address,
							tokenAddress,
							balance: item[1],
						});
					}
				}
			}
		}
		walletAddresses.push(accountInfo[i]);
		//TODO verify org naming
	}
	return { walletAddresses, tokenInfo };
}
