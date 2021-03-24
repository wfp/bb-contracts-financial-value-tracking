import chai from "chai";
import { ethers, waffle, artifacts } from "hardhat";
import "@nomiclabs/hardhat-ethers";
import "@nomiclabs/hardhat-waffle";
chai.use(waffle.solidity);
import { expect, assert } from "chai";
import should from "should";
import { checkAllBalances, checkTotalAccounting, increaseTime } from "./utils";

describe("Base Token Positive tests", function () {
	let token: any, alice: any, bob: any, owner: any, org: any, block: any;
	const amountToMint = "1000000000000000000";
	const oneDay = 86400;
	const tokenCategory = "0x0000000000000000000000000000000000000000000000000000000000000001";
	const decimals = 2

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();

		const ENS = await artifacts.readArtifact("SystemRegistrar");
		const ens = await waffle.deployContract(owner, ENS, []);
		await ens.deployed();

		const ORG = await artifacts.readArtifact("Organization");
		org = await waffle.deployContract(owner, ORG, [ens.address]);
		await org.deployed();

		const Token = await artifacts.readArtifact("ExpiringToken");
		block = await ethers.provider.getBlock("latest");
		token = await waffle.deployContract(owner, Token, [
			tokenCategory,
			"test",
			"test",
			decimals,
			org.address,
			block.timestamp,
			block.timestamp + oneDay,
		]);
		await token.deployed();
		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
		const role = "0x0000000000000000000000000000000000000000000000000000000000000000";
		await org.authorizeTransfer(role, role);
	});
	it("should be valid", async function () {
		const valid = await token.validity();
		assert.equal(valid[0].toString(), block.timestamp);
		assert.equal(valid[1].toString(), block.timestamp + oneDay);
		const isValid = await token.isValid();
		assert.equal(isValid, true);
	});
	it("should have base functionality when valid", async function () {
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
	it("should not have base functionality when invalid", async function () {
		await token.mint(alice.address, amountToMint);
		await increaseTime(ethers, oneDay);
		const isValid = await token.isValid();
		assert.equal(isValid, false);
		await token.mint(alice.address, amountToMint);

		try {
			await token.connect(alice).transfer(owner.address, amountToMint);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert ExpiringToken: token is not valid",
			);
		}

		await token.updateValidity(block.timestamp, block.timestamp + oneDay + oneDay);

		const isValidUpdate = await token.isValid();
		assert.equal(isValidUpdate, true);
		await token.connect(alice).transfer(owner.address, amountToMint);
	});
	it("should update validity", async function () {
		await expect(token.updateValidity(block.timestamp + oneDay, block.timestamp + oneDay + oneDay))
			.to.emit(token, "UpdatedValidity")
			.withArgs(block.timestamp + oneDay, block.timestamp + oneDay + oneDay);
		const isValidUpdate = await token.isValid();
		assert.equal(isValidUpdate, false);

		try {
			await token.connect(alice).updateValidity(block.timestamp + oneDay, block.timestamp + oneDay + oneDay);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert ERC20: caller is not authorized",
			);
		}

		try {
			await token.updateValidity(0, block.timestamp + oneDay + oneDay);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert ExpiringToken: valid from is invalid",
			);
		}

		try {
			await token.updateValidity(block.timestamp + oneDay + oneDay, block.timestamp + oneDay + oneDay);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert ExpiringToken: valid until is too early",
			);
		}
	});
});
