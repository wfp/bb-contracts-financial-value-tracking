import { ethers, Wallet } from "ethers";
import { NonceManager } from "../benchmarks/nonce-manager";

export async function addVendors(
	admin: Wallet,
	vendorsAddresses: string[],
	type: string,
	v1Instance: any,
	oldV1Instance: any,
	nonceManager: NonceManager,
): Promise<any> {
	for (let i = 0; i < vendorsAddresses.length; i++) {
		const balances = await oldV1Instance.getVendorAccountBalances(vendorsAddresses[i], type);
		console.log({
			balances: balances.toString(),
			i,
		});
		const tx = await v1Instance.addVendorBalance(vendorsAddresses[i], balances, type, {
			nonce: nonceManager.getNext(admin.address),
			gasLimit: ethers.BigNumber.from("20000000"),
		});
		nonceManager.addTx(tx.hash, admin.address, nonceManager.getCurrent(admin.address));
		nonceManager.setMined(tx.hash);

		const tx2 = await v1Instance.addVendor(vendorsAddresses[i], {
			nonce: nonceManager.getNext(admin.address),
			gasLimit: ethers.BigNumber.from("20000000"),
		});
		nonceManager.addTx(tx2.hash, admin.address, nonceManager.getCurrent(admin.address));
		nonceManager.setMined(tx2.hash);
	}
}
