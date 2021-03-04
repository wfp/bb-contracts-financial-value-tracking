import { ethers } from "hardhat";
import "@nomiclabs/hardhat-ethers";
import "@nomiclabs/hardhat-waffle";
import { Contract, Signer } from "ethers";
import { expect, assert } from "chai";

describe("Base Token Positive tests", function () {
	let token: any, alice: any, bob: any, owner: any;
	const amountToMint = "1000000000000000000";
	const halfAmountToMint = "500000000000000000";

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

	it("should mint then send then adjust then finalize", async function () {
		const txid = "0x7465737400000000000000000000000000000000000000000000000000000000";
		await token.mint(alice.address, amountToMint);

		await token.send(txid, alice.address, bob.address, halfAmountToMint);
		//TODO test events get fired

		const statusOfTx = await token.statusOf(txid);
		assert.equal(statusOfTx.exists, true);
		assert.equal(statusOfTx.finalized, false);
		assert.equal(statusOfTx.amount.toString(), halfAmountToMint);

		const balanceOfAliceAfter = await token.balanceOf(alice.address);
		const balanceOfBobAfter = await token.balanceOf(bob.address);

		assert.equal(balanceOfAliceAfter.toString(), halfAmountToMint, "alice should have sent tokens");
		assert.equal(balanceOfBobAfter.toString(), halfAmountToMint, "bob should have recived tokens");
	});
});
