import chai from "chai";
import { ethers, waffle, artifacts } from "hardhat";
import "@nomiclabs/hardhat-ethers";
import "@nomiclabs/hardhat-waffle";
chai.use(waffle.solidity);
import { expect, assert } from "chai";
import should from "should";
import { checkAllBalances, checkStatusOfTx, checkTotalAccounting } from "./utils";
import { access } from "fs-extra";

describe("ENS Positive tests", function () {
	let ens: any, alice: any, bob: any, owner: any, access: any

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();
		const SystemAccessControl = await artifacts.readArtifact("SystemAccessControl")
		access = await waffle.deployContract(owner, SystemAccessControl)
		await access.deployed()

		const ENS = await artifacts.readArtifact("SystemRegistrar");
		ens = await waffle.deployContract(owner, ENS, [access.address]);
		await ens.deployed();


	});

	it("should properly register Access Control", async function () {
		const accessAddress = await ens.accessControl()
		assert.equal(accessAddress, access.address)
	})

	it("should properly register a contract", async function () {
		const testLabel = ethers.utils.keccak256(ethers.utils.toUtf8Bytes("test"))
		await ens.registerContract(testLabel, alice.address)
		const name = ethers.utils.namehash("test.contracts")
		const address = await ens.addr(name)
		assert.equal(address, alice.address)
	})

	it("should properly register an account", async function () {
		const testLabel = ethers.utils.keccak256(ethers.utils.toUtf8Bytes("test"))
		await ens.registerAccount(testLabel, alice.address)
		const name = ethers.utils.namehash("test.accounts")
		const address = await ens.addr(name)
		assert.equal(address, alice.address)
	})

	it("should properly register an organization", async function () {
		const testLabel = ethers.utils.keccak256(ethers.utils.toUtf8Bytes("test"))
		await ens.registerOrganization(testLabel, alice.address)
		const name = ethers.utils.namehash("test.org")
		const address = await ens.addr(name)
		assert.equal(address, alice.address)
	})

})

describe("ENS negative tests ", function () {
	let ens: any, alice: any, bob: any, owner: any, access: any

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();
		const SystemAccessControl = await artifacts.readArtifact("SystemAccessControl")
		access = await waffle.deployContract(owner, SystemAccessControl)
		await access.deployed()

		const ENS = await artifacts.readArtifact("SystemRegistrar");
		ens = await waffle.deployContract(owner, ENS, [access.address]);
		await ens.deployed();
	})

	it("should fail to register a contract from a non super admin", async function () {
		const testLabel = ethers.utils.keccak256(ethers.utils.toUtf8Bytes("test"))
		try {
			await ens.connect(alice).registerContract(testLabel, alice.address);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert SystemRegistry: not authorised");
		}
		const userAdmin = await access.USER_ADMIN()

		await access.grantRole(userAdmin, alice.address)
		try {
			await ens.connect(alice).registerContract(testLabel, alice.address);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert SystemRegistry: not authorised");
		}
	})

	it("should fail to register an account from a non super admin", async function () {
		const testLabel = ethers.utils.keccak256(ethers.utils.toUtf8Bytes("test"))
		try {
			await ens.connect(alice).registerAccount(testLabel, alice.address);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert SystemRegistry: not authorised");
		}
		const userAdmin = await access.USER_ADMIN()

		await access.grantRole(userAdmin, alice.address)
		await ens.connect(alice).registerAccount(testLabel, alice.address);
	})

	it("should fail to register an organization from a non super admin", async function () {
		const testLabel = ethers.utils.keccak256(ethers.utils.toUtf8Bytes("test"))
		try {
			await ens.connect(alice).registerOrganization(testLabel, alice.address);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert SystemRegistry: not authorised");
		}
		const userAdmin = await access.USER_ADMIN()

		await access.grantRole(userAdmin, alice.address)
		try {
			await ens.connect(alice).registerOrganization(testLabel, alice.address);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert SystemRegistry: not authorised");
		}
	})


})
