import { ethers, Wallet } from "ethers";

const emptyTx = async (
	nonce: number,
	previousGas: ethers.BigNumber,
	signer: Wallet,
) => {
	const gasPrice = previousGas.mul(ethers.BigNumber.from(110)).div(ethers.BigNumber.from(100))
	const tx = await signer.sendTransaction({
		to: signer.address,
		nonce,
		gasPrice
	});
	console.log({ tx });
	// to check if transaction has succeeded you can capture the hash and query if it has a receipt
};

interface canceller {
	nonce: number;
	previousGas: ethers.BigNumber;
}

const main = async (cancelles: canceller[], signer: Wallet) => {
	for (let i = 0; cancelles.length > i; i++) {
		emptyTx(cancelles[i].nonce, cancelles[i].previousGas, signer);
	}
};

const network = "<Network>";
const provider = new ethers.providers.JsonRpcProvider(network);
const signer = new ethers.Wallet("<private key>", provider);
const cancelles = [
	{ nonce: 2, previousGas: ethers.BigNumber.from("21000") },
	{ nonce: 1, previousGas: ethers.BigNumber.from("21000") },
	{ nonce: 0, previousGas: ethers.BigNumber.from("21000") },
];
main(cancelles, signer);
