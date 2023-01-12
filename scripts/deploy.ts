import { bytecode, abi } from "../artifacts/contracts/ens/SystemRegistrar.sol/SystemRegistrar.json";
import { NonceManager } from "./benchmarks/nonce-manager";

export async function deploy(deployer: any, provider: any, ethers: any, nonceManager: NonceManager): Promise<any> {
	const nonce = nonceManager.getNext(deployer.address);

	const tx = await deployer.sendTransaction({ data: bytecode, nonce, gasLimit: ethers.BigNumber.from("30000000") });
	nonceManager.addTx(tx.hash, deployer.address, nonce);
	nonceManager.setMined(tx.hash);
	const receipt = await tx.wait();

	const systemRegistrarInstance = new ethers.Contract(receipt.contractAddress, abi, provider);
	const systemRegistrar = systemRegistrarInstance.connect(deployer);

	return systemRegistrar;
}
