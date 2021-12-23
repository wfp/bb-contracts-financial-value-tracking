import { abi } from "../../artifacts/contracts/OrganizationFactory.sol/OrganizationFactory.json";
import { abi as orgAbi } from "../../artifacts/contracts/Organization.sol/Organization.json";
import { TypedEvent } from "../../typechain/commons";
import { SystemAccessControl, SystemRegistrar, Organization } from "../../typechain";
import { OrgAddresses } from "../data-types";
import { ethers } from "ethers";
import { Wallet } from "ethers";
import { NonceManager } from "../benchmarks/nonce-manager";
import { sleepIf } from "./helpers";


const benificiaryRole = "0x8cadce1490c0b220d05eff2ad7498d2416b857f86be59313862f4e1459aa9cfc";
const vendorRole = "0x0aaf57387812c7f832412470a57567b5648a930069be49aa9c98d04f88520d34";

const authorizeTransfers = async (
	organization: any,
	nonceManager: NonceManager,
	admin: Wallet,
	fromRole: string,
	toRole: string,
) => {
	const tx = await organization.authorizeTransfer(fromRole, toRole, {
		nonce: nonceManager.getNext(admin.address),
		gasLimit: ethers.BigNumber.from("20000000"),
	});
	nonceManager.addTx(tx.hash, admin.address, nonceManager.getCurrent(admin.address));
	nonceManager.setMined(tx.hash);
};

export async function addOrganizations(
	admin: Wallet,
	provider: any,
	organizations: string[],
	systemRegistrar: SystemRegistrar,
	access: any,
	nonceManager: NonceManager,
): Promise<any> {

	const orgFactoryAddress = await systemRegistrar.organizationFactory();
	const orgFactory = new ethers.Contract(orgFactoryAddress, abi, provider);
	const org = orgFactory.connect(admin);
	const tx = await access.grantRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), org.address, {
		nonce: nonceManager.getNext(admin.address),
	});
	nonceManager.addTx(tx.hash, admin.address, nonceManager.getCurrent(admin.address));
	nonceManager.setMined(tx.hash);
	await tx.wait();
	const orgAddresses: OrgAddresses[] = [];
	for (let i = 0; i < organizations.length; i++) {
		//TODO verify org naming
		const orgName = `${organizations[i].split("-")[0]}-${organizations[i].split("-")[1]}`;
		console.log({ orgName })
		const label = ethers.utils.id(orgName.toLowerCase());
		const tx = await org.newOrganization(label, {
			nonce: nonceManager.getNext(admin.address),
			gasLimit: ethers.BigNumber.from("20000000"),
		});
		const txReceipt = await tx.wait();
		nonceManager.addTx(tx.hash, admin.address, nonceManager.getCurrent(admin.address));
		nonceManager.setMined(tx.hash);
		const searchOrgCreatedEvent = txReceipt.events?.find((e: any) => e.event === "OrganizationCreated");

		const orgCreatedEvent = searchOrgCreatedEvent as TypedEvent<
			[string, string] & { organization: string; role: string }
		>;

		const address = orgCreatedEvent.args.organization;
		const orgInstance = new ethers.Contract(address, orgAbi, provider);
		const organization = orgInstance.connect(admin);

		const adminRole = await organization.ORG_ADMIN_ROLE();
		const tx2 = await organization.grantRole(adminRole, admin.address, {
			nonce: nonceManager.getNext(admin.address),
			gasLimit: ethers.BigNumber.from("20000000"),
		});
		nonceManager.addTx(tx2.hash, admin.address, nonceManager.getCurrent(admin.address));
		nonceManager.setMined(tx2.hash);
		await authorizeTransfers(organization, nonceManager, admin, benificiaryRole, benificiaryRole);
		await authorizeTransfers(organization, nonceManager, admin, benificiaryRole, vendorRole);
		await authorizeTransfers(organization, nonceManager, admin, vendorRole, vendorRole);
		await authorizeTransfers(organization, nonceManager, admin, vendorRole, benificiaryRole);

		orgAddresses.push({ address, label, name: orgName });
	}
	return orgAddresses;
}
