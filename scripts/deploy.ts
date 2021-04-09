import { ethers } from "hardhat";
import { AccessControl } from "../typechain";
import { getContractFactory } from "../test/utils";

const AdminManager = process.env.ADMIN_ADDRESS ? process.env.ADMIN_ADDRESS : "";

async function main() {
	const [deployer] = await ethers.getSigners();
	const SystemRegistrar = await ethers.getContractFactory("SystemRegistrar");
	const systemRegistrar = await SystemRegistrar.deploy();
	const accessControlAddress = await systemRegistrar.accessControl();
	const accessControl: AccessControl = (await getContractFactory("SystemAccessControl", deployer)).attach(
		accessControlAddress,
	);
	const AdminManagerRole = await accessControl.ADMIN_MANAGER_ROLE();
	await accessControl.grantRole(AdminManagerRole, AdminManager);
	await accessControl.renounceRole(AdminManagerRole, deployer.address);
	console.log({ SystemRegistrarAddress: systemRegistrar.address });
}
main()
	.then(() => process.exit(0))
	.catch((error) => {
		console.error(error);
		process.exit(1);
	});
