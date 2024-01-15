import { SignerWithAddress } from "@nomiclabs/hardhat-ethers/signers";
import { expect } from "chai";
import { ethers } from "hardhat";

import {
	BaseToken,
	BaseToken__factory,
	UniqueToken__factory,
	ExpiringToken__factory,
	Organization,
	Organization__factory,
	ProxyWallet__factory,
	RestrictedResolver__factory,
	SystemAccessControl__factory,
	SystemRegistrar__factory,
	TokenFactory__factory,
	WalletFactory__factory,
	OrganizationFactory__factory,
	ENSRegistry__factory,
} from "../typechain";

interface Accounting {
	totalMinted: number;
	totalBurned: number;
	accountMinted: number;
	accountBurned: number;
	accountBalances: number;
	spendIn: number;
	spendOut: number;
	adjustIn: number;
	adjustOut: number;
}

type ContractName =
	| "BaseToken"
	| "UniqueToken"
	| "ExpiringToken"
	| "Organization"
	| "ProxyWallet"
	| "RestrictedResolver"
	| "SystemAccessControl"
	| "SystemRegistrar"
	| "TokenFactory"
	| "WalletFactory"
	| "OrganizationFactory"
	| "ENS";

export async function checkAllBalances(token: BaseToken, user: string, balance: number) {
	expect(await token.balanceOf(user)).to.equal(balance, "total balance");
}

export async function checkTotalAccounting(
	token: BaseToken,
	org: Organization,
	address: string,
	accounting: Accounting,
) {
	const accountRole = await org.userRole(address);
	const globalAccounting = await token.globalAccounting();
	const roleAccounting = await token.roleAccounting(accountRole);

	expect(globalAccounting.minted).to.equal(accounting.totalMinted);
	expect(globalAccounting.burned).to.equal(accounting.totalBurned);
	expect(roleAccounting.minted).to.equal(accounting.accountMinted);
	expect(roleAccounting.burned).to.equal(accounting.accountBurned);
	expect(roleAccounting.spendIn).to.equal(accounting.spendIn);
	expect(roleAccounting.spendOut).to.equal(accounting.spendOut);
	expect(roleAccounting.adjustIn).to.equal(accounting.adjustIn);
	expect(roleAccounting.adjustOut).to.equal(accounting.adjustOut);
}

export async function increaseTime(time: number) {
	await ethers.provider.send("evm_increaseTime", [time]);
	await ethers.provider.send("evm_mine", []);
}

export async function getContractFactory(
	contractName: "BaseToken",
	owner: SignerWithAddress,
): Promise<BaseToken__factory>;

export async function getContractFactory(
	contractName: "UniqueToken",
	owner: SignerWithAddress,
): Promise<UniqueToken__factory>;

export async function getContractFactory(
	contractName: "ExpiringToken",
	owner: SignerWithAddress,
): Promise<ExpiringToken__factory>;

export async function getContractFactory(
	contractName: "Organization",
	owner: SignerWithAddress,
): Promise<Organization__factory>;

export async function getContractFactory(
	contractName: "ProxyWallet",
	owner: SignerWithAddress,
): Promise<ProxyWallet__factory>;

export async function getContractFactory(
	contractName: "RestrictedResolver",
	owner: SignerWithAddress,
): Promise<RestrictedResolver__factory>;

export async function getContractFactory(
	contractName: "SystemAccessControl",
	owner: SignerWithAddress,
): Promise<SystemAccessControl__factory>;

export async function getContractFactory(
	contractName: "SystemRegistrar",
	owner: SignerWithAddress,
): Promise<SystemRegistrar__factory>;

export async function getContractFactory(
	contractName: "TokenFactory",
	owner: SignerWithAddress,
): Promise<TokenFactory__factory>;

export async function getContractFactory(
	contractName: "WalletFactory",
	owner: SignerWithAddress,
): Promise<WalletFactory__factory>;

export async function getContractFactory(
	contractName: "OrganizationFactory",
	owner: SignerWithAddress,
): Promise<OrganizationFactory__factory>;

export async function getContractFactory(contractName: "ENS", owner: SignerWithAddress): Promise<ENSRegistry__factory>;

export async function getContractFactory(contractName: ContractName, owner: SignerWithAddress) {
	const factory = await ethers.getContractFactory(contractName, owner);
	return factory;
}
