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
			txId,
			"test",
			"test",
			decimals,
			org.address,
			block.timestamp,
			block.timestamp + oneDay,
		]);
		token2 = await waffle.deployContract(owner, Token, [
			txId,
			"test",
			"test",
			decimals,
			org.address,
			block.timestamp - oneDay,
			block.timestamp,
		]);
		await token.deployed();
		await token2.deployed();
		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
	});
	it("should setup access properly", async function () {
		const superAdmin = await org.ORG_SUPER_ADMIN_ROLE();
		const userAdmin = await org.ORG_ADMIN_ROLE();

		const hasRole = await org.isAdmin(owner.address);
		const superRoleAdmin = await org.getRoleAdmin(superAdmin);
		const userRoleAdmin = await org.getRoleAdmin(userAdmin);

		assert.equal(hasRole, true);
		assert.equal(superRoleAdmin, superAdmin);
		assert.equal(userRoleAdmin, superAdmin);
	});
	it("should get role", async function () {
		//TODO after implementing role
	});
	it("should authorize then revoke transfer", async function () {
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
	it("should register a token", async function () {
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
	it("should mint then transfer then burn", async function () {
		const role = "0x0000000000000000000000000000000000000000000000000000000000000000";
		await org.authorizeTransfer(role, role);
		await org.registerToken(token.address, tokenId);
		await org.mint(token.address, [alice.address], [amountToMint]);

		let balanceOfAlice = await token.balanceOf(alice.address);
		assert.equal(balanceOfAlice.toString(), amountToMint);

		await org.burn(token.address, [alice.address], [amountToMint]);

		balanceOfAlice = await token.balanceOf(alice.address);
		assert.equal(balanceOfAlice.toString(), "0");
	})
	it("should mint then transfer then adjust", async function () {
		const role = "0x0000000000000000000000000000000000000000000000000000000000000000";
		await org.authorizeTransfer(role, role);
		await org.registerToken(token.address, tokenId);
		await org.mint(token.address, [alice.address], [amountToMint]);

		const balanceOfAlice = await token.balanceOf(alice.address);
		assert.equal(balanceOfAlice.toString(), amountToMint);

		expect(await org.connect(alice).transfer(txId, txId, bob.address, [token.address], [amountToMint]))
			.to.emit(org, "Transfer")
			.withArgs(alice.address, bob.address, txId, amountToMint, txId);

		let tx = await org.getTransaction(txId);
		assert.equal(tx[0].toString(), txId);
		assert.equal(tx[1].toString(), amountToMint);
		assert.equal(tx[2].toString(), "0");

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
		assert.equal(tx[0].toString(), txId);
		assert.equal(tx[1].toString(), amountToMint);
		assert.equal(tx[2].toString(), "-" + halfAmountToMint);

		expect(await org.adjust(txId, alice.address, bob.address, token.address, halfAmountToMint))
			.to.emit(org, "Adjusted")
			.withArgs(alice.address, bob.address, txId, halfAmountToMint);
		tx = await org.getTransaction(txId);
		assert.equal(tx[0].toString(), txId);
		assert.equal(tx[1].toString(), amountToMint);
		assert.equal(tx[2].toString(), "0");
	});
	it("should swap", async function () {
		const role = "0x0000000000000000000000000000000000000000000000000000000000000000";
		const token2Id = "0x0000000000000000000000000000000000000000000000000000000000000005";

		await org.authorizeTransfer(role, role);
		await org.registerToken(token.address, tokenId);
		await org.registerToken(token2.address, token2Id);
		await org.mint(token2.address, [alice.address], [amountToMint]);

		let balanceOfAlice = await token2.balanceOf(alice.address);
		assert.equal(balanceOfAlice.toString(), amountToMint);

		await org.swap(alice.address, tokenId, token2.address, token.address, amountToMint);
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
		const orgBalance = await org.balanceOf(alice.address, [token.address, token2.address])
		assert.equal(orgBalance[0].toString(), amountToMint)
		assert.equal(orgBalance[1].toString(), "0")

	});
	it("should pause and unpause", async function () {
		await org.pause();
		let pause = await org.paused();
		assert.equal(pause, true);
		await org.unpause();
		pause = await org.paused();
		assert.equal(pause, false);
	});
});

describe("organization - negative tests", function () {
	let token: any, alice: any, bob: any, owner: any, org: any, block: any;
	const oneDay = 86400;
	const decoder = new ethers.utils.AbiCoder();
	const role = "0x0000000000000000000000000000000000000000000000000000000000000001";
	const invalid = "0x0000000000000000000000000000000000000000000000000000000000000000";
	const NULL_ADDRESS = `0x${"0".repeat(40)}`;
	const amountToMint = "1000000000000000000";
	const decimals = 2

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();

		const ENS = await artifacts.readArtifact("SystemRegistrar");
		const ens = await waffle.deployContract(owner, ENS, []);
		await ens.deployed();

		const ORG = await artifacts.readArtifact("Organization");
		org = await waffle.deployContract(owner, ORG, [ens.address]);
		await org.deployed();

		const Token = await artifacts.readArtifact("BaseToken");
		token = await waffle.deployContract(owner, Token, [role, "test", "test", decimals, org.address]);
		await token.deployed();
		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
		await org.authorizeTransfer(role, role);
	});
	it("should fail to register a token", async function () {
		try {
			await org.registerToken(NULL_ADDRESS, role);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert Organization: invalid token address",
			);
		}
		try {
			await org.registerToken(token.address, invalid);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: invalid token ID");
		}
		try {
			await org.connect(alice).registerToken(token.address, role);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: not an admin");
		}
		await org.registerToken(token.address, role);
		try {
			await org.registerToken(alice.address, role);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert Organization: token ID already registered",
			);
		}
		try {
			await org.registerToken(token.address, role);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert Organization: token already registered",
			);
		}
	});
	it("should fail to transfer a token", async function () {
		await org.registerToken(token.address, role);
		try {
			await org.transfer(role, invalid, bob.address, [token.address], [amountToMint]);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: invalid category");
		}
		try {
			await org.transfer(role, role, bob.address, [alice.address], [amountToMint]);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: unknown token");
		}
		try {
			await org.transfer(role, role, bob.address, [token.address], [amountToMint, amountToMint]);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert Organization: tokens and amount length mismatch",
			);
		}
		await org.authorizeTransfer(invalid, invalid);
		await org.mint(token.address, [alice.address], [amountToMint]);
		await org.connect(alice).transfer(role, role, bob.address, [token.address], [amountToMint]);
		try {
			await org.transfer(role, role, bob.address, [token.address], [amountToMint]);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert Organization: transaction already known",
			);
		}
	});
	it("should fail to swap a transfer", async function () {
		const Token = await artifacts.readArtifact("BaseToken");
		const token2 = await waffle.deployContract(owner, Token, [role, "test", "test", decimals, org.address]);
		try {
			await org.connect(alice).swap(alice.address, role, token2.address, token.address, amountToMint);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: not an admin");
		}
		try {
			await org.swap(alice.address, role, token2.address, token.address, amountToMint);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: unknown token");
		}
		await org.registerToken(token2.address, role);
		try {
			await org.swap(alice.address, role, token2.address, token.address, amountToMint);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: unknown token");
		}
		try {
			await org.swap(alice.address, invalid, token2.address, token.address, amountToMint);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: invalid category");
		}
	});
	it("should fail to adjust a transfer", async function () {
		try {
			await org.connect(alice).adjust(role, alice.address, bob.address, token.address, amountToMint);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: not an admin");
		}
		try {
			await org.adjust(invalid, alice.address, bob.address, token.address, amountToMint);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert Organization: unknown transaction",
			);
		}
		await org.registerToken(token.address, role);
		await org.authorizeTransfer(invalid, invalid);
		await org.mint(token.address, [alice.address], [amountToMint]);
		await org.connect(alice).transfer(role, role, bob.address, [token.address], [amountToMint]);
		try {
			await org.adjust(role, owner.address, bob.address, token.address, amountToMint);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert Organization: invalid transaction accounts",
			);
		}
		try {
			await org.adjust(role, alice.address, owner.address, token.address, amountToMint);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert Organization: invalid transaction accounts",
			);
		}
		try {
			await org.adjust(role, alice.address, bob.address, alice.address, amountToMint);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: unknown token");
		}
	});
	it("should fail to mint a token", async function () {
		try {
			await org.connect(alice).mint(token.address, [alice.address], [amountToMint]);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: not an admin");
		}
		try {
			await org.mint(token.address, [alice.address], [amountToMint]);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: unknown token");
		}
		await org.registerToken(token.address, role);
		try {
			await org.mint(token.address, [alice.address], [amountToMint, amountToMint]);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert Organization: accounts and values length mismatch",
			);
		}
	});
	it("should fail to burn a token", async function () {
		try {
			await org.connect(alice).burn(token.address, [alice.address], [amountToMint]);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: not an admin");
		}
		try {
			await org.burn(token.address, [alice.address], [amountToMint]);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: unknown token");
		}
		await org.registerToken(token.address, role);
		try {
			await org.burn(token.address, [alice.address], [amountToMint, amountToMint]);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert Organization: accounts and values length mismatch",
			);
		}
	});
	it("should fail to pause and unpause from non admin", async function () {
		try {
			await org.connect(alice).pause();
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: not an admin");
		}
		try {
			await org.connect(alice).unpause();
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: not an admin");
		}
	});
	it("should fail all paused calls", async function () {
		//TODO
	});
});
