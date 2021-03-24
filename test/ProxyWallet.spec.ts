import chai from "chai";
import { ethers, waffle, artifacts } from "hardhat";
import "@nomiclabs/hardhat-ethers";
import "@nomiclabs/hardhat-waffle";
chai.use(waffle.solidity);
import { expect, assert } from "chai";
import should from "should";
import { checkAllBalances, checkTotalAccounting, increaseTime } from "./utils";

describe("Proxy Wallet", function () {
	let wallet: any, alice: any, bob: any, owner: any, org: any, block: any, token: any, ORG: any;
	const amountToMint = "1000000000000000000";
	const tokenCategory = "0x0000000000000000000000000000000000000000000000000000000000000000";
	const decimals = 2

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();

		const ENS = await artifacts.readArtifact("SystemRegistrar");
		const ens = await waffle.deployContract(owner, ENS, []);
		await ens.deployed();

		ORG = await artifacts.readArtifact("Organization");
		org = await waffle.deployContract(owner, ORG, [ens.address]);
		await org.deployed();

		const Token = await artifacts.readArtifact("BaseToken");
		token = await waffle.deployContract(owner, Token, [tokenCategory, "test", "test", decimals, org.address]);
		await token.deployed();

		const Wallet = await artifacts.readArtifact("ProxyWallet");
		block = await ethers.provider.getBlock("latest");
		wallet = await waffle.deployContract(owner, Wallet);
		await wallet.deployed();
		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
	});
	it("should authorize then revoke", async function () {
		expect(await wallet.authorize(org.address, owner.address))
			.to.emit(wallet, "Authorized")
			.withArgs(org.address, owner.address);

		let isAuthorized = await wallet.isAuthorized(org.address, owner.address);
		assert.equal(isAuthorized, true);

		expect(await wallet.revoke(org.address, owner.address))
			.to.emit(wallet, "Revoked")
			.withArgs(org.address, owner.address);

		isAuthorized = await wallet.isAuthorized(org.address, owner.address);
		assert.equal(isAuthorized, false);
	});

	it("should forward call", async function () {
		const txid = "0x0000000000000000000000000000000000000000000000000000000000000001";
		const role = "0x0000000000000000000000000000000000000000000000000000000000000000";
		await wallet.authorize(org.address, owner.address);
		await token.mint(wallet.address, amountToMint);
		await org.registerToken(token.address, txid);
		await org.authorizeTransfer(role, role);
		await token.addCategory(txid)
		const iface = new ethers.utils.Interface(ORG.abi);
		const calldata = iface.encodeFunctionData("transfer", [
			txid,
			txid,
			alice.address,
			[token.address],
			[amountToMint],
		]);
		expect(await wallet.execute(org.address, calldata))
			.to.emit(wallet, "Executed")
			.withArgs(org.address, calldata);
		const balanceOfAlice = await token.balanceOf(alice.address);
		assert.equal(balanceOfAlice.toString(), amountToMint);
	});
	it("should fail to authorize from non admin", async function () {
		try {
			await wallet.connect(alice).authorize(org.address, owner.address);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert ProxyWallet: not an organization admin",
			);
		}
	});
	it("should fail to revoke from non admin", async function () {
		try {
			await wallet.connect(alice).revoke(org.address, owner.address);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert ProxyWallet: not an organization admin",
			);
		}
	});
	it("should fail to execute from non admin", async function () {
		try {
			await wallet.connect(alice).execute(org.address, "0x00");
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(
				e.message,
				"VM Exception while processing transaction: revert ProxyWallet: sender unauthorized",
			);
		}
	});
	it("should execute then fail a call gracefully", async function () {
		const txid = "0x0000000000000000000000000000000000000000000000000000000000000001";
		await wallet.authorize(org.address, owner.address);
		await token.mint(wallet.address, amountToMint);
		const iface = new ethers.utils.Interface(ORG.abi);
		const calldata = iface.encodeFunctionData("transfer", [
			txid,
			txid,
			alice.address,
			[token.address],
			[amountToMint],
		]);

		try {
			await wallet.execute(org.address, calldata);
			should.fail("no error was thrown when it should have been", "");
		} catch (e) {
			assert.equal(e.message, "VM Exception while processing transaction: revert Organization: unknown token");
		}
	});
});
