import chai from "chai";
import { ethers, waffle, artifacts } from "hardhat";
import "@nomiclabs/hardhat-ethers";
import "@nomiclabs/hardhat-waffle";
chai.use(waffle.solidity);
import { expect, assert } from "chai";
import should from "should";
import abi from "../artifacts/contracts/SystemAccessControl.sol/SystemAccessControl.json"
import resolver from "../artifacts/contracts/ens/RestrictedResolver.sol/RestrictedResolver.json"

describe("ENS Positive tests", function () {
	let ens: any, alice: any, bob: any, owner: any, access: any
	const NULL_ADDRESS = `0x${"0".repeat(40)}`;

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();

		const ENS = await artifacts.readArtifact("SystemRegistrar");
		ens = await waffle.deployContract(owner, ENS, );
		await ens.deployed();


	});

	it("should properly register Access Control", async function () {
		const accessAddress = await ens.accessControl()
		const node = await ens.ACCESS_CONTROL_NODE()
		const address = await ens.addr(node)
		assert.equal(accessAddress, address)
	})

	it("should return null for non registered contract", async function () {
		const name = ethers.utils.namehash("test.contracts")
		const address = await ens.addr(name)
		assert.equal(address, NULL_ADDRESS)
	})


	it("should properly register a contract", async function () {
		const testLabel = ethers.utils.keccak256(ethers.utils.toUtf8Bytes("test"))
		await ens.registerContract(testLabel, alice.address)
		const name = ethers.utils.namehash("test.contracts")
		const address = await ens.addr(name)
		assert.equal(address, alice.address)
	})

	it("should properly register an account", async function () {
		const vendorRole = ethers.utils.keccak256(ethers.utils.toUtf8Bytes("VENDOR_ROLE"))
		await ens.registerAccount(alice.address, vendorRole)
		const name = ethers.utils.namehash(`${alice.address}.accounts`)
		const address = await ens.addr(name)
		let role = await ens.role(alice.address)
		assert.equal(address, alice.address)
		assert.equal(role.toString(), vendorRole)
		const test = ethers.utils.keccak256(ethers.utils.toUtf8Bytes("TEST"))

		await ens.registerAccount(alice.address, test)
		role = await ens.role(alice.address)
		assert.equal(address, alice.address)
		assert.equal(role.toString(), test)
	})

	it("should properly register an organization", async function () {
		const testLabel = ethers.utils.keccak256(ethers.utils.toUtf8Bytes("test"))
		await ens.registerOrganization(testLabel, alice.address)
		const name = ethers.utils.namehash("test.org")
		const address = await ens.addr(name)
		assert.equal(address, alice.address)
	})

	it("should properly return resolver", async function () {
		const contractNode = await ens.CONTRACTS_NODE()
		const resolver = await ens.resolver(contractNode)
		assert.equal(ethers.utils.isAddress(resolver), true)
	})

})

describe("ENS negative tests ", function () {
	let ens: any, alice: any, bob: any, owner: any, access: any

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();

		const ENS = await artifacts.readArtifact("SystemRegistrar");
		ens = await waffle.deployContract(owner, ENS);
		await ens.deployed();

		const accessAddress = await ens.accessControl()
		access = new ethers.Contract(accessAddress, abi.abi, owner)
	})

	it("should fail to register a contract from a non super admin", async function () {
		const testLabel = ethers.utils.keccak256(ethers.utils.toUtf8Bytes("test"))
		try {
			await ens.connect(alice).registerContract(testLabel, alice.address);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert SystemRegistry: not authorised");
		}
		const userAdmin = ethers.utils.keccak256(ethers.utils.toUtf8Bytes("USER_ADMIN"))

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
			await ens.connect(alice).registerAccount(alice.address, testLabel);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert SystemRegistry: not authorised");
		}
		const userAdmin = await access.USER_ADMIN()

		await access.grantRole(userAdmin, alice.address)
		await ens.connect(alice).registerAccount(alice.address, testLabel);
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
	it("should fail to call set role on reslover directly", async function () {
		const role = "0x0000000000000000000000000000000000000000000000000000000000000001";
		const node = await ens.CONTRACTS_NODE()
		const resolverAddress = await ens.resolver(node)
		const resolverInterface = new ethers.Contract(resolverAddress, resolver.abi, owner)
		try {
			await resolverInterface.connect(alice).setRole(role, role);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "Transaction reverted without a reason");
		}
	})

})
