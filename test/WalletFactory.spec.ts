import chai from "chai";
import { ethers, waffle, artifacts } from "hardhat";
import "@nomiclabs/hardhat-ethers";
import "@nomiclabs/hardhat-waffle";
chai.use(waffle.solidity);
import { expect, assert } from "chai";
import should from "should";
import { checkAllBalances, checkTotalAccounting, increaseTime } from "./utils";
import abi from "../artifacts/contracts/ProxyWallet.sol/ProxyWallet.json"
import factoryAbi from "../artifacts/contracts/WalletFactory.sol/WalletFactory.json"
import systemAbi from "../artifacts/contracts/SystemAccessControl.sol/SystemAccessControl.json"

describe("Wallet Factory", function () {
	let factory: any, alice: any, bob: any, owner: any, org: any, block: any, ens: any;
	const oneDay = 86400;
	const decoder = new ethers.utils.AbiCoder();
	const role = "0x0000000000000000000000000000000000000000000000000000000000000001";

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();

		const ENS = await artifacts.readArtifact("SystemRegistrar");
		ens = await waffle.deployContract(owner, ENS, []);
		await ens.deployed();

		const ORG = await artifacts.readArtifact("Organization");
		org = await waffle.deployContract(owner, ORG, [ens.address]);
		await org.deployed();
		const address = await ens.walletFactory()
		factory = new ethers.Contract(address, factoryAbi.abi, owner)
		block = await ethers.provider.getBlock("latest");
		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);



	});
	it("should deploy new wallet", async function () {
		const accessAddress = await ens.accessControl()
		const access = new ethers.Contract(accessAddress, systemAbi.abi, owner)
		const userAdmin = await access.USER_ADMIN()
		await access.grantRole(userAdmin, owner.address);
		const tx = await factory.newWallet(role)
		const receipt = await ethers.provider.getTransactionReceipt(tx.hash)
		const walletAddress = decoder.decode(["address"], receipt.logs[5].topics[1]);
		const wallet = new ethers.Contract(walletAddress[0], abi.abi, ethers.provider)
		const isAuthorized = await wallet.isAuthorized(alice.address, alice.address)
		assert.equal(isAuthorized, false)
		expect(await factory.newWallet(role)).to.emit(factory, "ProxyWalletCreated")

	})
	it("should fail to deploy a new wallet", async function () {
		try {
			await factory.connect(alice).newWallet(role);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert WalletFactory: not a user admin",
			);
		}
	})

	it("should properly return registrar", async function () {
		const resolver = await factory.registrar()
		assert.equal(resolver, ens.address)
	})
})
