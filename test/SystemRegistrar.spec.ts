import { SignerWithAddress } from "@nomiclabs/hardhat-ethers/signers";
import chai, { expect } from "chai";
import { ethers, waffle } from "hardhat";

import { SystemAccessControl, SystemRegistrar, Organization, OrganizationFactory } from "../typechain";
import { getContractFactory } from "./utils";

chai.use(waffle.solidity);

describe("SystemRegistrar - valid actions", () => {
	let registrar: SystemRegistrar,
		alice: SignerWithAddress,
		bob: SignerWithAddress,
		charlie: SignerWithAddress,
		owner: SignerWithAddress,
		org: Organization,
		orgFactory: OrganizationFactory;

	beforeEach(async () => {
		[owner, alice, bob, charlie] = await ethers.getSigners();

		const registrarFactory = await getContractFactory("SystemRegistrar", owner);
		const organizationFactory = await getContractFactory("Organization", owner);
		const organizationFactoryFactory = await getContractFactory("OrganizationFactory", owner);

		registrar = await registrarFactory.deploy();
		await registrar.deployed();
		await registrar.initialize();
		const organizationFactoryAddress = await registrar.organizationFactory();
		orgFactory = organizationFactoryFactory.attach(organizationFactoryAddress);
		const id = ethers.utils.formatBytes32String("test");

		const accessAddress = await registrar.accessControl();
		const access = (await getContractFactory("SystemAccessControl", owner)).attach(accessAddress);

		await access.grantRole(await access.USER_ADMIN(), owner.address);
		await access.grantRole(await access.ADMIN_MANAGER_ROLE(), orgFactory.address);

		await orgFactory.newOrganization(id);
		org = organizationFactory.attach(await registrar.getOrganizationAt(0));
		await org.grantRole(await org.ORG_ADMIN_ROLE(), owner.address);
	});

	it("should properly register Access Control", async () => {
		const accessAddress = await registrar.accessControl();
		const accessControlNode = await registrar.ACCESS_CONTROL_NODE();
		expect(await registrar.addr(accessControlNode)).to.equal(accessAddress);
	});

	it("should return null for non registered contract", async () => {
		const name = ethers.utils.namehash("test.contracts");
		expect(await registrar.addr(name)).to.equal(ethers.constants.AddressZero);
	});

	it("should properly register a contract and re-register it", async () => {
		const testLabel = ethers.utils.id("test");
		await registrar.registerContract(testLabel, alice.address);

		const name = ethers.utils.namehash("test.contracts");

		const newLabel = ethers.utils.id("new");
		await registrar.registerContract(newLabel, alice.address);
		const newName = ethers.utils.namehash("new.contracts");

		expect(await registrar.addr(name)).to.equal(alice.address);
		expect(await registrar.addr(newName)).to.equal(alice.address);
	});

	it("should properly register an organization", async () => {
		const testLabel = ethers.utils.id("test");
		await registrar.registerOrganization(testLabel, alice.address);
		const name = ethers.utils.namehash("test.org");

		const newLabel = ethers.utils.id("new");
		await registrar.registerOrganization(newLabel, alice.address);
		const newName = ethers.utils.namehash("new.org");

		expect(await registrar.addr(name)).to.equal(alice.address);
		expect(await registrar.addr(newName)).to.equal(alice.address);

		expect(await registrar.getOrganizationAt(1)).to.equal(alice.address);
		expect(await registrar.getOrganizationLength()).to.equal(2);

		await registrar.registerOrganization(newLabel, bob.address);
		expect(await registrar.addr(newName)).to.equal(bob.address);
	});

	it("should properly return resolver", async () => {
		const contractNode = await registrar.CONTRACTS_NODE();
		const resolver = await registrar.resolver(contractNode);
		expect(ethers.utils.isAddress(resolver)).to.be.true;
	});
	it("should properly add an id to an account and test the getters", async () => {
		const id = ethers.utils.formatBytes32String("test");
		const id2 = ethers.utils.formatBytes32String("test2");
		const id3 = ethers.utils.formatBytes32String("test3");

		expect(await registrar.registerId(id, org.address, alice.address, [org.address]))
			.to.emit(registrar, "IdRegistered")
			.withArgs(id, org.address, alice.address);

		const address = await registrar.accountIds(id, org.address);
		expect(address).to.equal(alice.address);
		expect(await registrar.idCount()).to.equal("1");
		expect(await registrar.allIds(0)).to.equal(id);

		await registrar.registerId(id, org.address, alice.address, []);
		expect(await registrar.idCount()).to.equal("1");
		expect(await registrar.allIds(0)).to.equal(id);

		const allIdsForEveryOrg = await registrar.getIdForEveryOrg([], id);
		expect(allIdsForEveryOrg[0][0]).to.equal(alice.address);
		expect(allIdsForEveryOrg[1][0]).to.equal(org.address);
		const allIdsForEveryOrgTargeted = await registrar.getIdForEveryOrg([org.address], id);
		expect(allIdsForEveryOrg).to.eql(allIdsForEveryOrgTargeted);

		await registrar.registerId(id2, org.address, bob.address, [org.address]);
		await registrar.registerId(id3, org.address, charlie.address, [org.address]);

		const allIds = await registrar.getAllIds(0, 0);
		expect(allIds[0]).to.equal(id);
		const allIdsTargeted = await registrar.getAllIds(0, 2);
		expect(allIds).to.eql(allIdsTargeted);

		const allIdsTargeted2 = await registrar.getAllIds(1, 2);
		expect([allIds[1], allIds[2]]).to.eql(allIdsTargeted2);

		const allIdsForOrg = await registrar.getAllIdsForOrg(0, 0, []);
		expect(allIdsForOrg[0][0]).to.equal(id);
		expect(allIdsForOrg[1][0][0]).to.equal(alice.address);
		expect(allIdsForOrg[2][0][0]).to.equal(org.address);

		const allIdsForOrgTargeted = await registrar.getAllIdsForOrg(0, 2, [org.address]);
		expect(allIdsForOrg).to.eql(allIdsForOrgTargeted);
	});

	it("should get all orgs", async () => {
		const allOrgs = await registrar.getAllOrgs();
		expect(allOrgs[0]).to.equal(org.address);
	});

	it("should properly register an arbitrary record", async () => {
		const accessAddress = await registrar.accessControl();
		const access = (await getContractFactory("SystemAccessControl", owner)).attach(accessAddress);

		await access.grantRole(await access.USER_ADMIN(), owner.address);
		const testLabel = ethers.utils.id("test");
		const accountNode = await registrar.CONTRACTS_NODE();
		await registrar.registerRecord(testLabel, accountNode);

		const accountResolverAddress = await registrar.resolver(accountNode);
		const resolver = (await getContractFactory("RestrictedResolver", owner)).attach(accountResolverAddress);
		const name = ethers.utils.namehash("test.contracts");
		await resolver["setAddr(bytes32,address)"](name, alice.address);

		expect(await registrar.addr(name)).to.equal(alice.address);
	});

	it("should transfer control to another contract", async () => {
		const testLabel = ethers.utils.namehash("access-control.contracts");
		const ensAddress = await registrar.ens();
		const ens = await ethers.getContractAt("ENS", ensAddress, owner);
		await expect(ens.setSubnodeRecord(testLabel, testLabel, alice.address, alice.address, "0")).revertedWith(
			"Transaction reverted without a reason",
		);
		await registrar.setApprovalForAll(alice.address, true);
		await ens.connect(alice).setSubnodeRecord(testLabel, testLabel, alice.address, alice.address, "0");
		await registrar.setApprovalForAll(alice.address, false);
		await expect(ens.setSubnodeRecord(testLabel, testLabel, alice.address, alice.address, "0")).revertedWith(
			"Transaction reverted without a reason",
		);
	});
});

describe("SystemRegistrar - invalid actions ", () => {
	let registrar: SystemRegistrar, accessControl: SystemAccessControl;
	let alice: SignerWithAddress, owner: SignerWithAddress, org: Organization;
	const testLabel = ethers.utils.id("test");

	beforeEach(async () => {
		[owner, alice] = await ethers.getSigners();

		const registrarFactory = await getContractFactory("SystemRegistrar", owner);
		const organizationFactory = await getContractFactory("Organization", owner);

		registrar = await registrarFactory.deploy();
		await registrar.deployed();
		await registrar.initialize();

		org = await organizationFactory.deploy(registrar.address, owner.address);
		await org.deployed();

		const accessAddress = await registrar.accessControl();
		accessControl = (await getContractFactory("SystemAccessControl", owner)).attach(accessAddress);
	});

	it("should fail to initalize after initalized", async () => {
		await expect(registrar.initialize()).to.be.reverted;
	});

	it("should fail to register a contract from a non manager admin", async () => {
		await expect(registrar.connect(alice).registerContract(testLabel, alice.address)).revertedWith(
			"SystemRegistry: not authorised",
		);

		await accessControl.grantRole(await accessControl.USER_ADMIN(), alice.address);
		await expect(registrar.connect(alice).registerContract(testLabel, alice.address)).revertedWith(
			"SystemRegistry: not authorised",
		);
	});

	it("should fail to register an organization from a non manager admin", async () => {
		await expect(registrar.connect(alice).registerOrganization(testLabel, alice.address)).revertedWith(
			"SystemRegistry: not authorised",
		);

		await accessControl.grantRole(await accessControl.USER_ADMIN(), alice.address);
		await expect(registrar.connect(alice).registerOrganization(testLabel, alice.address)).revertedWith(
			"SystemRegistry: not authorised",
		);
	});

	it("should fail to call set role on reslover directly", async () => {
		const role = ethers.utils.hexlify(ethers.utils.randomBytes(32));
		const node = ethers.utils.hexlify(ethers.utils.randomBytes(32));

		const resolverAddress = await registrar.resolver(await registrar.CONTRACTS_NODE());
		const resolverFactory = await getContractFactory("RestrictedResolver", owner);
		const resolverContract = resolverFactory.attach(resolverAddress);

		await expect(resolverContract.connect(alice).setRole(node, role)).revertedWith("");
	});

	it("should fail to register record and set addr from non admin", async () => {
		const accountNode = await registrar.CONTRACTS_NODE();
		await expect(registrar.connect(alice).registerRecord(testLabel, accountNode)).revertedWith(
			"SystemRegistry: not authorised",
		);

		const accountResolverAddress = await registrar.resolver(accountNode);
		const resolver = (await getContractFactory("RestrictedResolver", owner)).attach(accountResolverAddress);
		const name = ethers.utils.namehash("test.accounts");
		await expect(resolver.connect(alice)["setAddr(bytes32,address)"](name, alice.address)).reverted;
	});

	it("should fail to set approval from non manager admin", async () => {
		await expect(registrar.connect(alice).setApprovalForAll(alice.address, true)).revertedWith(
			"SystemRegistry: not authorised",
		);
	});
	it("should fail to set approval from non manager admin", async () => {
		const id = ethers.utils.formatBytes32String("test");

		await expect(registrar.connect(alice).registerId(id, org.address, alice.address, [])).revertedWith("org admin");
	});
});
