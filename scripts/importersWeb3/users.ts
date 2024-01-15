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
	admin: any,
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
			const org = new provider.eth.Contract(abi, organizations[t].address);

			const role = accountInfo[i].role == "VENDOR" ? vendorRole : benificiaryRole;
			const userAddress = mapProxyToAddress(accountInfo[i].address);
			const address = mapNewProxyToAddress(userAddress, proxies);
			accountInfo[i].newProxy = address;
			console.log({org : organizations[t].address})
			console.log({ role, address, iterations: i, userAddress });
			org.methods.adjustUserRole(address, role).send({
				from: admin.address,
				nonce: nonceManager.getNext(admin.address),
				gasLimit: ethers.BigNumber.from("10000000"),
			});
			nonceManager.addTx("4", admin.address, nonceManager.getCurrent(admin.address));
			nonceManager.setMined("4");
			const iterator = accountInfo[i].ledger[Symbol.iterator]();
			sleepIf(240000, nonceManager.getCurrent(admin.address));
			for (const item of iterator) {
				const tokenAddress = await org.methods.getTokenById(item[0]).call();
				if (tokenAddress.toString() !== "0x0000000000000000000000000000000000000000") {
					org.methods.mint([tokenAddress], [address], [item[1]]).send({
						from: admin.address,
						nonce: nonceManager.getNext(admin.address),
						gasLimit: ethers.BigNumber.from("9000000"),
					});
					nonceManager.addTx("5", admin.address, nonceManager.getCurrent(admin.address));
					nonceManager.setMined("5");

					sleepIf(240000, nonceManager.getCurrent(admin.address));

					console.log(5, item[0], tokenAddress, [address], [item[1]]);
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
