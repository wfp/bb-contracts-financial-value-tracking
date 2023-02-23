import { SignerWithAddress } from "@nomiclabs/hardhat-ethers/signers";
import chai, { expect } from "chai";
import { ethers, waffle } from "hardhat";

import { ExpiringToken, Organization } from "../typechain";
import { checkTotalAccounting, getContractFactory, increaseTime } from "./utils";

chai.use(waffle.solidity);

describe("ExpiringToken", () => {
	let token: ExpiringToken, org: Organization;
	let alice: SignerWithAddress, owner: SignerWithAddress;
	let validFrom: number, validUntil: number;

	const amountToMint = Math.pow(10, 8);
	const decimals = 2;
	const oneDay = 86400;

	beforeEach(async () => {
		[owner, alice] = await ethers.getSigners();

		const expiringTokenFactory = await getContractFactory("ExpiringToken", owner);
		const organizationFactory = await getContractFactory("Organization", owner);
		const registrarFactory = await getContractFactory("SystemRegistrar", owner);

		const ens = await registrarFactory.deploy();
		await ens.deployed();

		org = await organizationFactory.deploy(ens.address, owner.address);
		await org.deployed();

		const block = await ethers.provider.getBlock("latest");
		validFrom = block.timestamp;
		validUntil = block.timestamp + oneDay;

		token = await expiringTokenFactory.deploy(
			"test",
			"test",
			decimals,
			org.address,
			validFrom,
			validUntil,
		);
		await token.deployed();

		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
		await org.authorizeTransfer(ethers.constants.HashZero, ethers.constants.HashZero);
	});

	it("should be valid", async () => {
		const valid = await token.validity();
		expect(valid.validFrom).to.equal(validFrom);
		expect(valid.validUntil).to.equal(validUntil);

		expect(await token.isValid()).to.be.true;
	});

	it("should have base functionality when valid", async () => {
		expect(await token.balanceOf(alice.address)).to.equal(0, "alice should have no tokens to start");

		await expect(token.mint(alice.address, amountToMint))
			.to.emit(token, "Transfer")
			.withArgs(ethers.constants.AddressZero, alice.address, amountToMint);

		expect(await token.balanceOf(alice.address)).to.equal(amountToMint, "alice should have gotten minted");
		await checkTotalAccounting(token, org, owner.address, {
			totalMinted: amountToMint,
			totalBurned: 0,
			accountMinted: amountToMint,
			accountBurned: 0,
			accountBalances: amountToMint,
			spendIn: 0,
			spendOut: 0,
			adjustIn: 0,
			adjustOut: 0
		});

		await expect(token.burn(alice.address, amountToMint))
			.to.emit(token, "Transfer")
			.withArgs(alice.address, ethers.constants.AddressZero, amountToMint);

		expect(await token.balanceOf(alice.address)).to.equal(0, "alice should have no tokens left");
		await checkTotalAccounting(token, org, owner.address, {
			totalMinted: amountToMint,
			totalBurned: amountToMint,
			accountMinted: amountToMint,
			accountBurned: amountToMint,
			accountBalances: 0,
			spendIn: 0,
			spendOut: 0,
			adjustIn: 0,
			adjustOut: 0
		});
	});

	it("should not have base functionality when invalid", async () => {
		await token.mint(alice.address, amountToMint);

		// This helper works for Hardhat chain only.
		await increaseTime(oneDay);

		expect(await token.isValid()).to.be.false;

		await token.mint(alice.address, amountToMint);
		await expect(token.connect(alice).transfer(owner.address, amountToMint)).revertedWith(
			"ExpiringToken: token is not valid",
		);

		await token.updateValidity(validFrom, validUntil + oneDay);
		expect(await token.isValid()).to.be.true;

		await token.connect(alice).transfer(owner.address, amountToMint);
	});

	it("should update validity", async () => {
		await expect(token.updateValidity(validUntil, validUntil + oneDay))
			.to.emit(token, "UpdatedValidity")
			.withArgs(validUntil, validUntil + oneDay);
		expect(await token.isValid()).to.be.false;

		await expect(token.connect(alice).updateValidity(validFrom, validUntil)).revertedWith(
			"ERC20: caller is not authorized",
		);
		await expect(token.updateValidity(0, validUntil)).revertedWith("ExpiringToken: valid from is invalid");
		await expect(token.updateValidity(validUntil, validFrom)).revertedWith(
			"ExpiringToken: valid until is too early",
		);
	});
});
