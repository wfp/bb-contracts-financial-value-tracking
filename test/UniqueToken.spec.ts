import { SignerWithAddress } from "@nomiclabs/hardhat-ethers/signers";
import chai, { expect } from "chai";
import { ethers, waffle } from "hardhat";

import { UniqueToken, Organization, ProxyWallet } from "../typechain";
import { getContractFactory } from "./utils";

chai.use(waffle.solidity);

describe("UniqueToken - valid actions", () => {
	let token: UniqueToken,
		alice: SignerWithAddress,
		bob: SignerWithAddress,
		owner: SignerWithAddress,
		org: Organization,
		wallet: ProxyWallet;

	const tokenId = 1;

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();

		const uniqueTokenFactory = await getContractFactory("UniqueToken", owner);
		const organizationFactory = await getContractFactory("Organization", owner);
		const registrarFactory = await getContractFactory("SystemRegistrar", owner);
		const proxyWalletFactory = await getContractFactory("ProxyWallet", owner);

		const registrar = await registrarFactory.deploy();
		await registrar.deployed();
		await registrar.initialize();

		org = await organizationFactory.deploy(registrar.address, owner.address);
		await org.deployed();

		token = await uniqueTokenFactory.deploy("test", "test", org.address, true);
		await token.deployed();

		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
		await org.authorizeTransfer(ethers.constants.HashZero, ethers.constants.HashZero);

		wallet = await proxyWalletFactory.deploy();
		await wallet.deployed();
	});

	it("should return organization", async () => {
		expect(await token.organization()).to.equal(org.address);
	});

	it("should mint set token uri then burn", async () => {
		const balanceOfAliceBefore = await token.balanceOf(alice.address);
		await expect(token.mint(alice.address, tokenId))
			.to.emit(token, "Transfer")
			.withArgs(ethers.constants.AddressZero, alice.address, tokenId);

		const accounting = await token.globalAccounting();
		expect(accounting.minted).to.equal(1, "one token should be minted");
		expect(accounting.burned).to.equal(0, "no token should be burned");

		token.setTokenURI(tokenId, "test");

		expect(await token.tokenURI(tokenId)).equal("test", "token uri should be test");

		const balanceOfAliceAfter = await token.balanceOf(alice.address);

		expect(balanceOfAliceBefore).to.equal(0, "alice should have no tokens to start");
		expect(balanceOfAliceAfter).to.equal(1, "alice should have gotten minted");

		await expect(token.burn(1))
			.to.emit(token, "Transfer")
			.withArgs(alice.address, ethers.constants.AddressZero, tokenId);

		expect(await token.balanceOf(alice.address)).equal(0, "alice should have no tokens left");

		const accounting2 = await token.globalAccounting();
		expect(accounting2.burned).to.equal(1, "one token should be burned");
		expect(accounting2.minted).to.equal(1, "one token should be minted");
	});

	it("should mint then send", async () => {
		await token.mint(bob.address, tokenId);
		await token.connect(bob).transferFrom(bob.address, alice.address, tokenId);
		expect(await token.balanceOf(alice.address)).to.equal(1, "alice should have token");
		expect(await token.balanceOf(bob.address)).to.equal(0, "bob should not have token");

		await token.connect(alice).approve(owner.address, tokenId);
		await token["safeTransferFrom(address,address,uint256)"](alice.address, bob.address, tokenId);

		expect(await token.balanceOf(alice.address)).to.equal(0, "alice should not have token");
		expect(await token.balanceOf(bob.address)).to.equal(1, "bob should have token");

		await token.mint(bob.address, 2);
		await token.connect(bob).approve(owner.address, tokenId);
		await token["safeTransferFrom(address,address,uint256)"](bob.address, alice.address, tokenId);

		expect(await token.balanceOf(alice.address)).to.equal(1, "alice should have token");
		expect(await token.balanceOf(bob.address)).to.equal(1, "bob should have token");

		// should safe transfer to a proxy wallet (implemented erc721 reciever)
		await token.connect(alice)["safeTransferFrom(address,address,uint256)"](alice.address, wallet.address, tokenId);
		await expect(
			token.connect(bob)["safeTransferFrom(address,address,uint256)"](bob.address, org.address, 2),
		).revertedWith("ERC721: transfer to non ERC721Receiver implementer");
	});

	it("should change organization", async () => {
		await token.changeOrganization(alice.address);
		const org = await token.organization();
		expect(org).to.equal(alice.address);
	});

	it("should return 0 for validty", async () => {
		const valid = await token.validity();
		expect(valid.validFrom).to.equal(0);
		expect(valid.validUntil).to.equal(0);
	});

	it("should set metadata", async () => {
		const metadata = ethers.utils.formatBytes32String("test");
		expect(await token.setMetadata(metadata))
			.to.emit(token, "MetadataChange")
			.withArgs(metadata);
		expect(await token.metadata()).to.equal(metadata);
	});
});

describe("UniqueToken - invalid actions", () => {
	let token: UniqueToken,
		alice: SignerWithAddress,
		bob: SignerWithAddress,
		owner: SignerWithAddress,
		org: Organization,
		uniqueTokenFactory: any;
	const tokenId = 1;
	const role = ethers.utils.hexlify(ethers.utils.randomBytes(32));
	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();

		uniqueTokenFactory = await getContractFactory("UniqueToken", owner);
		const organizationFactory = await getContractFactory("Organization", owner);
		const registrarFactory = await getContractFactory("SystemRegistrar", owner);

		const registrar = await registrarFactory.deploy();
		await registrar.deployed();
		await registrar.initialize();

		org = await organizationFactory.deploy(registrar.address, owner.address);
		await org.deployed();

		token = await uniqueTokenFactory.deploy("test", "test", org.address, true);
		await token.deployed();

		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
	});

	it("should fail to transfer more than owned", async () => {
		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
		await org.authorizeTransfer(ethers.constants.HashZero, ethers.constants.HashZero);

		await expect(token.connect(bob).transferFrom(bob.address, alice.address, tokenId)).revertedWith(
			"ERC721: operator query for nonexistent token",
		);

		await expect(token.connect(alice).mint(alice.address, tokenId)).revertedWith("unauthorized");
		await expect(token.connect(alice).burn(tokenId)).revertedWith("unauthorized");
	});

	it("should fail transfer and transfer from", async () => {
		// Breaks here, see https://github.com/nomiclabs/hardhat/issues/1227
		await expect(token.transferFrom(owner.address, alice.address, 1)).to.be.reverted;
		await expect(token.transferFrom(alice.address, bob.address, 1)).to.be.reverted;
	});

	it("should fail all paused calls", async () => {
		await token.mint(owner.address, tokenId);
		await org.pause();
		await expect(token.transferFrom(owner.address, alice.address, tokenId)).to.be.reverted;

		await expect(token.mint(alice.address, 2)).to.be.reverted;
		await expect(token.burn(tokenId)).to.be.reverted;
		await expect(token.connect(alice).setTokenURI(tokenId, "test")).revertedWith("paused");
	});

	it("should fail to set metadata from non admin", async () => {
		await token.mint(owner.address, tokenId);
		await expect(token.connect(alice).setTokenURI(tokenId, "test")).revertedWith("unauthorized");
	});
	it("should fail to set global metadata from non admin", async () => {
		const metadata = ethers.utils.formatBytes32String("test");
		await expect(token.connect(alice).setMetadata(metadata)).revertedWith("unauthorized");
	});
	it("should fail to transfer if non transferable", async () => {
		const token2 = await uniqueTokenFactory.deploy("test", "test", org.address, false);
		await token2.mint(owner.address, tokenId);
		await expect(token2.transferFrom(owner.address, alice.address, tokenId)).to.be.reverted;
	});
});

describe("UniqueToken - invalid deployment", () => {
	it("should fail for zero address _org", async () => {
		const [owner] = await ethers.getSigners();
		const uniqueTokenFactory = await getContractFactory("UniqueToken", owner);
		await expect(uniqueTokenFactory.deploy("error", "error", ethers.constants.AddressZero, false)).revertedWith(
			"Organization address cannot be the zero address.");
	});
});
