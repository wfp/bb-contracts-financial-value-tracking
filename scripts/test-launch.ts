import { bytecode, abi } from "../artifacts/contracts/ens/SystemRegistrar.sol/SystemRegistrar.json";
import { abi as orgFacAbi } from "../artifacts/contracts/OrganizationFactory.sol/OrganizationFactory.json";
import { abi as accessAbi } from "../artifacts/contracts/SystemAccessControl.sol/SystemAccessControl.json";
import { abi as orgAbi } from "../artifacts/contracts/Organization.sol/Organization.json";
import { ethers } from "ethers";
import { TypedEvent } from "../typechain/commons";
require("dotenv").config();

const deployer = process.env.DEPLOYER_KEY ? process.env.DEPLOYER_KEY : "";
const network = process.env.HTTP ? process.env.HTTP : "";

export async function main() {
	const provider = new ethers.providers.JsonRpcProvider(network);
	const admin = new ethers.Wallet(deployer, provider);
	const tx = await admin.sendTransaction({ data: bytecode });
	const receipt = await tx.wait();

	const systemRegistrarInstance = new ethers.Contract(receipt.contractAddress, abi, provider);
	const systemRegistrar = systemRegistrarInstance.connect(admin);
	const tokenFactoryAddress = await systemRegistrar.tokenFactory();
	const organizationFactoryAddress = await systemRegistrar.organizationFactory();
	const walletFactoryAddress = await systemRegistrar.walletFactory();

	const accessAddress = await systemRegistrar.accessControl();
	const accessInstance = new ethers.Contract(accessAddress, accessAbi, provider);
	const access = accessInstance.connect(admin);

	const orgFactoryInstance = new ethers.Contract(organizationFactoryAddress, orgFacAbi, provider);
	const orgFactory = orgFactoryInstance.connect(admin);
	const id = ethers.utils.hexlify(ethers.utils.randomBytes(32));
	const tx2 = await access.grantRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), orgFactory.address);
	await tx2.wait();
	const tx3 = await orgFactory.newOrganization(id, { gasLimit: ethers.BigNumber.from("8000000") });

	const txReceipt = await tx3.wait();

	const searchOrgCreatedEvent = txReceipt.events?.find((e: any) => e.event === "OrganizationCreated");

	const orgCreatedEvent = searchOrgCreatedEvent as TypedEvent<
		[string, string] & { organization: string; role: string }
	>;

	const orgAddress = orgCreatedEvent.args.organization;
	const orgInstance = new ethers.Contract(orgAddress, orgAbi, provider);
	const org = orgInstance.connect(admin);
	const adminRole = await org.ORG_ADMIN_ROLE();
	const tx4 = await org.grantRole(adminRole, admin.address);
	await tx4.wait();
	const zeroRole = ethers.utils.hexlify("0x0000000000000000000000000000000000000000000000000000000000000000");
	await org.authorizeTransfer(zeroRole, zeroRole);

	const userRole = await access.USER_ADMIN();

	const tx5 = await access.grantRole(adminRole, "0x009d9754690b30ea69aea4a32c37f8562c88b4ac");
	await tx5.wait();
	const tx6 = await access.grantRole(userRole, "0x009d9754690b30ea69aea4a32c37f8562c88b4ac");
	await tx6.wait();

	const isManager = await access.isAdminManager();
	const isUser = await access.isUserAdmin();
	console.log({ isManager, isUser });

	console.log({
		systemRegistrar: systemRegistrar.address,
		tokenFactoryAddress,
		organizationFactoryAddress,
		walletFactoryAddress,
		org: orgAddress,
	});
}

main()
	.then(() => process.exit(0))
	.catch((error) => {
		console.error(error);
		process.exit(1);
	});
