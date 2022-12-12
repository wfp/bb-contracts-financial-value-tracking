import { SignerWithAddress } from "@nomiclabs/hardhat-ethers/signers";
import chai, { expect } from "chai";
import { ethers, waffle } from "hardhat";

import { BaseToken, Organization, ProxyWallet } from "../typechain";
import { getContractFactory } from "./utils";

chai.use(waffle.solidity);

describe("ProxyWallet", () => {
	let token: BaseToken, org: Organization, wallet: ProxyWallet;
	let alice: SignerWithAddress, owner: SignerWithAddress;

	const amountToMint = Math.pow(10, 8);
	const decimals = 2;
	const tokenId = ethers.utils.hexlify(ethers.utils.randomBytes(32));

	beforeEach(async () => {
		[owner, alice] = await ethers.getSigners();

		const baseTokenFactory = await getContractFactory("BaseToken", owner);
		const organizationFactory = await getContractFactory("Organization", owner);
		const registrarFactory = await getContractFactory("SystemRegistrar", owner);
		const proxyWalletFactory = await getContractFactory("ProxyWallet", owner);

		const registrar = await registrarFactory.deploy();
		await registrar.deployed();
		await registrar.initialize();

		org = await organizationFactory.deploy(registrar.address, owner.address);
		await org.deployed();

		token = await baseTokenFactory.deploy("test", "test", decimals, org.address);
		await token.deployed();

		wallet = await proxyWalletFactory.deploy();
		await wallet.deployed();

		await org.grantRole(await org.ORG_ADMIN_ROLE(), owner.address);
	});

	it("should authorize then revoke", async () => {
		await expect(wallet.authorize(org.address, owner.address))
			.to.emit(wallet, "Authorized")
			.withArgs(org.address, owner.address);

		expect(await wallet.isAuthorized(org.address, owner.address)).to.be.true;

		await expect(wallet.revoke(org.address, owner.address))
			.to.emit(wallet, "Revoked")
			.withArgs(org.address, owner.address);

		expect(await wallet.isAuthorized(org.address, owner.address)).to.be.false;
	});

	it("should forward call", async () => {
		const txid = ethers.utils.hexlify(ethers.utils.randomBytes(32));

		await wallet.authorize(org.address, owner.address);
		await token.mint(wallet.address, amountToMint);
		await org.registerToken(token.address, tokenId);
		await org.authorizeTransfer(ethers.constants.HashZero, ethers.constants.HashZero);

		const calldata = org.interface.encodeFunctionData("transfer", [
			txid,
			alice.address,
			[token.address],
			[amountToMint],
		]);
		await expect(wallet.execute(org.address, calldata)).to.emit(wallet, "Executed").withArgs(org.address, calldata);

		expect(await token.balanceOf(alice.address)).to.equal(amountToMint);
	});

	it("should fail to authorize from non admin", async () => {
		await expect(wallet.connect(alice).authorize(org.address, owner.address)).revertedWith(
			"ProxyWallet: not an organization admin",
		);
	});

	it("should fail to revoke from non admin", async () => {
		await expect(wallet.connect(alice).revoke(org.address, owner.address)).revertedWith(
			"ProxyWallet: not an organization admin",
		);
	});

	it("should fail to execute from non admin", async () => {
		await expect(wallet.connect(alice).execute(org.address, "0x00")).revertedWith(
			"ProxyWallet: sender unauthorized",
		);
	});

	it("should execute then fail a call gracefully", async () => {
		const txid = ethers.utils.hexlify(ethers.utils.randomBytes(32));

		await wallet.authorize(org.address, owner.address);
		await token.mint(wallet.address, amountToMint);

		const calldata = org.interface.encodeFunctionData("transfer", [
			txid,
			alice.address,
			[token.address],
			[amountToMint],
		]);
		await expect(wallet.execute(org.address, calldata)).revertedWith("Organization: unknown token");
	});

	it("should fail to execute for invalid address", async () => {
		await expect(wallet.execute(alice.address, "0x00")).revertedWith("ProxyWallet: Invalid contract address");
	});
});
