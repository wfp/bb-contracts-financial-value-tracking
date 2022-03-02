import { SignerWithAddress } from "@nomiclabs/hardhat-ethers/signers";
import chai, { expect } from "chai";
import { ethers, waffle } from "hardhat";

import { Organization, SystemRegistrar, OrganizationFactory } from "../typechain";
import { TypedEvent } from "../typechain/commons";
import { getContractFactory } from "./utils";

chai.use(waffle.solidity);

describe("OrganizationFactory", () => {
	let orgFactory: OrganizationFactory, org: Organization, registrar: SystemRegistrar;
	let alice: SignerWithAddress, owner: SignerWithAddress;

	const role = ethers.utils.hexlify(ethers.utils.randomBytes(32));

	beforeEach(async () => {
		[owner, alice] = await ethers.getSigners();

		const organizationFactory = await getContractFactory("Organization", owner);
		const registrarFactory = await getContractFactory("SystemRegistrar", owner);
		const organizationFactoryFactory = await getContractFactory("OrganizationFactory", owner);

		registrar = await registrarFactory.deploy();
		await registrar.deployed();
		await registrar.initialize();

		org = await organizationFactory.deploy(registrar.address, owner.address);
		await org.deployed();

		const organizationFactoryAddress = await registrar.organizationFactory();
		orgFactory = organizationFactoryFactory.attach(organizationFactoryAddress);

		await org.grantRole(await org.ORG_ADMIN_ROLE(), owner.address);
	});

	it("should deploy new organization", async () => {
		const accessAddress = await registrar.accessControl();
		const access = (await getContractFactory("SystemAccessControl", owner)).attach(accessAddress);

		await access.grantRole(await access.USER_ADMIN(), owner.address);
		await access.grantRole(await access.ADMIN_MANAGER_ROLE(), orgFactory.address);
		const tx = await orgFactory.newOrganization(role);
		const txReceipt = await tx.wait();
		const searchOrgCreatedEvent = txReceipt.events?.find((e) => e.event === "OrganizationCreated");
		expect(searchOrgCreatedEvent).to.exist;

		const orgCreatedEvent = searchOrgCreatedEvent as TypedEvent<
			[string, string] & { organization: string; role: string }
		>;

		const orgAddress = orgCreatedEvent.args.organization;
		const org = (await getContractFactory("Organization", owner)).attach(orgAddress);

		expect(await org.hasToken(alice.address)).to.be.false;

		await expect(orgFactory.newOrganization(role)).to.emit(orgFactory, "OrganizationCreated");
	});

	it("should fail to deploy a new wallet", async () => {
		await expect(orgFactory.connect(alice).newOrganization(role)).revertedWith(
			"OrganizationFactory: not a manager admin",
		);
	});

	it("should properly return registrar", async () => {
		expect(await orgFactory.registrar()).to.equal(registrar.address);
	});
});
