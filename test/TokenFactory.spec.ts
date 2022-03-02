import { SignerWithAddress } from "@nomiclabs/hardhat-ethers/signers";
import chai, { expect } from "chai";
import { ethers, waffle } from "hardhat";

import { Organization, TokenFactory } from "../typechain";
import { getContractFactory } from "./utils";

chai.use(waffle.solidity);

describe("TokenFactory", () => {
	let tokenFactory: TokenFactory, org: Organization;
	let alice: SignerWithAddress, owner: SignerWithAddress;

	const oneDay = 86400;
	const decimals = 2;
	const tokenId = ethers.utils.hexlify(ethers.utils.randomBytes(32));

	beforeEach(async () => {
		[owner, alice] = await ethers.getSigners();

		const organizationFactory = await getContractFactory("Organization", owner);
		const registrarFactory = await getContractFactory("SystemRegistrar", owner);
		const tokenFactoryFactory = await getContractFactory("TokenFactory", owner);

		const ens = await registrarFactory.deploy();
		await ens.deployed();
		await ens.initialize();

		org = await organizationFactory.deploy(ens.address, owner.address);
		await org.deployed();

		const tokenFactoryAddress = await ens.tokenFactory();
		tokenFactory = tokenFactoryFactory.attach(tokenFactoryAddress);

		await org.grantRole(await org.ORG_ADMIN_ROLE(), owner.address);
	});

	it("should deploy perp token", async () => {
		await expect(
			await tokenFactory.newPerpetualToken(tokenId, "test", "test", decimals, org.address),
		).to.emit(tokenFactory, "PerpetualTokenCreated");

		const tokenAddress = await org.getTokenById(tokenId);
		const token = (await getContractFactory("BaseToken", owner)).attach(tokenAddress);

		expect(await token.organization()).to.equal(org.address);
	});

	it("should deploy unique token", async () => {
		await expect(
			await tokenFactory.newUniqueToken(tokenId, "test", "test", org.address, false),
		).to.emit(tokenFactory, "UniqueTokenCreated");

		const tokenAddress = await org.getTokenById(tokenId);
		const token = (await getContractFactory("UniqueToken", owner)).attach(tokenAddress);

		expect(await token.organization()).to.equal(org.address);
	});

	it("should deploy expiring token", async () => {
		const block = await ethers.provider.getBlock("latest");
		const validFrom = block.timestamp;
		const validUntil = block.timestamp + oneDay;

		await expect(
			await tokenFactory.newExpiringToken(
				tokenId,
				"test",
				"test",
				decimals,
				org.address,
				validFrom,
				validUntil,
			),
		).to.emit(tokenFactory, "ExpiringTokenCreated");

		const tokenAddress = await org.getTokenById(tokenId);
		const token = (await getContractFactory("ExpiringToken", owner)).attach(tokenAddress);

		expect(await token.organization()).to.equal(org.address);
		expect(await token.isValid()).to.be.true;
	});

	it("should fail to deploy perp token from non admin", async () => {
		await expect(
			tokenFactory.connect(alice).newPerpetualToken(tokenId, "test", "test", decimals, org.address),
		).revertedWith("TokenFactory: not an organization admin");
	});

	it("should fail to deploy expiring token from non admin", async () => {
		await expect(
			tokenFactory
				.connect(alice)
				.newExpiringToken(tokenId, "test", "test", decimals, org.address, 1, 2),
		).revertedWith("TokenFactory: not an organization admin");
	});
	it("should fail to deploy unique token from non admin", async () => {
		await expect(
			tokenFactory
				.connect(alice)
				.newUniqueToken(tokenId, "test", "test", org.address, true),
		).revertedWith("TokenFactory: not an organization admin");
	});
});
