const { bytecode, abi } = require("../artifacts/contracts/ens/SystemRegistrar.sol/SystemRegistrar.json");
const { abi: orgFacAbi } = require("../artifacts/contracts/OrganizationFactory.sol/OrganizationFactory.json");
const { abi: accessAbi } = require("../artifacts/contracts/SystemAccessControl.sol/SystemAccessControl.json");
const { abi: orgAbi } = require("../artifacts/contracts/Organization.sol/Organization.json");
const { ethers } = require("ethers");
require("dotenv").config();

const deployer = process.env.DEPLOYER_KEY ? process.env.DEPLOYER_KEY : "";
const network = process.env.HTTP ? process.env.HTTP : "";

async function main() {
	const provider = new ethers.providers.JsonRpcProvider(network);
	const admin = new ethers.Wallet(deployer, provider);
	// const tx = await admin.sendTransaction({ data: bytecode });
	// const receipt = await tx.wait();

	const systemRegistrarInstance = new ethers.Contract("0x4826533B4897376654Bb4d4AD88B7faFD0C98528", abi, provider);
	const systemRegistrar = systemRegistrarInstance.connect(admin);
	// const tokenFactoryAddress = await systemRegistrar.tokenFactory();
	// const organizationFactoryAddress = await systemRegistrar.organizationFactory();
	// const walletFactoryAddress = await systemRegistrar.walletFactory();

	const accessAddress = await systemRegistrar.accessControl();
	const accessInstance = new ethers.Contract(accessAddress, accessAbi, provider);
	const access = accessInstance.connect(admin);

	// const orgFactoryInstance = new ethers.Contract(organizationFactoryAddress, orgFacAbi, provider);
	// const orgFactory = orgFactoryInstance.connect(admin);
	// const id = ethers.utils.hexlify(ethers.utils.randomBytes(32));
	// const tx2 = await access.grantRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), orgFactory.address);
	// await tx2.wait();
	// const tx3 = await orgFactory.newOrganization(id, { gasLimit: ethers.BigNumber.from("8000000") });

	// const txReceipt = await tx3.wait();
	// console.log({tx3})
	// const searchOrgCreatedEvent = txReceipt.events?.find((e) => e.event === "OrganizationCreated");

	// const orgAddress = searchOrgCreatedEvent.args.organization;
	const orgInstance = new ethers.Contract("0xAb299aBd11b7bC602C48c676E2db74A4b93Bb803", orgAbi, provider);
	const org = orgInstance.connect(admin);
	const adminRole = await org.ORG_ADMIN_ROLE();
	const managerRole = await org.ORG_ADMIN_MANAGER_ROLE();
	const tx4 = await org.grantRole(adminRole, admin.address);
	await tx4.wait();
	console.log({ tx4 });
	const zeroRole = ethers.utils.hexlify("0x0");
	await org.authorizeTransfer(zeroRole, zeroRole);

	const tx7 = await access.grantRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), admin.address);
	await tx7.wait();
	console.log({ tx7 });

	const userRole = await access.USER_ADMIN();

	const tx5 = await access.grantRole(await access.ADMIN_MANAGER_ROLE(), "0x001a415c40422097e9e1e922cdee69edbdab04fd");
	await tx5.wait();
	console.log({ tx5 });
	const tx6 = await access.grantRole(userRole, "0x001a415c40422097e9e1e922cdee69edbdab04fd");
	await tx6.wait();
	console.log({ tx6 });

	const tx8 = await org.grantRole(adminRole, "0x001a415c40422097e9e1e922cdee69edbdab04fd");
	await tx8.wait();
	const tx9 = await org.grantRole(managerRole, "0x001a415c40422097e9e1e922cdee69edbdab04fd");
	await tx9.wait();

	const isManager = await access.isAdminManager("0x001a415c40422097e9e1e922cdee69edbdab04fd");
	const isUser = await access.isUserAdmin("0x001a415c40422097e9e1e922cdee69edbdab04fd");
	console.log({ isManager, isUser });

	console.log({
		systemRegistrar: systemRegistrar.address,
	});
}

main()
	.then(() => process.exit(0))
	.catch((error) => {
		console.error(error);
		process.exit(1);
	});
