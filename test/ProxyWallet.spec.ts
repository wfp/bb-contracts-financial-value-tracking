import chai from "chai";
import { ethers, waffle, artifacts } from "hardhat";
import "@nomiclabs/hardhat-ethers";
import "@nomiclabs/hardhat-waffle";
chai.use(waffle.solidity);
import { expect, assert } from "chai";
import should from "should";
import { checkAllBalances, checkTotalAccounting, increaseTime } from "./utils";
import abi from "../artifacts/contracts/tokens/ExpiringToken.sol/ExpiringToken.json";

describe("Proxy Wallet", function () {
	let wallet: any, alice: any, bob: any, owner: any, org: any, block: any, token: any, ORG: any;
	const amountToMint = "1000000000000000000";

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();
		ORG = await artifacts.readArtifact("Organization");
		org = await waffle.deployContract(owner, ORG);
		await org.deployed();

		const Token = await artifacts.readArtifact("BaseToken");
		token = await waffle.deployContract(owner, Token, ["test", "test", org.address]);
		await token.deployed();

		const Wallet = await artifacts.readArtifact("ProxyWallet");
		block = await ethers.provider.getBlock("latest");
		wallet = await waffle.deployContract(owner, Wallet);
		await wallet.deployed();
		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
	});
	it.only("should authorize then revoke", async function () {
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

	it.only("should forward call", async function () {
		const txid = "0x0000000000000000000000000000000000000000000000000000000000000001";
		const role = "0x0000000000000000000000000000000000000000000000000000000000000000";
		await wallet.authorize(org.address, owner.address);
		await token.mint(wallet.address, amountToMint);
		await org.registerToken(token.address, txid);
		await org.authorizeTransfer(role, role);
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
});
