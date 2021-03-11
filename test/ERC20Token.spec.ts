import chai from "chai";
import { ethers, waffle, artifacts } from "hardhat";
import "@nomiclabs/hardhat-ethers";
import "@nomiclabs/hardhat-waffle";
chai.use(waffle.solidity);
import { expect, assert } from "chai";
import should from "should";

describe("ERC20 token contract", function() {
	let token: any, alice: any, bob: any, charlie: any, owner: any;
	const decimals = 18
	const name = "test"
	const symbol = "test"

    beforeEach(async () => {
		[owner, alice, bob, charlie] = await ethers.getSigners();
		const Token = await artifacts.readArtifact("BaseToken");
		token = await waffle.deployContract(owner, Token, ["test", "test"]);
		await token.deployed();
	});
	it('increase allowance ', async function () {
		await expect(token.increaseAllowance(charlie.address, 10)).to.emit(token, "Approval").withArgs(owner.address, charlie.address, "10")
		const allowance = await token.allowance(
		  owner.address,
		  charlie.address
		)
		assert.equal(allowance.toString(), "10")
	  })

	  it('decrease allowance ', async function () {
		await token.increaseAllowance(charlie.address, 10)
		await expect(token.decreaseAllowance(charlie.address, 8)).to.emit(token, "Approval").withArgs(owner.address, charlie.address, "2")
		const allowance = await token.allowance(
		  owner.address,
		  charlie.address
		)
		assert.equal(allowance, 2)
	  })

	  it('returns the total supply of tokens at start', async function () {
		const result = await token.totalSupply()
		assert.equal(result.toString(), "0")
	  })

	  it('returns the name of the token', async function () {
		const result = await token.name()
		assert.equal(result, name)
	  })

	  it('returns the symbol', async function () {
		const result = await token.symbol()
		assert.equal(result, symbol)
	  })

	  it('returns the total amount of decimals at start', async function () {
		const result = await token.decimals()
		assert.equal(result, decimals)
	  })

	})
