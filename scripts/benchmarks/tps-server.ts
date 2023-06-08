import fs from "fs";
import { promisify } from "util";

import express from "express";
import BodyParser from "body-parser";

import { ethers } from "hardhat";

import { Provider, TransactionResponse } from "@ethersproject/abstract-provider";
import { Wallet } from "@ethersproject/wallet";
import { BigNumber } from "ethers";

const axios = require('axios')

const ETHEREUM_JSONRPC_URL = process.env.ETHEREUM_JSONRPC_URL || "http://127.0.0.1:8545";

const TESTING = parseInt(process.env.TESTING || "0") || 0;

const ACCOUNTS = parseInt(process.env.ACCOUNTS || "100") || 100;

const PORT = parseInt(process.env.PORT || "0") || 8181;

const CONFIG_FILE = "/tmp/WFP/config.json";
const ACCOUNTS_FILE = "/tmp/WFP/accounts.json";

const WORLD_CONTRACT_ADDRESS = "0x8ce21fD88133Aa98551DF35ca3B7F460AaB993F9";
const AGENCY_ID = "WFP";
const SPEND_BALANCE_DETAILS = {
	vendor: "0x00571E8f517F4c0f3Cb2D23cB9b7794827a49716",
	amount: 1,
	token: "WFP-YEM-YEM-FOD",
};

interface Payload {
	account: Wallet,
	wallet: string,
}

// Map from key-id to the private key
const accountMap = new Map<number, Wallet>();
const payloadMap = new Map<number, Payload>();
const nonceMap = new Map<number, number>();

const getDeployer = async (staticProvider: Provider, configFilename: string) => {
	try {
		const config = await readJSON(configFilename);
		return new ethers.Wallet(config.deployer.privateKey, staticProvider);
	} catch (_) {
		return ethers.Wallet.createRandom().connect(staticProvider);
	}
}

const readJSON = async (filename: string) => {
	const j = await promisify(fs.readFile)(filename);
	return JSON.parse(j.toString());
}

async function setupAccounts(staticProvider: Provider, accountsFilename: string, length: number) {

	let account: Wallet | null = null;
	try {
		const keysByIds = await readJSON(accountsFilename);
		console.log(`[accounts] Reading ${Object.keys(keysByIds).length} accounts...`);
		for (let k of Object.keys(keysByIds)) {
			account = new ethers.Wallet(keysByIds[k].privateKey, staticProvider);
			accountMap.set(parseInt(k), account);
		}
		return;
	} catch (error: any) { }

	let data: any = {};
	console.log(`[accounts] Creating ${length} accounts...`);
	for (let k = 0; k < length; k++) {
		account = ethers.Wallet.createRandom().connect(staticProvider);
		accountMap.set(k, account);
		data[k] = { address: account.address, privateKey: account.privateKey };
	}
	await promisify(fs.writeFile)(accountsFilename, JSON.stringify(data, null, 2));

}

const post = async (method: string, params: any[]) => {
	let r = await axios.post(
		ETHEREUM_JSONRPC_URL,
		{
			jsonrpc: "2.0",
			method,
			params,
			id: 1
		},
		{ headers: { 'Content-Type': 'application/json' } }
	);
	return r.data.result;
}

const wait = async (tx: TransactionResponse) => {
	if (!TESTING) return (await tx.wait()).logs;
	else {
		let result = await post("eth_getTransactionReceipt", [tx.hash]);
		while (!result) {
			await new Promise(r => setTimeout(r, 5));
			result = await post("eth_getTransactionReceipt", [tx.hash]);
		}
		return result;
	}
}

const deploy = async (deployer: Wallet, staticProvider: Provider, configFilename: string) => {

	const gasPrice = deployer.getGasPrice();

	console.log(`[deploy] SystemRegistrar`);
	const systemRegistrarFactory = await ethers.getContractFactory("SystemRegistrar", deployer);
	const systemRegistrar = await systemRegistrarFactory.deploy({ gasLimit: 30000000, gasPrice });
	await wait(systemRegistrar.deployTransaction);

	// v3 Only!!!
	// let tx0 = await systemRegistrar.initialize();

	const accessAddress = await systemRegistrar.accessControl();
	const tokenFactoryAddress = await systemRegistrar.tokenFactory();
	const walletFactoryAddress = await systemRegistrar.walletFactory();
	const organizationFactoryAddress = await systemRegistrar.organizationFactory();

	console.log(`[deploy] SystemRegistrar -> ${systemRegistrar.address}`);

	// Access
	console.log(`[deploy] Access`);
	const access = (await ethers.getContractFactory("SystemAccessControl", deployer)).attach(accessAddress);

	let tx1 = await access.grantRole(await systemRegistrar.USER_ADMIN(), deployer.address, { gasLimit: 30000000, gasPrice });
	await wait(tx1);
	let tx2 = await access.grantRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), organizationFactoryAddress, { gasLimit: 30000000, gasPrice });
	await wait(tx2);

	// Creating an Organization
	console.log(`[deploy] Creating an Organization`);
	const orgFactory = (await ethers.getContractFactory("OrganizationFactory", deployer)).attach(organizationFactoryAddress);
	let orgName = "yem"
	let label = ethers.utils.id(orgName.toLowerCase());
	let tx3 = await orgFactory.newOrganization(label, { gasLimit: 30000000, gasPrice });

	// Getting new Org address in Events
	let tx3Receipt = await tx3.wait();
	let searchOrgCreatedEvent = tx3Receipt.events?.find((e: any) => e.event === "OrganizationCreated");
	let newOrgAddress = searchOrgCreatedEvent.args.organization;

	// Setting new Org role
	console.log(`[deploy] Setting Organization Roles up`);
	let organization = (await ethers.getContractFactory("Organization", deployer)).attach(newOrgAddress);
	let adminRole = await organization.ORG_ADMIN_ROLE();
	let tx4 = await organization.grantRole(adminRole, deployer.address, { gasLimit: 30000000, gasPrice });
	await wait(tx4);

	// Authorizing Org Transfers for Beneficiary and Vendor roles
	console.log(`[deploy] Organization authorizeTransfer`);
	const beneficiaryRole = ethers.utils.id("BENEFICIARY");
	const vendorRole = ethers.utils.id("VENDOR");
	let tx5 = await organization.authorizeTransfer(beneficiaryRole, beneficiaryRole, { gasLimit: 30000000, gasPrice });
	await wait(tx5);
	let tx6 = await organization.authorizeTransfer(beneficiaryRole, vendorRole, { gasLimit: 30000000, gasPrice });
	await wait(tx6);
	let tx7 = await organization.authorizeTransfer(vendorRole, vendorRole, { gasLimit: 30000000, gasPrice });
	await wait(tx7);
	let tx8 = await organization.authorizeTransfer(vendorRole, beneficiaryRole, { gasLimit: 30000000, gasPrice });
	await wait(tx8);

	// Token
	console.log(`[deploy] Token`);
	const oneMonth = 30 * 86400;
	const expiringTokenFactory = await ethers.getContractFactory("ExpiringToken", deployer);

	const block = await ethers.provider.getBlock("latest");
	const validFrom = block.timestamp;
	const validUntil = block.timestamp + oneMonth;

	const token = await expiringTokenFactory.deploy(
		"test",
		"test",
		2,
		organization.address,
		validFrom,
		validUntil,
		{ gasLimit: 30000000, gasPrice }
	);
	await wait(token.deployTransaction);

	console.log(`[deploy] Organization Registering Token`);
	const tokenId = ethers.utils.hexlify(ethers.utils.randomBytes(32));
	let tps9 = await organization.registerToken(token.address, tokenId, { gasLimit: 30000000, gasPrice });
	await wait(tps9);

	const beneficiary = ethers.Wallet.createRandom().connect(staticProvider);

	const config = {
		deployer: {
			address: deployer.address,
			privateKey: deployer.privateKey,
		},
		systemRegistrar: systemRegistrar.address,
		walletFactoryAddress: walletFactoryAddress,
		tokenFactoryAddress: tokenFactoryAddress,
		organizationFactoryAddress: organizationFactoryAddress,
		access: accessAddress,
		orgs: [
			{
				address: newOrgAddress,
				label: label,
				name: orgName
			}
		],
		organizationAddress: newOrgAddress,
		tokenAddress: token.address,
		vendorRole: vendorRole,
		beneficiaryRole: beneficiaryRole,
		beneficiary: {
			address: beneficiary.address,
			privateKey: beneficiary.privateKey,
		},
	};

	console.log(JSON.stringify(config, null, 2));
	await promisify(fs.writeFile)(configFilename, JSON.stringify(config, null, 2));
	return config;
}

const waitForReceipt = async (txHash: string, delay: number) => {
	let tx = await post("eth_getTransactionReceipt", [txHash]);
	while (!tx) {
		await new Promise(r => setTimeout(r, delay));
		tx = await post("eth_getTransactionReceipt", [txHash]);
	}
	return tx;
}

const getWalletAddressFromLogs = async (txHash: string) => {
	let tx = await waitForReceipt(txHash, 500);
	return tx.logs[0].topics[1].slice(26);
}

const batchCreateWallets = async (deployer: Wallet, config: any, length: number) => {
	const walletFactory = (await ethers.getContractFactory("WalletFactory", deployer)).attach(config.walletFactoryAddress);

	let gasLimit = ethers.BigNumber.from("1000000");
	let gasPrice = await deployer.getGasPrice();

	let unsigned = await walletFactory.populateTransaction.newWallet(config.vendorRole);
	unsigned = {
		...unsigned,
		gasLimit,
		gasPrice,
		nonce: await deployer.getTransactionCount(),
		chainId: await deployer.getChainId(),
	};

	let hashes: any = {};
	for (let k = 0; k < length; k++) {
		console.log(`[batchCreateWallets] Creating Wallet: ${k}`);
		let payload = await deployer.signTransaction(unsigned);
		let txHash = await post("eth_sendRawTransaction", [payload]);
		hashes[k] = txHash;
		if (k > 0 && k % 100 == 0) {
			console.log(`[batchCreateWallets] Waiting for ${txHash} receipt...`);
			await waitForReceipt(txHash, 250);
		}
		unsigned.nonce!++;
	}

	console.log(`[batchCreateWallets] Getting Wallets' addresses...`);
	let wallets: any = {};
	for (let k = 0; k < length; k++) {
		let walletAddress = await getWalletAddressFromLogs(hashes[k]);
		console.log(`[batchCreateWallets] Wallet ${k} address: ${walletAddress}`);
		wallets[k] = `0x${walletAddress}`;
	}
	return wallets;
}

const setupWallets = async (
	deployer: Wallet,
	config: any,
	length: number,
	walletsFilename: string,
) => {

	try {
		const walletsFromJSON = await readJSON(walletsFilename);
		console.log(`[wallets] Reading ${Object.keys(walletsFromJSON).length} wallets...`);
		for (let k of Object.keys(walletsFromJSON)) {
			let account = new ethers.Wallet(walletsFromJSON[k].account.privateKey, deployer.provider);
			let wallet = walletsFromJSON[k].wallet;
			payloadMap.set(parseInt(k), { account, wallet });
		}
		return;
	} catch (error: any) { }

	console.log(`[accounts] Creating ${length} wallets...`);

	const organizationAddress = config.organizationAddress;
	const tokenAddress = config.tokenAddress;
	const vendorRole = config.vendorRole;
	const beneficiaryRole = config.beneficiaryRole;
	const beneficiaryAddress = config.beneficiary.address;

	const gasPrice = deployer.getGasPrice();
	const amountToMint = 1000000000;

	console.log(`[wallets] Contracts' Factories`);
	const organization = (await ethers.getContractFactory("Organization", deployer)).attach(organizationAddress);
	const token = (await ethers.getContractFactory("ExpiringToken", deployer)).attach(tokenAddress);

	const wallets = await batchCreateWallets(deployer, config, length);

	let data: any = {};
	for (let k = 0; k < length; k++) {
		const account = accountMap.get(k)!;

		console.log(`[wallets] Setting Wallet ${k} up for ${account.address}`);

		const wallet = (await ethers.getContractFactory("ProxyWallet", deployer)).attach(wallets[k]);

		await wallet.authorize(organization.address, account.address, { gasLimit: 30000000, gasPrice });
		await token.mint(wallet.address, amountToMint, { gasLimit: 30000000, gasPrice });
		await organization.adjustUserRole(wallet.address, vendorRole, { gasLimit: 30000000, gasPrice });
		await organization.adjustUserRole(beneficiaryAddress, beneficiaryRole, { gasLimit: 30000000, gasPrice });

		let calldata = organization.interface.encodeFunctionData("transfer", [
			beneficiaryAddress,
			[token.address],
			[1],
		]);

		let unsigned = await wallet.populateTransaction.execute(organizationAddress, calldata);
		data[k] = {
			account: {
				address: account.address,
				privateKey: account.privateKey,
			},
			wallet: wallet.address,
			executeData: unsigned.data,
		}
		payloadMap.set(k, { account, wallet: wallet.address });
	}
	await promisify(fs.writeFile)(walletsFilename, JSON.stringify(data, null, 2));
}

const sendTransaction = async (
	k: number,
	config: any,
	nonce: number,
	gasLimit: BigNumber,
	gasPrice: BigNumber,
	chainId: number
) => {
	const organizationAddress = config.organizationAddress;
	const tokenAddress = config.tokenAddress;
	const beneficiaryAddress = config.beneficiary.address;

	const data = payloadMap.get(k)!;

	const sender = data.account;

	const wallet = (await ethers.getContractFactory("ProxyWallet", sender)).attach(data.wallet);

	const organization = (await ethers.getContractFactory("Organization", sender)).attach(organizationAddress);

	let calldata = organization.interface.encodeFunctionData("transfer", [
		beneficiaryAddress,
		[tokenAddress],
		[1],
	]);

	let unsigned = await wallet.populateTransaction.execute(organizationAddress, calldata);
	unsigned = {
		...unsigned,
		gasLimit,
		gasPrice,
		nonce,
		chainId,
	};
	let payload = await sender.signTransaction(unsigned);
	let txHash = await post("eth_sendRawTransaction", [payload]);
	console.log(`[sendTransaction] ${k} -> ${txHash}`);
	let nextNonce = nonce + 1;
	nonceMap.set(k, nextNonce);
	return txHash;
}

const updateNonces = async (length: number) => {
	for (let k = 0; k < length; k++) {
		const account = accountMap.get(k)!;
		const nonce = await account.getTransactionCount();
		console.log(`[updateNonces] ${account.address} -> ${nonce}`);
		nonceMap.set(k, nonce);
	}
}

const main = async () => {

	const chainId = (await ethers.provider.getNetwork()).chainId;
	const staticProvider = new ethers.providers.StaticJsonRpcProvider(ETHEREUM_JSONRPC_URL, { name: 'tps', chainId });

	const app = express();
	app.use(BodyParser.json());

	app.get("/deploy", async (req, res) => {
		const start = Date.now();
		try {
			let deployer = await getDeployer(staticProvider, CONFIG_FILE);
			await deploy(deployer, staticProvider, CONFIG_FILE);
			console.log(`[deploy] Execution time: ${Date.now() - start}`);
			res.send("OK");
		} catch (error: any) {
			console.error(`[ERROR] deploy: ${error.message}`);
			res.status(500).send(`Internal error: ${error.message}`);
		}
	});

	app.get("/setupAccounts", async (req, res) => {
		const start = Date.now();
		try {
			await setupAccounts(staticProvider, ACCOUNTS_FILE, ACCOUNTS);
			console.log(`AccountsMapSize: ${accountMap.size}`);
			console.log(`[setupAccounts] Execution time: ${Date.now() - start}`);
			res.send("OK");
		} catch (error: any) {
			console.error(`[ERROR] setupAccounts: ${error.message}`);
			res.status(500).send(`Internal error: ${error.message}`);
		}
	});


	app.get("/setup", async (req, res) => {
		const start = Date.now();
		try {
			let config;
			try {
				config = await readJSON(CONFIG_FILE);
			} catch (_) { }

			let deployer = await getDeployer(staticProvider, CONFIG_FILE);
			if (!config) config = await deploy(deployer, staticProvider, CONFIG_FILE);
			if (accountMap.size === 0) await setupAccounts(staticProvider, ACCOUNTS_FILE, ACCOUNTS);
			if (payloadMap.size === 0) await setupWallets(deployer, config, ACCOUNTS, "/tmp/WFP/wallets.json");
			if (nonceMap.size === 0) await updateNonces(ACCOUNTS);

			console.log(`[setup] Execution time: ${Date.now() - start}`);
			res.send("OK");
		} catch (error: any) {
			console.error(`[ERROR] setup: ${error.message}`);
			res.status(500).send(`Internal error: ${error.message}`);
		}
	});

	app.get("/updateNonces", async (req, res) => {
		const start = Date.now();
		try {
			await updateNonces(ACCOUNTS);
			console.log(`[updateNonces] Execution time: ${Date.now() - start}`);
			res.send("OK");
		} catch (error: any) {
			console.error(`[ERROR] updateNonces: ${error.message}`);
			res.status(500).send(`Internal error: ${error.message}`);
		}
	});

	let counter = 0;
	app.get("/sendTransaction", async (req, res) => {
		const start = Date.now();
		try {
			const config = await readJSON(CONFIG_FILE);

			let k = counter;
			counter++;
			if (counter >= ACCOUNTS) counter = 0;

			const gasLimit = ethers.BigNumber.from("200000");
			const gasPrice = ethers.BigNumber.from("0");
			const nonce = nonceMap.get(k)!;
			if (nonce === undefined) throw Error(`Nonce for ${k} not found! [len=${nonceMap.size}]`)

			const txHash = await sendTransaction(k, config, nonce, gasLimit, gasPrice, chainId);
			console.log(`[sendTransaction] Execution time: ${Date.now() - start}`);
			res.send(`OK: ${k} -> ${txHash} [${nonce}]`);
		} catch (error: any) {
			console.error(`[ERROR] setupAccounts: ${error.message}`);
			res.status(500).send(`Internal error: ${error.message}`);
		}
	});

	app.listen(PORT, () => {
		console.log(`> Listening at http://localhost:${PORT}`);
	});
}

main().catch((error) => {
	console.error(`[ERROR] ${error.message}`);
	process.exit(1);
});
