import { ethers, Wallet } from "ethers";
import { NonceManager } from "../benchmarks/nonce-manager";

export async function addVendors(
	vendorsAddresses: string[],
	type: string,
	oldV1Instance: any,
): Promise<any> {
	const vendorBalances: any = [];
	for (let i = 0; i < vendorsAddresses.length; i++) {
		const balances = await oldV1Instance.getVendorAccountBalances(vendorsAddresses[i], type);
		console.log({
			balances: balances.toString(),
			i,
		});
		vendorBalances.push({ address: vendorsAddresses[i], balances });
		// const tx = await v1Instance.addVendorBalance(vendorsAddresses[i], balances, type, {
		// 	nonce: nonceManager.getNext(admin.address),
		// 	gasLimit: ethers.BigNumber.from("20000000"),
		// });
		// nonceManager.addTx(tx.hash, admin.address, nonceManager.getCurrent(admin.address));
		// nonceManager.setMined(tx.hash);

		// const tx2 = await v1Instance.addVendor(vendorsAddresses[i], {
		// 	nonce: nonceManager.getNext(admin.address),
		// 	gasLimit: ethers.BigNumber.from("20000000"),
		// });
		// nonceManager.addTx(tx2.hash, admin.address, nonceManager.getCurrent(admin.address));
		// nonceManager.setMined(tx2.hash);
	}
	return vendorBalances
}
