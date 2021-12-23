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
	admin: any,
	fromRole: string,
	toRole: string,
) => {
	const tx = await organization.methods.authorizeTransfer(fromRole, toRole).send({
		from: admin.address,
		nonce: nonceManager.getNext(admin.address),
		gasLimit: ethers.BigNumber.from("20000000"),
	});
	nonceManager.addTx(tx.hash, admin.address, nonceManager.getCurrent(admin.address));
	nonceManager.setMined(tx.hash);
};

export async function addOrganizations(
	admin: any,
	provider: any,
	organizations: string[],
	systemRegistrar: SystemRegistrar,
	access: any,
	nonceManager: NonceManager,
): Promise<any> {
	const orgFactoryAddress = await systemRegistrar.methods.organizationFactory().call();

	const org = new provider.eth.Contract(abi, orgFactoryAddress);
	const tx = await access.methods
		.grantRole(await systemRegistrar.methods.ADMIN_MANAGER_ROLE().call(), orgFactoryAddress)
		.send({
			from: admin.address,
			nonce: nonceManager.getNext(admin.address),
			gas: ethers.BigNumber.from("20000000"),
		});
	nonceManager.addTx(tx.transactionHash, admin.address, nonceManager.getCurrent(admin.address));
	nonceManager.setMined(tx.transactionHash);
	await provider.eth.getTransactionReceipt(tx.transactionHash);
	const orgAddresses: OrgAddresses[] = [];
	for (let i = 0; i < organizations.length; i++) {
		//TODO verify org naming
		const orgName = `${organizations[i].split("-")[0]}-${organizations[i].split("-")[1]}`;
		console.log({ orgName });
		const label = ethers.utils.id(orgName.toLowerCase());
		const tx = await org.methods.newOrganization(label).send({
			from: admin.address,
			nonce: nonceManager.getNext(admin.address),
			gas: ethers.BigNumber.from("20000000"),
		});
		const txReceipt = await provider.eth.getTransactionReceipt(tx.transactionHash);
		nonceManager.addTx(tx.transactionHash, admin.address, nonceManager.getCurrent(admin.address));
		nonceManager.setMined(tx.transactionHash);

		const address = txReceipt.logs[7].topics[1].substr(0,2) + txReceipt.logs[7].topics[1].substr(26);
		const organization = new provider.eth.Contract(orgAbi, address);

		const adminRole = await organization.methods.ORG_ADMIN_ROLE().call();

		const tx2 = await organization.methods.grantRole(adminRole, admin.address).send({
			from: admin.address,
			nonce: nonceManager.getNext(admin.address),
			gas: ethers.BigNumber.from("20000000"),
		});
		nonceManager.addTx(tx2.transactionHash, admin.address, nonceManager.getCurrent(admin.address));
		nonceManager.setMined(tx2.transactionHash);
		await authorizeTransfers(organization, nonceManager, admin, benificiaryRole, benificiaryRole);
		await authorizeTransfers(organization, nonceManager, admin, benificiaryRole, vendorRole);
		await authorizeTransfers(organization, nonceManager, admin, vendorRole, vendorRole);
		await authorizeTransfers(organization, nonceManager, admin, vendorRole, benificiaryRole);

		orgAddresses.push({ address, label, name: orgName });
	}
	return orgAddresses;
}
