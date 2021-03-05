import { ethers } from "hardhat";
import "@nomiclabs/hardhat-ethers";
import "@nomiclabs/hardhat-waffle";
import { Contract, Signer } from "ethers";
import { expect, assert } from "chai";
import should from "should";
import {checkAllBalances, checkStatusOfTx} from "./utils"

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
	it("should mint then burn", async function () {
		const balanceOfAliceBefore = await token.balanceOf(alice.address);
		await token.mint(alice.address, amountToMint);
		const balanceOfAliceAfter = await token.balanceOf(alice.address);

		assert.equal(balanceOfAliceBefore.toString(), "0", "alice should have no tokens to start");
		assert.equal(balanceOfAliceAfter.toString(), amountToMint, "alice should have gotten minted");

		await token.burn(alice.address, amountToMint);
		const balanceOfAliceAfterBurn = await token.balanceOf(alice.address);

		assert.equal(balanceOfAliceAfterBurn.toString(), "0", "alice should have no tokens left");
	});

	it.only("should mint then send then adjust then finalize", async function () {
		const txid = "0x7465737400000000000000000000000000000000000000000000000000000000";
		// mint and send

		await token.mint(alice.address, amountToMint);

		await token.send(txid, alice.address, bob.address, halfAmountToMint);
		//TODO test events get fired
		await checkStatusOfTx(assert, token, txid, [true, false, halfAmountToMint])


		await checkAllBalances(assert, token, alice.address, [halfAmountToMint, halfAmountToMint, "0"])
		await checkAllBalances(assert, token, bob.address, [halfAmountToMint, "0", halfAmountToMint])

		// adjust up and down
		await token.adjust(txid, alice.address, bob.address, quarterAmountToMint)

		try {
			await token.adjust(txid, alice.address, owner.address, quarterAmountToMint)
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert mismatch IDs"
			)
		}
		const bobNewBalance = (Number(quarterAmountToMint) * 3).toString()
		await checkStatusOfTx(assert, token, txid, [true, false, bobNewBalance])
		await checkAllBalances(assert, token, alice.address, [quarterAmountToMint, quarterAmountToMint, "0"])
		await checkAllBalances(assert, token, bob.address, [bobNewBalance, "0", bobNewBalance])


		await token.adjust(txid, alice.address, bob.address, "-"+quarterAmountToMint)

		try {
			await token.adjust(txid, owner.address, bob.address, quarterAmountToMint)
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert mismatch IDs"
			)
		}

		await checkAllBalances(assert, token, alice.address, [halfAmountToMint, halfAmountToMint, "0"])
		await checkAllBalances(assert, token, bob.address, [halfAmountToMint, "0", halfAmountToMint])
		await checkStatusOfTx(assert, token, txid, [true, false, halfAmountToMint])

		try {
			await token.finalize(txid, owner.address, bob.address)
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert address mismatch"
			)
		}

		try {
			await token.finalize(txid, alice.address, owner.address)
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert address mismatch"
			)
		}

		await token.finalize(txid, alice.address, bob.address)
		await checkAllBalances(assert, token, alice.address, [halfAmountToMint, halfAmountToMint, "0"])
		await checkAllBalances(assert, token, bob.address, [halfAmountToMint, halfAmountToMint, "0"])
		await checkStatusOfTx(assert, token, txid, [true, true, halfAmountToMint])

	});
});
