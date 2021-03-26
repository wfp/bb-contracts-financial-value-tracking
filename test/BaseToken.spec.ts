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
	const category = ethers.utils.hexlify(ethers.utils.randomBytes(32));

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();

		const baseTokenFactory = await getContractFactory("BaseToken", owner);
		const organizationFactory = await getContractFactory("Organization", owner);
		const registrarFactory = await getContractFactory("SystemRegistrar", owner);

		const registrar = await registrarFactory.deploy();
		await registrar.deployed();

		org = await organizationFactory.deploy(registrar.address);
		await org.deployed();

		token = await baseTokenFactory.deploy(category, "test", "test", decimals, org.address);
		await token.deployed();

		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
		await org.authorizeTransfer(ethers.constants.HashZero, ethers.constants.HashZero);
	});

	it("should return organization", async () => {
		expect(await token.organization()).to.equal(org.address);
	});

	it("should get decimals", async () => {
		expect(await token.decimals()).to.equal(decimals);
	});

	it("should add remove and return catagories", async () => {
		const category2 = ethers.utils.hexlify(ethers.utils.randomBytes(32));

		await expect(token.addCategory(category2)).to.emit(token, "AddedCategory").withArgs(category2);
		expect(await token.categories()).to.deep.equal([category, category2]);

		await expect(token.removeCategory(category2)).to.emit(token, "RemovedCategory").withArgs(category2);
		expect(await token.categories()).to.deep.equal([category]);
	});

	it("should mint then burn", async () => {
		const balanceOfAliceBefore = await token.balanceOf(alice.address);
		await expect(token.mint(alice.address, amountToMint))
			.to.emit(token, "Minted")
			.withArgs(alice.address, amountToMint);

		const balanceOfAliceAfter = await token.balanceOf(alice.address);
		await checkTotalAccounting(token, org, owner.address, {
			totalMinted: amountToMint,
			totalBurned: 0,
			accountMinted: amountToMint,
			accountBurned: 0,
			accountBalances: amountToMint,
		});

		expect(balanceOfAliceBefore).to.equal(0, "alice should have no tokens to start");
		expect(balanceOfAliceAfter).to.equal(amountToMint, "alice should have gotten minted");

		await expect(token.burn(alice.address, amountToMint))
			.to.emit(token, "Burned")
			.withArgs(alice.address, amountToMint);

		expect(await token.balanceOf(alice.address)).equal(0, "alice should have no tokens left");
		await checkTotalAccounting(token, org, owner.address, {
			totalMinted: amountToMint,
			totalBurned: amountToMint,
			accountMinted: amountToMint,
			accountBurned: amountToMint,
			accountBalances: 0,
		});
	});

	it("should mint then send", async () => {
		const halfAmountToMint = amountToMint / 2;

		await token.mint(alice.address, amountToMint);

		await expect(token.send(alice.address, bob.address, halfAmountToMint, true))
			.to.emit(token, "Transfer")
			.withArgs(alice.address, bob.address, halfAmountToMint);

		await expect(token.send(alice.address, owner.address, amountToMint, true)).revertedWith(
			"ERC20: transfer amount exceeds balance",
		);

		await checkAllBalances(token, alice.address, halfAmountToMint);
		await checkAllBalances(token, bob.address, halfAmountToMint);

		await token.connect(bob).approve(alice.address, halfAmountToMint);
		await token.connect(alice).transferFrom(bob.address, alice.address, halfAmountToMint);

		await checkAllBalances(token, alice.address, amountToMint);
		await checkAllBalances(token, bob.address, 0);
	});
});

describe("BaseToken - invalid actions", () => {
	let token: BaseToken, alice: SignerWithAddress, bob: SignerWithAddress, owner: SignerWithAddress, org: Organization;

	const category = ethers.utils.hexlify(ethers.utils.randomBytes(32));
	const decimals = 2;
	const amountToMint = Math.pow(10, 8);

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();

		const baseTokenFactory = await getContractFactory("BaseToken", owner);
		const organizationFactory = await getContractFactory("Organization", owner);
		const registrarFactory = await getContractFactory("SystemRegistrar", owner);

		const registrar = await registrarFactory.deploy();
		await registrar.deployed();

		org = await organizationFactory.deploy(registrar.address);
		await org.deployed();

		token = await baseTokenFactory.deploy(category, "test", "test", decimals, org.address);
		await token.deployed();

		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
	});

	it("should fail to transfer more than owned", async () => {
		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
		await org.authorizeTransfer(ethers.constants.HashZero, ethers.constants.HashZero);

		await expect(token.send(alice.address, bob.address, 1, true)).revertedWith(
			"ERC20: transfer amount exceeds balance",
		);
		await expect(token.connect(alice).mint(alice.address, 1)).revertedWith("ERC20: caller is not authorized");
		await expect(token.connect(alice).burn(alice.address, 1)).revertedWith("ERC20: caller is not authorized");
	});

	it("should fail transfer and transfer from", async () => {
		await expect(token.transfer(alice.address, 1)).revertedWith("ERC20: transfer is not authorized");
		await expect(token.transferFrom(alice.address, bob.address, 1)).revertedWith(
			"ERC20: transfer is not authorized",
		);
	});

	it("should fail to add and remove catagories from non admin", async () => {
		await expect(token.connect(alice).addCategory(category)).revertedWith("ERC20: caller is not authorized");
		await expect(token.connect(alice).removeCategory(category)).revertedWith("ERC20: caller is not authorized");
	});

	it("should fail all paused calls", async () => {
		await org.pause()
		await expect(token.transfer(alice.address, amountToMint)).revertedWith("transaction: revert Pausable: paused");
		await expect(token.transferFrom(alice.address, alice.address, amountToMint)).revertedWith("transaction: revert Pausable: paused");
		await expect(token.send(alice.address, bob.address, amountToMint, true)).revertedWith("transaction: revert Pausable: paused");
		await expect(token.mint(alice.address, amountToMint)).revertedWith("transaction: revert Pausable: paused");
		await expect(token.burn(alice.address, amountToMint)).revertedWith("transaction: revert Pausable: paused");
		await expect(token.addCategory(category)).revertedWith("transaction: revert Pausable: paused");
		await expect(token.removeCategory(category)).revertedWith("transaction: revert Pausable: paused");
	});
});
