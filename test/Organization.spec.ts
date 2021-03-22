import chai from "chai";
import { ethers, waffle, artifacts } from "hardhat";
import "@nomiclabs/hardhat-ethers";
import "@nomiclabs/hardhat-waffle";
chai.use(waffle.solidity);
import { expect, assert } from "chai";
import should from "should";
import { checkAllBalances, checkTotalAccounting, increaseTime } from "./utils";

describe("organization - positive tests", function () {
	let token: any, token2: any, alice: any, bob: any, owner: any, org: any, block: any;
	const oneDay = 86400;
	const decoder = new ethers.utils.AbiCoder();
	const tokenId = "0x0000000000000000000000000000000000000000000000000000000000000001";
	const txId = "0x0000000000000000000000000000000000000000000000000000000000000001";
	const amountToMint = "1000000000000000000";
	const halfAmountToMint = (Number(amountToMint) / 2).toString();

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();
		const ORG = await artifacts.readArtifact("Organization");
		org = await waffle.deployContract(owner, ORG);
		await org.deployed();

		const Token = await artifacts.readArtifact("ExpiringToken");
		block = await ethers.provider.getBlock("latest");

		token = await waffle.deployContract(owner, Token, [
			"test",
			"test",
			org.address,
			block.timestamp,
			block.timestamp + oneDay,
		]);
		token2 = await waffle.deployContract(owner, Token, [
			"test",
			"test",
			org.address,
			block.timestamp - oneDay,
			block.timestamp,
		]);
		await token.deployed();
		await token2.deployed();
		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
	});
	it.only("should setup access properly", async function () {
		const superAdmin = await org.ORG_SUPER_ADMIN_ROLE();
		const userAdmin = await org.ORG_ADMIN_ROLE();

		const hasRole = await org.isAdmin(owner.address);
		const superRoleAdmin = await org.getRoleAdmin(superAdmin);
		const userRoleAdmin = await org.getRoleAdmin(userAdmin);

		assert.equal(hasRole, true);
		assert.equal(superRoleAdmin, superAdmin);
		assert.equal(userRoleAdmin, superAdmin);
	});
	it.only("should get role", async function () {
		//TODO after implementing role
	});
	it.only("should authorize then revoke transfer", async function () {
		const role = "0x0000000000000000000000000000000000000000000000000000000000000001";
		expect(await org.authorizeTransfer(role, role))
			.to.emit(org, "AuthorizedTransfer")
			.withArgs(role, role);
		let isAuthorized = await org.isTransferAuthorized(role, role);
		assert.equal(isAuthorized, true);
		expect(await org.revokeTransfer(role, role))
			.to.emit(org, "RevokedTransfer")
			.withArgs(role, role);
		isAuthorized = await org.isTransferAuthorized(role, role);
		assert.equal(isAuthorized, false);
	});
	it.only("should register a token", async function () {
		expect(await org.registerToken(alice.address, tokenId))
			.to.emit(org, "TokenAdded")
			.withArgs(alice.address);
		const hasToken = await org.hasToken(alice.address);
		const hasTokenId = await org.hasToken(alice.address);
		const tokenByAddress = await org.getTokenByAddress(alice.address);
		const tokenById = await org.getTokenById(tokenId);
		const tokenCount = await org.getTokensCount();
		const getTokenAt = await org.getTokenAt(0);

		assert.equal(hasToken, true);
		assert.equal(hasTokenId, true);
		assert.equal(tokenByAddress, tokenId);
		assert.equal(tokenById, alice.address);
		assert.equal(tokenCount, 1);
		assert.equal(getTokenAt[0], alice.address);
		assert.equal(getTokenAt[1], tokenId);
	});
	it.only("should mint then transfer then adjust", async function () {
		const role = "0x0000000000000000000000000000000000000000000000000000000000000000";
		await org.authorizeTransfer(role, role);
		await org.registerToken(token.address, tokenId);
		await org.mint(token.address, [alice.address], [amountToMint]);

		const balanceOfAlice = await token.balanceOf(alice.address);
		assert.equal(balanceOfAlice.toString(), amountToMint);

		expect(await org.connect(alice).transfer(txId, txId, bob.address, [token.address], [amountToMint]))
			.to.emit(org, "Transfer")
			.withArgs(alice.address, bob.address, txId, txId);

		let tx = await org.getTransaction(txId);
		assert.equal(tx[0].toString(), amountToMint);
		assert.equal(tx[1].toString(), "0");

		try {
			await org.adjust(txId, bob.address, owner.address, token.address, halfAmountToMint);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert Organization: invalid transaction accounts",
			);
		}

		expect(await org.adjust(txId, alice.address, bob.address, token.address, "-" + halfAmountToMint))
			.to.emit(org, "Adjusted")
			.withArgs(alice.address, bob.address, txId, "-" + halfAmountToMint);
		tx = await org.getTransaction(txId);
		assert.equal(tx[0].toString(), amountToMint);
		assert.equal(tx[1].toString(), "-" + halfAmountToMint);

		expect(await org.adjust(txId, alice.address, bob.address, token.address, halfAmountToMint))
			.to.emit(org, "Adjusted")
			.withArgs(alice.address, bob.address, txId, halfAmountToMint);
		tx = await org.getTransaction(txId);
		assert.equal(tx[0].toString(), amountToMint);
		assert.equal(tx[1].toString(), "0");
	});
	it.only("should swap", async function () {
		const role = "0x0000000000000000000000000000000000000000000000000000000000000000";
		const token2Id = "0x0000000000000000000000000000000000000000000000000000000000000005";

		await org.authorizeTransfer(role, role);
		await org.registerToken(token.address, tokenId);
		await org.registerToken(token2.address, token2Id);
		await org.mint(token2.address, [alice.address], [amountToMint]);

		let balanceOfAlice = await token2.balanceOf(alice.address);
		assert.equal(balanceOfAlice.toString(), amountToMint);

		await org.swap(alice.address, token2.address, token.address, amountToMint)
		balanceOfAlice = await token.balanceOf(alice.address);
		assert.equal(balanceOfAlice.toString(), amountToMint);

		balanceOfAlice = await token2.balanceOf(alice.address);
		assert.equal(balanceOfAlice.toString(), "0");

		await checkTotalAccounting(assert, token, org, alice.address, {
			totalMinted: amountToMint,
			totalBurned: "0",
			accountMinted: amountToMint,
			accountBurned: "0",
			accountBalances: amountToMint,
		});
		await checkTotalAccounting(assert, token2, org, alice.address, {
			totalMinted: amountToMint,
			totalBurned: amountToMint,
			accountMinted: amountToMint,
			accountBurned: amountToMint,
			accountBalances: "0",
		});
	});
});

describe("organization - negative tests", function () {
	let token: any, alice: any, bob: any, owner: any, org: any, block: any;
	const oneDay = 86400;
	const decoder = new ethers.utils.AbiCoder();

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();
		const ORG = await artifacts.readArtifact("Organization");
		org = await waffle.deployContract(owner, ORG);
		await org.deployed();

		const Token = await artifacts.readArtifact("BaseToken");
		token = await waffle.deployContract(owner, Token, ["test", "test", org.address]);
		await token.deployed();
		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
		const role = "0x0000000000000000000000000000000000000000000000000000000000000000";
		await org.authorizeTransfer(role, role);
	});
	it.only("should fail to register a token", async function () {});
	it.only("should fail to transfer a token", async function () {});
	it.only("should fail to swap a transfer", async function () {});
	it.only("should fail to adjust a transfer", async function () {});
	it.only("should fail to mint a token", async function () {});
	it.only("should fail to burn a token", async function () {});
	it.only("should fail all paused calls", async function () {});
});
