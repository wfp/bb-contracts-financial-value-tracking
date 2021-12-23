const hre = require("hardhat");
import { bytecode, abi } from "../../artifacts/contracts/ens/SystemRegistrar.sol/SystemRegistrar.json";
import { NonceManager } from "../benchmarks/nonce-manager";

export async function deploy(deployer: any, provider: any, ethers: any, nonceManager: NonceManager): Promise<any> {
	// const [deployer] = await ethers.getSigners();
	const nonce = nonceManager.getNext(deployer.address);

	const tx = await provider.eth.sendTransaction({
		from: deployer.address,
		data: bytecode,
		nonce,
		gas: ethers.BigNumber.from("29000000"),
	});
	nonceManager.addTx(tx.hash, deployer.address, nonce);
	nonceManager.setMined(tx.hash);
	const receipt = await provider.eth.getTransactionReceipt(tx.transactionHash);
	// const SystemRegistrar = await ethers.getContractFactory("SystemRegistrar");
	// const systemRegistrar = await SystemRegistrar.deploy();
	const systemRegistrar = new provider.eth.Contract(abi, receipt.contractAddress);
	// const systemRegistrar = systemRegistrarInstance.connect(deployer);
	// const accessControl: AccessControl = (await getContractFactory("SystemAccessControl", deployer)).attach(
	// 	accessControlAddress,
	// );
	// const AdminManagerRole = await accessControl.ADMIN_MANAGER_ROLE();
	// let tx = await accessControl.grantRole(AdminManagerRole, AdminManager);
	// await tx.wait();
	// await accessControl.renounceRole(AdminManagerRole, deployer.address);
	return systemRegistrar;
}
// main()
// 	.then(() => process.exit(0))
// 	.catch((error) => {
// 		console.error(error);
// 		process.exit(1);
// 	});
