import { ethers, Wallet } from "ethers";
import { NonceManager } from "../benchmarks/nonce-manager";

export async function addBeneficiaries(
	admin: Wallet,
	beneficiariesAddresses: any[],
	type: string,
	v1: any,
	nonceManager: any,
) {
	for (let i = 0; i < beneficiariesAddresses.length; i++) {
		const tx = await v1.topUpCycle(
			beneficiariesAddresses[i].address,
			beneficiariesAddresses[i].balances,
			type,
			beneficiariesAddresses[i].openTime,
			beneficiariesAddresses[i].closeTime,
			{
				nonce: nonceManager.getNext(admin.address),
				gasLimit: ethers.BigNumber.from("20000000"),
			},
		);
		nonceManager.addTx(tx.hash, admin.address, nonceManager.getCurrent(admin.address));
		nonceManager.setMined(tx.hash);
		if (nonceManager.getCurrent(admin.address) % 100 == 0) {
			const start = new Date().getTime();
			while (new Date().getTime() < start + 30000);
		}
		console.log({ i, data: beneficiariesAddresses[i] });
	}
}
