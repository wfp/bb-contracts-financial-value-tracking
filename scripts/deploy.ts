const hre = require("hardhat");
import { bytecode, abi } from "../artifacts/contracts/ens/SystemRegistrar.sol/SystemRegistrar.json";
import { NonceManager } from "./benchmarks/nonce-manager";

export async function deploy(deployer: any, provider: any, ethers: any, nonceManager: NonceManager): Promise<any> {
	// const [deployer] = await ethers.getSigners();
	const nonce = nonceManager.getNext(deployer.address);

	const tx = await deployer.sendTransaction({ data: bytecode, nonce, gasLimit: ethers.BigNumber.from("30000000") });
	nonceManager.addTx(tx.hash, deployer.address, nonce);
	nonceManager.setMined(tx.hash);
	const receipt = await tx.wait();


	// const SystemRegistrar = await ethers.getContractFactory("SystemRegistrar");
	// const systemRegistrar = await SystemRegistrar.deploy();
	const systemRegistrarInstance = new ethers.Contract(receipt.contractAddress, abi, provider);
	const systemRegistrar = systemRegistrarInstance.connect(deployer);

	const nonce2 = nonceManager.getNext(deployer.address);

	const tx2 = await systemRegistrar.initialize({ nonce: nonce2, gasLimit: ethers.BigNumber.from("30000000") });
	nonceManager.addTx(tx2.hash, deployer.address, nonce2);
	nonceManager.setMined(tx2.hash);
	await tx2.wait();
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
