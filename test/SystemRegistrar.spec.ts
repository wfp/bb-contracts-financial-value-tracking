import { SignerWithAddress } from "@nomiclabs/hardhat-ethers/signers";
import chai, { expect } from "chai";
import { ethers, waffle } from "hardhat";

import { SystemAccessControl, SystemRegistrar } from "../typechain";
import { getContractFactory } from "./utils";

chai.use(waffle.solidity);

describe("SystemRegistrar - valid actions", () => {
	let registrar: SystemRegistrar, alice: SignerWithAddress, owner: SignerWithAddress;

	beforeEach(async () => {
		[owner, alice] = await ethers.getSigners();

		const registrarFactory = await getContractFactory("SystemRegistrar", owner);
		registrar = await registrarFactory.deploy();
		await registrar.deployed();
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

	it("should properly register a contract", async () => {
		const testLabel = ethers.utils.id("test");
		await registrar.registerContract(testLabel, alice.address);

		const name = ethers.utils.namehash("test.contracts");
		expect(await registrar.addr(name)).to.equal(alice.address);
	});

	it("should properly register an organization", async () => {
		const testLabel = ethers.utils.id("test");
		await registrar.registerOrganization(testLabel, alice.address);
		const name = ethers.utils.namehash("test.org");

		expect(await registrar.addr(name)).to.equal(alice.address);
		expect(await registrar.getOrganizationAt(0)).to.equal(alice.address)
		expect(await registrar.getOrganizationLength()).to.equal(1)
	});

	it("should properly return resolver", async () => {
		const contractNode = await registrar.CONTRACTS_NODE();
		const resolver = await registrar.resolver(contractNode);
		expect(ethers.utils.isAddress(resolver)).to.be.true;
	});
	it("should properly add an id to an account", async () => {
		const id = ethers.utils.formatBytes32String("test")

		expect(await registrar.registerId(id, alice.address)).to.emit(registrar, "IdRegistered")
		.withArgs(id, alice.address);;
		const address = await registrar.accountIds(id);
		expect(address).to.equal(alice.address);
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
	let alice: SignerWithAddress, owner: SignerWithAddress;
	const testLabel = ethers.utils.id("test");

	beforeEach(async () => {
		[owner, alice] = await ethers.getSigners();

		const registrarFactory = await getContractFactory("SystemRegistrar", owner);
		registrar = await registrarFactory.deploy();
		await registrar.deployed();

		const accessAddress = await registrar.accessControl();
		accessControl = (await getContractFactory("SystemAccessControl", owner)).attach(accessAddress);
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
		const id = ethers.utils.formatBytes32String("test")

		await expect(registrar.connect(alice).registerId(id, alice.address)).revertedWith(
			"SystemRegistry: not authorised",
		);
	});
});
