import { ethers, Wallet } from "ethers";
import { NonceManager } from "../benchmarks/nonce-manager";

export async function addBeneficiaries(
	beneficiariesAddresses: string[],
	type: string,
	oldV1Instance: any,
): Promise<any> {
	const beneficiariesBalances: any = [];
	for (let i = 0; i < beneficiariesAddresses.length; i++) {
		const balances = await oldV1Instance.getBalance(beneficiariesAddresses[i], type);
		const openTime = await oldV1Instance.getOpenTime(beneficiariesAddresses[i]);
		const closeTime = await oldV1Instance.getExpiry(beneficiariesAddresses[i]);
		console.log({
			balances: balances.toString(),
			openTime: openTime.toString(),
			closeTime: closeTime.toString(),
			i,
		});
		beneficiariesBalances.push({ address: beneficiariesAddresses[i], balances, openTime, closeTime });
		// const tx = await v1Instance.topUpCycle(beneficiariesAddresses[i], balances, type, openTime, closeTime, {
		// 	nonce: nonceManager.getNext(admin.address),
		// 	gasLimit: ethers.BigNumber.from("20000000"),
		// });
		// nonceManager.addTx(tx.hash, admin.address, nonceManager.getCurrent(admin.address));
		// nonceManager.setMined(tx.hash);
	}
	return beneficiariesBalances;
}
