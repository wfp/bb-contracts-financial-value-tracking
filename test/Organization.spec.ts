import { SignerWithAddress } from "@nomiclabs/hardhat-ethers/signers";
import chai, { expect } from "chai";
import { ethers, waffle } from "hardhat";

import { BaseToken, Organization, UniqueToken } from "../typechain";
import { checkTotalAccounting, getContractFactory } from "./utils";

chai.use(waffle.solidity);

describe("Organization - valid actions", () => {
	let token: BaseToken, org: Organization, unique: UniqueToken;
	let alice: SignerWithAddress, bob: SignerWithAddress, owner: SignerWithAddress, token3: BaseToken;

	const amountToMint = Math.pow(10, 8);
	const decimals = 2;
	const tokenId = ethers.utils.hexlify(ethers.utils.randomBytes(32));
	const tokenId2 = ethers.utils.hexlify(ethers.utils.randomBytes(32));
	const tokenId3 = ethers.utils.hexlify(ethers.utils.randomBytes(32));

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();

		const baseTokenFactory = await getContractFactory("BaseToken", owner);
		const uniqueTokenFactory = await getContractFactory("UniqueToken", owner);
		const organizationFactory = await getContractFactory("Organization", owner);
		const registrarFactory = await getContractFactory("SystemRegistrar", owner);

		const registrar = await registrarFactory.deploy();
		await registrar.deployed();

		org = await organizationFactory.deploy(registrar.address, owner.address);
		await org.deployed();

		token = await baseTokenFactory.deploy("test", "test", decimals, org.address);
		await token.deployed();

		unique = await uniqueTokenFactory.deploy("test", "test", org.address, false);
		await unique.deployed();

		token3 = await baseTokenFactory.deploy("test", "test", decimals, org.address);
		await token3.deployed();

		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
	});

	it("should setup access properly", async () => {
		const AdminManager = await org.ORG_ADMIN_MANAGER_ROLE();
		const userAdmin = await org.ORG_ADMIN_ROLE();

		expect(await org.isAdmin(owner.address)).to.be.true;
		expect(await org.getRoleAdmin(AdminManager)).to.equal(AdminManager);
		expect(await org.getRoleAdmin(userAdmin)).to.equal(AdminManager);
	});

	it("should authorize then revoke transfer", async () => {
		const role = ethers.utils.hexlify(ethers.utils.randomBytes(32));
		const role2 = ethers.utils.hexlify(ethers.utils.randomBytes(32));
		await org.registerToken(token.address, tokenId);
		await org.mint([token.address], [alice.address], [amountToMint]);

		await expect(org.authorizeTransfer(role, role)).to.emit(org, "AuthorizedTransfer").withArgs(role, role);
		expect(await org.isTransferAuthorized(role, role)).to.be.true;
		await expect(org.adjustUserRole(alice.address, role))
			.to.emit(org, "RoleAdjusted")
			.withArgs(alice.address, org.address, role);

		await org.connect(alice).transfer(alice.address, [token.address], [amountToMint]);
		await org.mint([token.address], [alice.address], [amountToMint]);
		await org.adjustUserRole(alice.address, role2);
		// Breaks here, see https://github.com/nomiclabs/hardhat/issues/1227
		await expect(org.transfer(alice.address, [token.address], [amountToMint])).to.be.reverted;

		await org.adjustUserRole(alice.address, role);
		await expect(org.revokeTransfer(role, role)).to.emit(org, "RevokedTransfer").withArgs(role, role);
		expect(await org.isTransferAuthorized(role, role)).to.be.false;
		// Breaks here, see https://github.com/nomiclabs/hardhat/issues/1227
		await expect(org.transfer(bob.address, [token.address], [amountToMint])).to.be.reverted;
	});

	it("should register a token and test batch calls", async () => {
		const nullString = "";
		await expect(org.registerToken(token.address, tokenId)).to.emit(org, "TokenAdded").withArgs(token.address);

		expect(await org.hasToken(token.address)).to.be.true;
		expect(await org.hasToken(token.address)).to.be.true;
		expect(await org.getTokenByAddress(token.address)).to.equal(tokenId);
		expect(await org.getTokenById(tokenId)).to.equal(token.address);
		expect(await org.getTokensCount()).to.equal(1);

		const getTokenAt = await org.getTokenAt(0);
		expect(getTokenAt.token).to.equal(token.address);
		expect(getTokenAt.id).to.equal(tokenId);

		await org.registerToken(unique.address, tokenId2);
		expect(await org.getTokensCount()).to.equal(2);

		expect(await org.getTokensAt(0, 1)).to.eql([token.address, unique.address]);
		expect(await org.getTokensAt(0, 0)).to.eql([token.address, unique.address]);

		const validities1 = await org.getValidities(0, 1);
		const validities2 = await org.getValidities(0, 0);

		expect(validities1[0][0].toString()).to.equal("0");
		expect(validities1[1][0].toString()).to.equal("0");
		expect(validities1[2][0].toString()).to.equal(nullString);
		expect(validities1[3][0].toString()).to.equal(token.address);

		expect(validities2[0][0].toString()).to.equal("0");
		expect(validities2[1][0].toString()).to.equal("0");
		expect(validities2[2][0].toString()).to.equal(nullString);
		expect(validities2[3][0].toString()).to.equal(token.address);

		expect(validities2[0][1].toString()).to.equal("0");
		expect(validities2[1][1].toString()).to.equal("0");
		expect(validities2[2][1].toString()).to.equal(nullString);
		expect(validities2[3][1].toString()).to.equal(unique.address);
		expect(validities2[3][0].toString()).to.equal(token.address);

		await org.registerToken(token3.address, tokenId3);

		const validities3 = await org.getValidities(1, 2);
		expect(validities3[3][0].toString()).to.equal(unique.address);
		expect(validities3[3][1].toString()).to.equal(token3.address);

		expect(await org.getTokensAt(1, 2)).to.eql([unique.address, token3.address]);
	});

	it("should mint then transfer then burn", async () => {
		await org.registerToken(token.address, tokenId);

		await org.mint([token.address], [alice.address], [amountToMint]);
		expect(await token.balanceOf(alice.address)).to.equal(amountToMint);

		await org.burn([token.address], [alice.address], [amountToMint]);
		expect(await token.balanceOf(alice.address)).to.equal(0);
	});

	it("should mint load test", async () => {
		await org.registerToken(token.address, tokenId);
		const arraySizeMint = 300;
		const receivers = Array(arraySizeMint).fill(alice.address);
		const amountsMint = Array(arraySizeMint).fill(100);
		const tokens = Array(arraySizeMint).fill(token.address);

		await org.mint(tokens, receivers, amountsMint);
	});

	it("should burn load test", async () => {
		await org.registerToken(token.address, tokenId);
		const arraySizeBurn = 200;
		const amountsBurn = Array(arraySizeBurn).fill(100);
		const tokens = Array(arraySizeBurn).fill(token.address);
		const receivers = Array(arraySizeBurn).fill(alice.address);

		await org.mint(tokens, receivers, amountsBurn, { gasLimit: ethers.BigNumber.from("30000000") });

		await org.burn(tokens, receivers, amountsBurn, { gasLimit: ethers.BigNumber.from("30000000") });
	});

	it("should mint then burn uniques", async () => {
		const uniqueTokenIds = [1, 2];
		await org.registerToken(unique.address, tokenId);

		await org.mintUniques([unique.address, unique.address], [alice.address, bob.address], uniqueTokenIds);
		expect(await unique.balanceOf(alice.address)).to.equal(1);
		expect(await unique.balanceOf(bob.address)).to.equal(1);
		expect(await unique.ownerOf(1)).to.equal(alice.address);
		expect(await unique.ownerOf(2)).to.equal(bob.address);

		await org.burnUniques([unique.address, unique.address], uniqueTokenIds);
		expect(await unique.balanceOf(alice.address)).to.equal(0);
		expect(await unique.balanceOf(bob.address)).to.equal(0);
	});

	it("should mint then transfer then adjust", async () => {
		const halfAmountToMint = amountToMint / 2;
		const txId = 0;

		await org.authorizeTransfer(ethers.constants.HashZero, ethers.constants.HashZero);
		await org.registerToken(token.address, tokenId);

		await org.mint([token.address], [alice.address], [amountToMint]);
		expect(await token.balanceOf(alice.address)).to.equal(amountToMint);

		await expect(org.connect(alice).transfer(bob.address, [token.address], [amountToMint]))
			.to.emit(org, "Transfer")
			.withArgs(alice.address, bob.address, txId, amountToMint);
		let tx = await org.knownTransaction(txId);
		expect(tx).to.be.true;

		await expect(org.adjust(txId, bob.address, owner.address, [token.address], [halfAmountToMint])).revertedWith(
			"Organization: invalid transaction accounts",
		);

		await expect(org.adjust(txId, alice.address, bob.address, [token.address], [-1 * halfAmountToMint]))
			.to.emit(org, "Adjusted")
			.withArgs(alice.address, bob.address, txId, -1 * halfAmountToMint);

		tx = await org.knownTransaction(txId);
		expect(tx).to.be.true;

		await expect(org.adjust(txId, alice.address, bob.address, [token.address], [halfAmountToMint]))
			.to.emit(org, "Adjusted")
			.withArgs(alice.address, bob.address, txId, halfAmountToMint);

		tx = await org.knownTransaction(txId);
		expect(tx).to.be.true;
		await checkTotalAccounting(token, org, alice.address, {
			totalMinted: amountToMint,
			totalBurned: 0,
			accountMinted: amountToMint,
			accountBurned: 0,
			accountBalances: amountToMint,
			spendIn: amountToMint,
			spendOut: amountToMint,
			adjustIn: amountToMint,
			adjustOut: amountToMint,
		});
	});

	it("should mint then do multiple transfers", async () => {
		const someAmountToMint = amountToMint / 10;
		let txId = 0;

		await org.authorizeTransfer(ethers.constants.HashZero, ethers.constants.HashZero);
		await org.registerToken(token.address, tokenId);

		await org.mint([token.address], [alice.address], [amountToMint]);
		expect(await token.balanceOf(alice.address)).to.equal(amountToMint);

		await expect(org.connect(alice).transfer(bob.address, [token.address], [someAmountToMint]))
			.to.emit(org, "Transfer")
			.withArgs(alice.address, bob.address, txId, someAmountToMint);
		expect(await org.knownTransaction(txId)).to.be.true;

		txId++;
		await expect(org.connect(alice).transfer(bob.address, [token.address], [someAmountToMint]))
			.to.emit(org, "Transfer")
			.withArgs(alice.address, bob.address, txId, someAmountToMint);
		expect(await org.knownTransaction(txId)).to.be.true;

		txId++;
		await expect(org.connect(alice).transfer(bob.address, [token.address], [someAmountToMint]))
			.to.emit(org, "Transfer")
			.withArgs(alice.address, bob.address, txId, someAmountToMint);
		expect(await org.knownTransaction(txId)).to.be.true;
	});

	it("should swap", async () => {
		const baseTokenFactory = await getContractFactory("BaseToken", owner);
		const token2 = await baseTokenFactory.deploy("test", "test", decimals, org.address);
		await token2.deployed();

		const token2Id = ethers.utils.hexlify(ethers.utils.randomBytes(32));

		await org.authorizeTransfer(ethers.constants.HashZero, ethers.constants.HashZero);
		await org.registerToken(token.address, tokenId);
		await org.registerToken(token2.address, token2Id);

		await org.mint([token2.address], [alice.address], [amountToMint]);
		expect(await token2.balanceOf(alice.address)).to.equal(amountToMint);

		await org.swap(alice.address, token2.address, token.address, amountToMint, amountToMint);
		expect(await token.balanceOf(alice.address)).to.equal(amountToMint);
		expect(await token2.balanceOf(alice.address)).to.equal(0);

		await checkTotalAccounting(token, org, alice.address, {
			totalMinted: amountToMint,
			totalBurned: 0,
			accountMinted: amountToMint,
			accountBurned: 0,
			accountBalances: amountToMint,
			spendIn: 0,
			spendOut: 0,
			adjustIn: 0,
			adjustOut: 0,
		});
		const orgBalance = await org.balanceOf(alice.address, [token.address, token2.address]);
		expect(orgBalance[0]).to.equal(amountToMint);
		expect(orgBalance[1]).to.equal(0);
	});

	it("should pause and unpause", async () => {
		await org.pause();
		expect(await org.paused()).to.be.true;

		await org.unpause();
		expect(await org.paused()).to.be.false;
	});
});

describe("Organization - invalid actions", () => {
	let token: BaseToken, org: Organization, unique: UniqueToken;
	let alice: SignerWithAddress, bob: SignerWithAddress, owner: SignerWithAddress;

	const amountToMint = Math.pow(10, 8);
	const tokenInfo = {
		decimals: 2,
		name: "Test Token",
		symbol: "TEST",
		id: ethers.utils.hexlify(ethers.utils.randomBytes(32)),
	};

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();

		const baseTokenFactory = await getContractFactory("BaseToken", owner);
		const uniqueTokenFactory = await getContractFactory("UniqueToken", owner);
		const organizationFactory = await getContractFactory("Organization", owner);
		const registrarFactory = await getContractFactory("SystemRegistrar", owner);

		const registrar = await registrarFactory.deploy();
		await registrar.deployed();

		org = await organizationFactory.deploy(registrar.address, owner.address);
		await org.deployed();

		token = await baseTokenFactory.deploy(tokenInfo.name, tokenInfo.symbol, tokenInfo.decimals, org.address);
		await token.deployed();

		unique = await uniqueTokenFactory.deploy("test", "test", org.address, false);
		await unique.deployed();

		const adminRole = await org.ORG_ADMIN_ROLE();
		await org.grantRole(adminRole, owner.address);
		await org.authorizeTransfer(ethers.constants.HashZero, ethers.constants.HashZero);
	});

	it("should fail to register a token", async () => {
		// await expect(org.registerToken(ethers.constants.AddressZero, tokenInfo.id)).revertedWith(
		// 	"Organization: invalid token address",
		// );
		await expect(org.registerToken(token.address, ethers.constants.HashZero)).revertedWith(
			"Organization: invalid token ID",
		);

		// Breaks here, see https://github.com/nomiclabs/hardhat/issues/1227
		await expect(org.connect(alice).registerToken(token.address, tokenInfo.id)).to.be.reverted;

		await org.registerToken(token.address, tokenInfo.id);
		await expect(org.registerToken(alice.address, tokenInfo.id)).revertedWith(
			"Organization: token ID already registered",
		);
		await expect(org.registerToken(token.address, tokenInfo.id)).revertedWith(
			"Organization: token already registered",
		);
	});

	it("should fail to transfer a token", async () => {
		await org.registerToken(token.address, tokenInfo.id);

		await expect(org.transfer(bob.address, [alice.address], [amountToMint])).revertedWith(
			"Organization: unknown token",
		);
		await expect(org.transfer(bob.address, [token.address], [amountToMint, amountToMint])).revertedWith(
			"Organization: tokens and amount length mismatch",
		);

		await org.mint([token.address], [alice.address], [amountToMint]);
		await org.connect(alice).transfer(bob.address, [token.address], [amountToMint]);

		await expect(org.connect(alice).transfer(bob.address, [token.address], [amountToMint])).revertedWith(
			"ERC20: transfer amount exceeds balance",
		);
	});

	it("should fail to swap a transfer", async () => {
		const tokenId2 = ethers.utils.hexlify(ethers.utils.randomBytes(32));

		const baseTokenFactory = await getContractFactory("BaseToken", owner);
		const token2 = await baseTokenFactory.deploy("test", "test", tokenInfo.decimals, org.address);
		await token2.deployed();

		await expect(
			org.connect(alice).swap(alice.address, token2.address, token.address, amountToMint, amountToMint),
		).revertedWith("Organization: not an admin");
		await expect(org.swap(alice.address, token2.address, token.address, amountToMint, amountToMint)).to.be.reverted;

		await org.registerToken(token2.address, tokenId2);

		await expect(org.swap(alice.address, token2.address, token.address, amountToMint, amountToMint)).to.be.reverted;
	});

	it("should fail to adjust a transfer", async () => {
		const txId = 0;

		await expect(
			org.connect(alice).adjust(txId, alice.address, bob.address, [token.address], [amountToMint]),
		).revertedWith("Organization: not an admin");
		await expect(org.adjust(txId, alice.address, bob.address, [token.address], [amountToMint])).revertedWith(
			"Organization: unknown transaction",
		);

		await org.registerToken(token.address, tokenInfo.id);
		await org.authorizeTransfer(ethers.constants.HashZero, ethers.constants.HashZero);
		await org.mint([token.address], [alice.address], [amountToMint]);
		await org.connect(alice).transfer(bob.address, [token.address], [amountToMint]);

		await expect(org.adjust(txId, owner.address, bob.address, [token.address], [amountToMint])).revertedWith(
			"Organization: invalid transaction accounts",
		);
		await expect(org.adjust(txId, alice.address, owner.address, [token.address], [amountToMint])).revertedWith(
			"Organization: invalid transaction accounts",
		);
		await expect(org.adjust(txId, alice.address, bob.address, [alice.address], [amountToMint])).to.be.reverted;
	});

	it("should fail to mint a token", async () => {
		await expect(org.connect(alice).mint([token.address], [alice.address], [amountToMint])).revertedWith(
			"Organization: not an admin",
		);
		await expect(org.mint([token.address], [alice.address], [amountToMint])).to.be.reverted;

		await org.registerToken(token.address, tokenInfo.id);

		await expect(org.mint([token.address], [alice.address], [amountToMint, amountToMint])).revertedWith(
			"Organization: accounts and values length mismatch",
		);
		await expect(
			org.mint([token.address], [alice.address, alice.address], [amountToMint, amountToMint]),
		).revertedWith("Organization: accounts and tokens length mismatch");
	});

	it("should fail to burn a token", async () => {
		await expect(org.connect(alice).burn([token.address], [alice.address], [amountToMint])).revertedWith(
			"Organization: not an admin",
		);
		await expect(org.burn([token.address], [alice.address], [amountToMint])).to.be.reverted;

		await org.registerToken(token.address, tokenInfo.id);

		await expect(org.burn([token.address], [alice.address], [amountToMint, amountToMint])).revertedWith(
			"Organization: tokens and values length mismatch",
		);

		await expect(org.burn([token.address], [alice.address, alice.address], [amountToMint])).revertedWith(
			"Organization: tokens and accounts length mismatch",
		);
	});

	it("should fail to mint a unique", async () => {
		await expect(org.connect(alice).mintUniques([unique.address], [alice.address], [amountToMint])).revertedWith(
			"Organization: not an admin",
		);
		await expect(org.mintUniques([unique.address], [alice.address], [amountToMint])).to.be.reverted;

		await org.registerToken(unique.address, tokenInfo.id);

		await expect(org.mintUniques([unique.address], [alice.address], [amountToMint, amountToMint])).revertedWith(
			"Organization: accounts and values length mismatch",
		);

		await expect(org.mintUniques([token.address], [alice.address, alice.address], [amountToMint, amountToMint])).to
			.be.reverted;
	});

	it("should fail to burn a unique", async () => {
		await expect(org.connect(alice).burnUniques([unique.address], [amountToMint])).revertedWith(
			"Organization: not an admin",
		);
		await expect(org.burnUniques([unique.address], [amountToMint])).to.be.reverted;

		await org.registerToken(unique.address, tokenInfo.id);

		await expect(org.burnUniques([unique.address], [amountToMint, amountToMint])).revertedWith(
			"Organization: tokens and values length mismatch",
		);
	});

	it("should fail to pause and unpause from non admin", async () => {
		await expect(org.connect(alice).pause()).revertedWith("Organization: not an admin");
		await expect(org.connect(alice).unpause()).revertedWith("Organization: not an admin");
	});
	it("should fail to give role from non admin", async () => {
		const role = ethers.utils.hexlify(ethers.utils.randomBytes(32));
		// Breaks here, see https://github.com/nomiclabs/hardhat/issues/1227
		await expect(org.connect(alice).adjustUserRole(alice.address, role)).to.be.reverted;
	});

	it("should fail all paused calls", async () => {
		await org.pause();

		// Breaks here, see https://github.com/nomiclabs/hardhat/issues/1227
		await expect(org.registerToken(token.address, tokenInfo.id)).to.be.reverted;

		await expect(org.transfer(alice.address, [token.address], [amountToMint])).revertedWith(
			"Pausable: paused",
		);
		await expect(
			org.adjust(tokenInfo.id, alice.address, bob.address, [token.address], [amountToMint]),
		).revertedWith("Pausable: paused");
		await expect(org.swap(alice.address, token.address, token.address, amountToMint, amountToMint)).revertedWith(
			"Pausable: paused",
		);
		await expect(org.mint([token.address], [alice.address], [amountToMint])).revertedWith("Pausable: paused");
		await expect(org.burn([token.address], [alice.address], [amountToMint])).revertedWith("Pausable: paused");
	});
});
