import chai from "chai";
import { ethers, waffle, artifacts } from "hardhat";
import "@nomiclabs/hardhat-ethers";
import "@nomiclabs/hardhat-waffle";
chai.use(waffle.solidity);
import { expect, assert } from "chai";
import should from "should";
import { checkAllBalances, checkTotalAccounting, increaseTime } from "./utils";
import abi from "../artifacts/contracts/tokens/ExpiringToken.sol/ExpiringToken.json"
import factoryAbi from "../artifacts/contracts/TokenFactory.sol/TokenFactory.json"

describe("Token Factory", function () {
	let factory: any, alice: any, bob: any, owner: any, org: any, block: any;
	const oneDay = 86400;
	const decoder = new ethers.utils.AbiCoder();
	const tokenCategory = "0x0000000000000000000000000000000000000000000000000000000000000001";
	const tokenCategory2 = "0x0000000000000000000000000000000000000000000000000000000000000002";
	const decimals = 2

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();

		const ENS = await artifacts.readArtifact("SystemRegistrar");
		const ens = await waffle.deployContract(owner, ENS, []);
		await ens.deployed();

		const ORG = await artifacts.readArtifact("Organization");
		org = await waffle.deployContract(owner, ORG, [ens.address]);
		await org.deployed();
		const address = await ens.tokenFactory()
		factory = new ethers.Contract(address, factoryAbi.abi, owner)
		block = await ethers.provider.getBlock("latest");
		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);

	});
	it("should deploy perp token", async function () {
		const tx = await factory.newPerpetualToken(tokenCategory, tokenCategory, "test", "test", decimals, org.address)
		const receipt = await ethers.provider.getTransactionReceipt(tx.hash)
		const tokenAddress = decoder.decode(["address"], receipt.logs[2].topics[2]);
		const token = new ethers.Contract(tokenAddress[0], abi.abi, ethers.provider)
		const organization = await token.organization()
		assert.equal(organization, org.address)
		expect(await factory.newPerpetualToken(tokenCategory2, tokenCategory2, "test", "test", decimals, org.address)).to.emit(factory, "PerpetualTokenCreated")

	})
	it("should deploy expiring token", async function () {
		const tx = await factory.newExpiringToken(tokenCategory, tokenCategory, "test", "test", decimals, org.address, block.timestamp, block.timestamp + oneDay)
		const receipt = await ethers.provider.getTransactionReceipt(tx.hash)
		const tokenAddress = decoder.decode(["address"], receipt.logs[3].topics[2]);
		const token = new ethers.Contract(tokenAddress[0], abi.abi, ethers.provider)
		const organization = await token.organization()
		const isValid = await token.isValid()
		assert.equal(organization, org.address)
		assert.equal(isValid, true)
		expect(await factory.newExpiringToken(tokenCategory2, tokenCategory2, "test", "test", decimals, org.address, block.timestamp, block.timestamp + oneDay)).to.emit(factory, "ExpiringTokenCreated")
	})
	it("should fail to deploy perp token from non admin", async function () {
		try {
			await factory.connect(alice).newPerpetualToken(tokenCategory, tokenCategory, "test", "test", decimals, org.address);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert TokenFactory: not an organization admin",
			);
		}
	})
	it("should fail to deploy expiring token from non admin", async function () {
		try {
			await factory.connect(alice).newExpiringToken(tokenCategory, tokenCategory, "test", "test", decimals, org.address, block.timestamp, block.timestamp + oneDay);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert TokenFactory: not an organization admin",
			);
		}
	})

})
