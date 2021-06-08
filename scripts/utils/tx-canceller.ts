import { ethers, Wallet } from "ethers";

const fundSender = async (funderAccount: Wallet, sender: string, ethToSend: ethers.BigNumber) => {
	const tx = await funderAccount.sendTransaction({ to: sender, value: ethToSend });
	await provider.waitForTransaction(tx.hash);
};
const emptyTx = async (nonce: number, gasPrice: ethers.BigNumber, signer: Wallet, gasLimit: ethers.BigNumber) => {
	const tx = await signer.sendTransaction({
		to: signer.address,
		nonce,
		gasPrice,
		gasLimit
	});
	console.log({ tx });
};

interface canceller {
	nonce: number;
	gasPrice: ethers.BigNumber;
}

const main = async (cancelles: canceller[], signer: Wallet, funderAccount: Wallet, gasLimit: ethers.BigNumber) => {
	console.log({ cancelles });

	const totalEthToSend = cancelles.reduce(
		(acc: ethers.BigNumber, curr: canceller) => acc.add(curr.gasPrice.mul(gasLimit)),
		ethers.BigNumber.from("0"),
	);
	await fundSender(funderAccount, signer.address, totalEthToSend);
	for (let i = 0; cancelles.length > i; i++) {
		await emptyTx(cancelles[i].nonce, cancelles[i].gasPrice, signer, gasLimit);
	}
};

const network = "<Endpoint>";
const provider = new ethers.providers.JsonRpcProvider(network);
const fundedAccount = new ethers.Wallet("<Private Key of Account with funds>", provider);
const signer = new ethers.Wallet("<Private key of account to cancel>", provider);
const gasPrice = ethers.BigNumber.from("5000000000");
const gasLimit = ethers.BigNumber.from("21000")
const cancelles = [
	{ nonce: 2, gasPrice },
	{ nonce: 1, gasPrice },
	{ nonce: 0, gasPrice },
];
main(cancelles, signer, fundedAccount, gasLimit);
