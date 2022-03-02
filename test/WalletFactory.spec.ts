import { SignerWithAddress } from "@nomiclabs/hardhat-ethers/signers";
import chai, { expect } from "chai";
import { ethers, waffle } from "hardhat";

import { Organization, SystemRegistrar, WalletFactory } from "../typechain";
import { TypedEvent } from "../typechain/commons";
import { getContractFactory } from "./utils";

chai.use(waffle.solidity);

describe("WalletFactory", () => {
	let walletFactory: WalletFactory, org: Organization, registrar: SystemRegistrar;
	let alice: SignerWithAddress, owner: SignerWithAddress;

	const role = ethers.utils.hexlify(ethers.utils.randomBytes(32));

	beforeEach(async () => {
		[owner, alice] = await ethers.getSigners();

		const organizationFactory = await getContractFactory("Organization", owner);
		const registrarFactory = await getContractFactory("SystemRegistrar", owner);
		const walletFactoryFactory = await getContractFactory("WalletFactory", owner);

		registrar = await registrarFactory.deploy();
		await registrar.deployed();
		await registrar.initialize();

		org = await organizationFactory.deploy(registrar.address, owner.address);
		await org.deployed();

		const walletFactoryAddress = await registrar.walletFactory();
		walletFactory = walletFactoryFactory.attach(walletFactoryAddress);

		await org.grantRole(await org.ORG_ADMIN_ROLE(), owner.address);
	});

	it("should deploy new wallet", async () => {
		const accessAddress = await registrar.accessControl();
		const access = (await getContractFactory("SystemAccessControl", owner)).attach(accessAddress);

		await access.grantRole(await access.USER_ADMIN(), owner.address);

		const tx = await walletFactory.newWallet(role);
		const txReceipt = await tx.wait();
		const searchWalletCreatedEvent = txReceipt.events?.find((e) => e.event === "ProxyWalletCreated");
		expect(searchWalletCreatedEvent).to.exist;

		const walletCreatedEvent = searchWalletCreatedEvent as TypedEvent<
			[string, string] & { wallet: string; role: string }
		>;

		const walletAddress = walletCreatedEvent.args.wallet;
		const wallet = (await getContractFactory("ProxyWallet", owner)).attach(walletAddress);

		expect(await wallet.isAuthorized(alice.address, alice.address)).to.be.false;

		await expect(walletFactory.newWallet(role)).to.emit(walletFactory, "ProxyWalletCreated");
	});

	it("should fail to deploy a new wallet", async () => {
		await expect(walletFactory.connect(alice).newWallet(role)).revertedWith("WalletFactory: not a user admin");
	});

	it("should properly return registrar", async () => {
		expect(await walletFactory.registrar()).to.equal(registrar.address);
	});
});
