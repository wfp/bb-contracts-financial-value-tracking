import { SignerWithAddress } from "@nomiclabs/hardhat-ethers/signers";
import chai, { expect } from "chai";
import { ethers, waffle } from "hardhat";

import { BaseToken, Organization } from "../typechain";
import { checkAllBalances, checkTotalAccounting, getContractFactory } from "./utils";

chai.use(waffle.solidity);

describe("BaseToken - valid actions", () => {
	let token: BaseToken, alice: SignerWithAddress, bob: SignerWithAddress, owner: SignerWithAddress, org: Organization;

	const amountToMint = Math.pow(10, 8);
	const decimals = 2;

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();

		const baseTokenFactory = await getContractFactory("BaseToken", owner);
		const organizationFactory = await getContractFactory("Organization", owner);
		const registrarFactory = await getContractFactory("SystemRegistrar", owner);

		const registrar = await registrarFactory.deploy();
		await registrar.deployed();
		await registrar.initialize();

		org = await organizationFactory.deploy(registrar.address, owner.address);
		await org.deployed();

		token = await baseTokenFactory.deploy("test", "test", decimals, org.address);
		await token.deployed();

		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
		await org.authorizeTransfer(ethers.constants.HashZero, ethers.constants.HashZero);
	});

	it("should return organization", async () => {
		expect(await token.organization()).to.equal(org.address);
	});

	it("should return 0 for validty", async () => {
		const valid = await token.validity();
		expect(valid.validFrom).to.equal(0);
		expect(valid.validUntil).to.equal(0);
	});

	it("should set metadata", async () => {
		const metadata = ethers.utils.formatBytes32String("test")
		expect(await token.setMetadata(metadata)).to.emit(token, "MetadataChange").withArgs(metadata)
		expect(await token.metadata()).to.equal(metadata);
	});

	it("should get decimals", async () => {
		expect(await token.decimals()).to.equal(decimals);
	});

	it("should mint then burn", async () => {
		const balanceOfAliceBefore = await token.balanceOf(alice.address);
		await expect(token.mint(alice.address, amountToMint))
			.to.emit(token, "Transfer")
			.withArgs(ethers.constants.AddressZero, alice.address, amountToMint);

		const balanceOfAliceAfter = await token.balanceOf(alice.address);
		await checkTotalAccounting(token, org, owner.address, {
			totalMinted: amountToMint,
			totalBurned: 0,
			accountMinted: amountToMint,
			accountBurned: 0,
			accountBalances: amountToMint,
			spendIn: 0,
			spendOut: 0,
			adjustIn: 0,
			adjustOut: 0,
		});

		expect(balanceOfAliceBefore).to.equal(0, "alice should have no tokens to start");
		expect(balanceOfAliceAfter).to.equal(amountToMint, "alice should have gotten minted");

		await expect(token.burn(alice.address, amountToMint))
			.to.emit(token, "Transfer")
			.withArgs(alice.address, ethers.constants.AddressZero, amountToMint);

		expect(await token.balanceOf(alice.address)).equal(0, "alice should have no tokens left");
		await checkTotalAccounting(token, org, owner.address, {
			totalMinted: amountToMint,
			totalBurned: amountToMint,
			accountMinted: amountToMint,
			accountBurned: amountToMint,
			accountBalances: 0,
			spendIn: 0,
			spendOut: 0,
			adjustIn: 0,
			adjustOut: 0,
		});
	});

	it("should mint then send", async () => {
		const halfAmountToMint = amountToMint / 2;

		await token.mint(alice.address, amountToMint);

		await expect(token.forceTransfer(alice.address, bob.address, halfAmountToMint, true, false))
			.to.emit(token, "Transfer")
			.withArgs(alice.address, bob.address, halfAmountToMint);

		await expect(token.forceTransfer(alice.address, owner.address, amountToMint, true, false)).revertedWith(
			"ERC20: transfer amount exceeds balance",
		);

		await checkAllBalances(token, alice.address, halfAmountToMint);
		await checkAllBalances(token, bob.address, halfAmountToMint);

		await token.connect(bob).approve(alice.address, halfAmountToMint);
		await token.connect(alice).transferFrom(bob.address, alice.address, halfAmountToMint);

		await checkAllBalances(token, alice.address, amountToMint);
		await checkAllBalances(token, bob.address, 0);

		await checkTotalAccounting(token, org, owner.address, {
			totalMinted: amountToMint,
			totalBurned: 0,
			accountMinted: amountToMint,
			accountBurned: 0,
			accountBalances: amountToMint,
			spendIn: amountToMint,
			spendOut: amountToMint,
			adjustIn: 0,
			adjustOut: 0,
		});
	});
	it("should change accounting while in editing", async () => {
		await token.edit(true);
		const role = await org.userRole(owner.address);
		expect(await token.setRoleAccounting(role, 1, 1, 1, 1, 1, 1))
			.to.emit(token, "RoleAccountingEdited")
			.withArgs(role, 1, 1, 1, 1, 1, 1);
		expect(await token.setGlobalAccounting(1, 1))
			.to.emit(token, "GlobalAccountingEdited")
			.withArgs(1, 1);
		await checkTotalAccounting(token, org, owner.address, {
			totalMinted: 1,
			totalBurned: 1,
			accountMinted: 1,
			accountBurned: 1,
			accountBalances: 1,
			spendIn: 1,
			spendOut: 1,
			adjustIn: 1,
			adjustOut: 1,
		});
	});
	it("should change organization", async () => {
		await token.changeOrganization(alice.address);
		const org = await token.organization();
		expect(org).to.equal(alice.address);
	});
});

describe("BaseToken - invalid actions", () => {
	let token: BaseToken, alice: SignerWithAddress, bob: SignerWithAddress, owner: SignerWithAddress, org: Organization;

	const decimals = 2;
	const amountToMint = Math.pow(10, 8);
	const role = ethers.utils.hexlify(ethers.utils.randomBytes(32));
	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();

		const baseTokenFactory = await getContractFactory("BaseToken", owner);
		const organizationFactory = await getContractFactory("Organization", owner);
		const registrarFactory = await getContractFactory("SystemRegistrar", owner);

		const registrar = await registrarFactory.deploy();
		await registrar.deployed();
		await registrar.initialize();

		org = await organizationFactory.deploy(registrar.address, owner.address);
		await org.deployed();

		token = await baseTokenFactory.deploy("test", "test", decimals, org.address);
		await token.deployed();

		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
	});

	it("should fail to transfer more than owned", async () => {
		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
		await org.authorizeTransfer(ethers.constants.HashZero, ethers.constants.HashZero);

		await expect(token.forceTransfer(alice.address, bob.address, 1, true, false)).revertedWith(
			"ERC20: transfer amount exceeds balance",
		);
		await expect(token.connect(alice).mint(alice.address, 1)).revertedWith("ERC20: caller is not authorized");
		await expect(token.connect(alice).burn(alice.address, 1)).revertedWith("ERC20: caller is not authorized");
	});

	it("should fail transfer and transfer from", async () => {
		// Breaks here, see https://github.com/nomiclabs/hardhat/issues/1227
		await expect(token.transfer(alice.address, 1)).to.be.reverted;
		await expect(token.transferFrom(alice.address, bob.address, 1)).to.be.reverted;
	});

	it("should fail all paused calls", async () => {
		await org.pause();
		await expect(token.transfer(alice.address, amountToMint)).revertedWith("paused");
		await expect(token.transferFrom(alice.address, alice.address, amountToMint)).revertedWith(
			"paused",
		);
		await expect(token.forceTransfer(alice.address, bob.address, amountToMint, true, false)).revertedWith(
			"paused",
		);
		await expect(token.mint(alice.address, amountToMint)).revertedWith("paused");
		await expect(token.burn(alice.address, amountToMint)).revertedWith("paused");
	});
	it("should fail all setting accounting when not editing and also from not admin", async () => {
		await expect(token.setRoleAccounting(role, 0, 0, 0, 0, 0, 0)).revertedWith("Token: not editing");
		await expect(token.setGlobalAccounting(0, 0)).revertedWith("Token: not editing");

		await token.edit(true);

		await expect(token.connect(alice).setRoleAccounting(role, 0, 0, 0, 0, 0, 0)).revertedWith(
			"ERC20: caller is not authorized",
		);
		await expect(token.connect(alice).setGlobalAccounting(0, 0)).revertedWith("ERC20: caller is not authorized");
	});
	it("should fail to set the state to editing from non manager admin", async () => {
		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, alice.address);
		await expect(token.connect(alice).edit(true)).revertedWith("ERC20: caller is not authorized");
	});
	it("should fail to set the state to editing from non manager admin", async () => {
		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, alice.address);
		await expect(token.connect(alice).changeOrganization(alice.address)).revertedWith(
			"ERC20: caller is not authorized",
		);
	});
	it("should fail to set metadata from non admin", async () => {
		const metadata = ethers.utils.formatBytes32String("test")
		await expect(token.connect(alice).setMetadata(metadata)).revertedWith(
			"ERC20: caller is not authorized",
		);
	});
});

describe("BaseToken - invalid deployment", () => {
	it("should fail for zero address _org", async () => {
		const [owner] = await ethers.getSigners();
		const baseTokenFactory = await getContractFactory("BaseToken", owner);
		await expect(baseTokenFactory.deploy("error", "error", 2, ethers.constants.AddressZero)).revertedWith(
			"Organization address cannot be the zero address.");
	});
});
