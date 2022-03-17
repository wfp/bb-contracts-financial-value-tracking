import { ethers, Wallet } from "ethers";
import { NonceManager } from "../benchmarks/nonce-manager";

export async function addVendors(
	admin: Wallet,
	vendorsAddresses: any[],
	type: string,
	v1: any,
	nonceManager: any,
): Promise<any> {
	for (let i = 0; i < vendorsAddresses.length; i++) {
		const tx = await v1.addVendorBalance(vendorsAddresses[i].address, vendorsAddresses[i].balances, type, {
			nonce: nonceManager.getNext(admin.address),
			gasLimit: ethers.BigNumber.from("20000000"),
		});
		nonceManager.addTx(tx.hash, admin.address, nonceManager.getCurrent(admin.address));
		nonceManager.setMined(tx.hash);

		const tx2 = await v1.addVendor(vendorsAddresses[i].address, {
			nonce: nonceManager.getNext(admin.address),
			gasLimit: ethers.BigNumber.from("20000000"),
		});
		nonceManager.addTx(tx2.hash, admin.address, nonceManager.getCurrent(admin.address));
		nonceManager.setMined(tx2.hash);
		console.log({ i, data: vendorsAddresses[i] });
	}
}
