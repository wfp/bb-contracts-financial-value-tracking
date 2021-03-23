import chai from "chai";
import { ethers, waffle, artifacts } from "hardhat";
import "@nomiclabs/hardhat-ethers";
import "@nomiclabs/hardhat-waffle";
chai.use(waffle.solidity);
import { expect, assert } from "chai";
import should from "should";
import { checkAllBalances, checkTotalAccounting } from "./utils";

describe("Base Token Positive tests", function () {
	let token: any, alice: any, bob: any, owner: any, org: any;
	const amountToMint = "1000000000000000000";
	const halfAmountToMint = (Number(amountToMint) / 2).toString();
	const quarterAmountToMint = (Number(amountToMint) / 4).toString();

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();
		const role = "0x0000000000000000000000000000000000000000000000000000000000000000"
		const category = "0x0000000000000000000000000000000000000000000000000000000000000001"
		const ENS = await artifacts.readArtifact("SystemRegistrar");
		const ens = await waffle.deployContract(owner, ENS, []);
		await ens.deployed();

		const ORG = await artifacts.readArtifact("Organization");
		org = await waffle.deployContract(owner, ORG, [ens.address]);
		await org.deployed();

		const Token = await artifacts.readArtifact("BaseToken");
		token = await waffle.deployContract(owner, Token, [category, "test", "test", org.address]);
		await token.deployed();
		const adminRole = await org.ORG_ADMIN_ROLE()
		await org.grantRole(adminRole, owner.address)
		await org.authorizeTransfer(role, role)
	});
	it("should return organization", async function () {
		const organization = await token.organization();
		assert.equal(organization, org.address);
	});
	it("should get decimals", async function () {
		const decimals = await token.decimals();
		assert.equal(decimals.toString(), "2");
	});

	it("should mint then burn", async function () {
		const balanceOfAliceBefore = await token.balanceOf(alice.address);
		await expect(token.mint(alice.address, amountToMint))
			.to.emit(token, "Minted")
			.withArgs(alice.address, amountToMint);
		const balanceOfAliceAfter = await token.balanceOf(alice.address);
		await checkTotalAccounting(assert, token, org, owner.address, {
			totalMinted: amountToMint,
			totalBurned: "0",
			accountMinted: amountToMint,
			accountBurned: "0",
			accountBalances: amountToMint,
		});
		assert.equal(balanceOfAliceBefore.toString(), "0", "alice should have no tokens to start");
		assert.equal(balanceOfAliceAfter.toString(), amountToMint, "alice should have gotten minted");

		await expect(token.burn(alice.address, amountToMint))
			.to.emit(token, "Burned")
			.withArgs(alice.address, amountToMint);
		const balanceOfAliceAfterBurn = await token.balanceOf(alice.address);

		assert.equal(balanceOfAliceAfterBurn.toString(), "0", "alice should have no tokens left");
		await checkTotalAccounting(assert, token, org, owner.address, {
			totalMinted: amountToMint,
			totalBurned: amountToMint,
			accountMinted: amountToMint,
			accountBurned: amountToMint,
			accountBalances: "0",
		});
	});

	it("should mint then send", async function () {
		await token.mint(alice.address, amountToMint);

		await expect(token.send(alice.address, bob.address, halfAmountToMint, true))
			.to.emit(token, "Transfer")
			.withArgs(alice.address, bob.address, halfAmountToMint);

		try {
			await token.send(alice.address, owner.address, amountToMint, true);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert ERC20: transfer amount exceeds balance");
		}

		await checkAllBalances(assert, token, alice.address, halfAmountToMint);
		await checkAllBalances(assert, token, bob.address, halfAmountToMint);
});
})

describe("Base Token Negative tests", function () {
	let token: any, alice: any, bob: any, owner: any, org: any

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();

		const category = "0x0000000000000000000000000000000000000000000000000000000000000001"
		const ENS = await artifacts.readArtifact("SystemRegistrar");
		const ens = await waffle.deployContract(owner, ENS, []);
		await ens.deployed();

		const ORG = await artifacts.readArtifact("Organization");
		org = await waffle.deployContract(owner, ORG, [ens.address]);
		await org.deployed();

		const Token = await artifacts.readArtifact("BaseToken");
		token = await waffle.deployContract(owner, Token, [category, "test", "test", org.address]);
		await token.deployed();
	});

	it("should fail to transfer more than owned", async function () {
		const adminRole = await org.ORG_ADMIN_ROLE()
		await org.grantRole(adminRole, owner.address)
		const role = "0x0000000000000000000000000000000000000000000000000000000000000000"
		await org.authorizeTransfer(role, role)
		try {
			await token.send(alice.address, bob.address, "1", true);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert ERC20: transfer amount exceeds balance",
			);
		}
		try {
			await token.connect(alice).mint(alice.address, "1");
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert ERC20: caller is not authorized",
			);
		}
		try {
			await token.connect(alice).burn(alice.address, "1");
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert ERC20: caller is not authorized",
			);
		}
	});
	it("should fail transfer and transfer from", async function () {
		try {
			await token.transfer(alice.address, "1");
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert ERC20: transfer is not authorized");
		}

		try {
			await token.transferFrom(alice.address, bob.address, "1");
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert ERC20: transfer is not authorized");
		}
	});
});
