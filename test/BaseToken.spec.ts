import chai from "chai";
import { ethers, waffle } from "hardhat";
import "@nomiclabs/hardhat-ethers";
import "@nomiclabs/hardhat-waffle";
import { Contract, Signer } from "ethers";
import { solidity } from "ethereum-waffle";
chai.use(waffle.solidity);
import { expect, assert } from "chai";
import should from "should";
import { checkAllBalances, checkStatusOfTx, checkTotalAccounting } from "./utils";

describe("Base Token Positive tests", function () {
	let token: any, alice: any, bob: any, owner: any;
	const amountToMint = "1000000000000000000";
	const halfAmountToMint = (Number(amountToMint) / 2).toString();
	const quarterAmountToMint = (Number(amountToMint) / 4).toString();

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();
		const Token = await ethers.getContractFactory("BaseToken");
		token = await Token.deploy("test", "test");
		await token.deployed();
	});
	it("should return organization", async function () {
		const organization = await token.organization();
		assert.equal(organization, owner.address);
	});

	it("should mint then burn", async function () {
		const balanceOfAliceBefore = await token.balanceOf(alice.address);
		await expect(token.mint(alice.address, amountToMint))
			.to.emit(token, "Minted")
			.withArgs(alice.address, amountToMint);
		const balanceOfAliceAfter = await token.balanceOf(alice.address);
		await checkTotalAccounting(assert, token, {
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
		await checkTotalAccounting(assert, token, {
			totalMinted: amountToMint,
			totalBurned: amountToMint,
			accountMinted: amountToMint,
			accountBurned: amountToMint,
			accountBalances: "0",
		});
	});

	it("should mint then send then adjust then finalize", async function () {
		const txid = "0x7465737400000000000000000000000000000000000000000000000000000000";
		// mint and send

		await token.mint(alice.address, amountToMint);

		await expect(token.send(txid, alice.address, bob.address, halfAmountToMint))
			.to.emit(token, "Sent")
			.withArgs(alice.address, bob.address, txid, halfAmountToMint);

		try {
			await token.send(txid, alice.address, owner.address, quarterAmountToMint);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert txid exists");
		}
		//TODO test events get fired
		await checkStatusOfTx(assert, token, txid, [true, false, halfAmountToMint]);

		await checkAllBalances(assert, token, alice.address, [halfAmountToMint, halfAmountToMint, "0"]);
		await checkAllBalances(assert, token, bob.address, [halfAmountToMint, "0", halfAmountToMint]);

		// adjust up and down
		await expect(token.adjust(txid, alice.address, bob.address, quarterAmountToMint))
			.to.emit(token, "Adjusted")
			.withArgs(alice.address, bob.address, txid, quarterAmountToMint);

		try {
			await token.adjust(txid, alice.address, owner.address, quarterAmountToMint);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert incorrect tx assumption");
		}
		const bobNewBalance = (Number(quarterAmountToMint) * 3).toString();
		await checkStatusOfTx(assert, token, txid, [true, false, bobNewBalance]);
		await checkAllBalances(assert, token, alice.address, [quarterAmountToMint, quarterAmountToMint, "0"]);
		await checkAllBalances(assert, token, bob.address, [bobNewBalance, "0", bobNewBalance]);

		await token.adjust(txid, alice.address, bob.address, "-" + quarterAmountToMint);

		try {
			await token.adjust(txid, owner.address, bob.address, quarterAmountToMint);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert incorrect tx assumption");
		}

		try {
			await token.adjust(txid, alice.address, bob.address, (Number(halfAmountToMint) * 2).toString());
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert ERC20: transfer amount exceeds balance",
			);
		}

		await checkAllBalances(assert, token, alice.address, [halfAmountToMint, halfAmountToMint, "0"]);
		await checkAllBalances(assert, token, bob.address, [halfAmountToMint, "0", halfAmountToMint]);
		await checkStatusOfTx(assert, token, txid, [true, false, halfAmountToMint]);

		try {
			await token.finalize(txid, owner.address, bob.address);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert address mismatch");
		}

		try {
			await token.finalize(txid, alice.address, owner.address);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert address mismatch");
		}

		await expect(token.finalize(txid, alice.address, bob.address))
			.to.emit(token, "Finalized")
			.withArgs(txid, alice.address, bob.address, halfAmountToMint);

		await checkAllBalances(assert, token, alice.address, [halfAmountToMint, halfAmountToMint, "0"]);
		await checkAllBalances(assert, token, bob.address, [halfAmountToMint, halfAmountToMint, "0"]);
		await checkStatusOfTx(assert, token, txid, [true, true, halfAmountToMint]);
		await checkTotalAccounting(assert, token, {
			totalMinted: amountToMint,
			totalBurned: "0",
			accountMinted: amountToMint,
			accountBurned: "0",
			accountBalances: amountToMint,
		});
		try {
			await token.finalize(txid, alice.address, bob.address);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert tx already finalized");
		}

		try {
			await token.adjust(txid, alice.address, bob.address, "1");
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert incorrect tx assumption");
		}
	});
});

describe("Base Token Negative tests", function () {
	let token: any, alice: any, bob: any, owner: any;
	const txid = "0x7465737400000000000000000000000000000000000000000000000000000000";

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();
		const Token = await ethers.getContractFactory("BaseToken");
		token = await Token.deploy("test", "test");
		await token.deployed();
	});
	it("should return a non existing tx id", async function () {
		await checkStatusOfTx(assert, token, txid, [false, false, "0"]);
	});
	it("should fail to transfer more than owned", async function () {
		try {
			await token.send(txid, alice.address, bob.address, "1");
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert ERC20: transfer amount exceeds balance",
			);
		}
	});
	it("should fail to adjust a non existing txid", async function () {
		try {
			await token.adjust(txid, alice.address, bob.address, "1");
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert txid doesn't exists");
		}
	});
	it("should fail to finalize a non existing txid", async function () {
		try {
			await token.finalize(txid, alice.address, bob.address);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert txid doesn't exists");
		}
	});
	it("should fail finalize adjust mint burn from non owner", async function () {
		try {
			await token.connect(alice).finalize(txid, alice.address, bob.address);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert Ownable: caller is not the owner",
			);
		}
		try {
			await token.connect(alice).adjust(txid, alice.address, bob.address, "1");
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert Ownable: caller is not the owner",
			);
		}
		try {
			await token.connect(alice).mint(alice.address, "1");
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert Ownable: caller is not the owner",
			);
		}
		try {
			await token.connect(alice).burn(alice.address, "1");
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert Ownable: caller is not the owner",
			);
		}
	});
	it("should fail transfer and transfer from", async function () {
		try {
			await token.transfer(alice.address, "1");
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert disabled");
		}

		try {
			await token.transferFrom(alice.address, bob.address, "1");
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert disabled");
		}
	});
});
