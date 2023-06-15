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

const ROOT_DIR = process.env.ROOT_DIR || "/tmp/WFP";

const PORT = parseInt(process.env.PORT || "0") || 8181;

const CONFIG_FILE = `${ROOT_DIR}/config.json`;
const ACCOUNTS_FILE = `${ROOT_DIR}/accounts.json`;
const WALLETS_FILE = `${ROOT_DIR}/wallets.json`;

const zeroPad = (num: number, places: number) => String(num).padStart(places, '0')

interface Payload {
	account: Wallet,
	wallet: string,
}

// Map from key-id to the private key
const accountMap = new Map<number, Wallet>();
const payloadMap = new Map<number, Payload>();
const nonceMap = new Map<number, number>();
const receiptsMap = new Map<string, any>();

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
		{ headers: { 'Content-Type': 'application/json' } },
	);
	return r.data;
}

const wait = async (tx: TransactionResponse) => {
	if (!TESTING) return (await tx.wait()).logs;
	else {
		let result = (await post("eth_getTransactionReceipt", [tx.hash])).result;
		while (!result) {
			await new Promise(r => setTimeout(r, 5));
			result = (await post("eth_getTransactionReceipt", [tx.hash])).result;
		}
		return result;
	}
}

const deploy = async (deployer: Wallet, staticProvider: Provider, configFilename: string) => {

	const gasPrice = deployer.getGasPrice();

	console.log(`[deploy] SystemRegistrar`);
	const systemRegistrarFactory = await ethers.getContractFactory("SystemRegistrar", deployer);
	const systemRegistrar = await systemRegistrarFactory.deploy({ gasLimit: 30_000_000, gasPrice });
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

	let tx1 = await access.grantRole(await systemRegistrar.USER_ADMIN(), deployer.address, { gasLimit: 30_000_000, gasPrice });
	await wait(tx1);
	let tx2 = await access.grantRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), organizationFactoryAddress, { gasLimit: 30_000_000, gasPrice });
	await wait(tx2);

	// Creating an Organization
	console.log(`[deploy] Creating an Organization`);
	const orgFactory = (await ethers.getContractFactory("OrganizationFactory", deployer)).attach(organizationFactoryAddress);
	let orgName = "yem"
	let label = ethers.utils.id(orgName.toLowerCase());
	let tx3 = await orgFactory.newOrganization(label, { gasLimit: 30_000_000, gasPrice });

	// Getting new Org address in Events
	let tx3Receipt = await tx3.wait();
	let searchOrgCreatedEvent = tx3Receipt.events?.find((e: any) => e.event === "OrganizationCreated");
	let newOrgAddress = searchOrgCreatedEvent.args.organization;

	// Setting new Org role
	console.log(`[deploy] Setting Organization Roles up`);
	let organization = (await ethers.getContractFactory("Organization", deployer)).attach(newOrgAddress);
	let adminRole = await organization.ORG_ADMIN_ROLE();
	let tx4 = await organization.grantRole(adminRole, deployer.address, { gasLimit: 30_000_000, gasPrice });
	await wait(tx4);

	// Authorizing Org Transfers for Beneficiary and Vendor roles
	console.log(`[deploy] Organization authorizeTransfer`);
	const beneficiaryRole = ethers.utils.id("BENEFICIARY");
	const vendorRole = ethers.utils.id("VENDOR");
	let tx5 = await organization.authorizeTransfer(beneficiaryRole, beneficiaryRole, { gasLimit: 30_000_000, gasPrice });
	await wait(tx5);
	let tx6 = await organization.authorizeTransfer(beneficiaryRole, vendorRole, { gasLimit: 30_000_000, gasPrice });
	await wait(tx6);
	let tx7 = await organization.authorizeTransfer(vendorRole, vendorRole, { gasLimit: 30_000_000, gasPrice });
	await wait(tx7);
	let tx8 = await organization.authorizeTransfer(vendorRole, beneficiaryRole, { gasLimit: 30_000_000, gasPrice });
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
		{ gasLimit: 30_000_000, gasPrice }
	);
	await wait(token.deployTransaction);

	console.log(`[deploy] Organization Registering Token`);
	const tokenId = ethers.utils.hexlify(ethers.utils.randomBytes(32));
	let tps9 = await organization.registerToken(token.address, tokenId, { gasLimit: 30_000_000, gasPrice });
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

const waitForResponse = async (method: string, params: any[], delay: number, retries: number) => {
	let result;
	for (let counter = 0; counter < retries; counter++) {
		try {
			let r = await post(method, params);
			result = r.result;
			if (result) break;
		} catch { }
		counter++;
		if (counter >= retries) break;
		await new Promise(r => setTimeout(r, delay));
	}
	return result;
}

const getWalletAddressFromLogs = async (txHash: string) => {
	let tx = await waitForResponse("eth_getTransactionReceipt", [txHash], 250, 50);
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
		let txHash = (await post("eth_sendRawTransaction", [payload])).result;
		hashes[k] = txHash;
		if (k > 0 && k % 100 == 0) {
			console.log(`[batchCreateWallets] Waiting for ${txHash} receipt...`);
			await waitForResponse("eth_getTransactionReceipt", [txHash], 250, 10);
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

	let nonce = await deployer.getTransactionCount();

	let data: any = {};
	for (let k = 0; k < length; k++) {
		const account = accountMap.get(k)!;

		console.log(`[wallets] Setting Wallet ${k} up for ${account.address}`);

		const wallet = (await ethers.getContractFactory("ProxyWallet", deployer)).attach(wallets[k]);

		await wallet.authorize(organization.address, account.address, { gasLimit: 30_000_000, gasPrice, nonce });
		nonce++;
		await token.mint(wallet.address, amountToMint, { gasLimit: 30_000_000, gasPrice, nonce });
		nonce++;
		await organization.adjustUserRole(wallet.address, vendorRole, { gasLimit: 30_000_000, gasPrice, nonce });
		nonce++
		await organization.adjustUserRole(beneficiaryAddress, beneficiaryRole, { gasLimit: 30_000_000, gasPrice, nonce });
		nonce++;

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

const sendRawTransaction = async (
	k: number,
	config: any,
	nonce: number,
	gasLimit: BigNumber,
	gasPrice: BigNumber,
	chainId: number,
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
	let txHash = (await post("eth_sendRawTransaction", [payload])).result;
	console.log(`[sendTransaction] ${k} -> ${txHash}`);
	let nextNonce = nonce + 1;
	nonceMap.set(k, nextNonce);
	return txHash;
}

const receiptsFetcher = async (delay: number) => {
	let blockNumber = 0;
	while (1) {
		let block = await ethers.provider.getBlock("latest");
		if (block.number != blockNumber) {
			let blockNumberHex = `0x${block.number.toString(16)}`;
			let receipts = await waitForResponse("parity_getBlockReceipts", [blockNumberHex], 250, 1);
			if (receipts === undefined) throw Error(`Not able to fetch receipts using parity_getBlockReceipts for ${block.number}!`);
			console.log(`[ReceiptsFetcher] Got ${receipts.length} receipts from block ${block.number}`);
			for (let r of receipts) {
				receiptsMap.set(r.transactionHash, r);
			}
		}
		blockNumber = block.number;
		await new Promise(r => setTimeout(r, delay));
	}
}

const getReceiptLocally = async (txnHash: string, delay: number, retries: number) => {
	let receipt;
	for (let counter = 0; counter < retries; counter++) {
		try {
			receipt = receiptsMap.get(txnHash);
			if (receipt) break;
		} catch { }
		counter++;
		if (counter >= retries) break;
		await new Promise(r => setTimeout(r, delay));
	}
	return receipt;
}

const useCase = async (
	k: number,
	config: any,
	gasLimit: BigNumber,
	gasPrice: BigNumber,
	receiptFromChain: boolean,
	start: number,
) => {
	/*
	1 - Reading balance in active tokens for wallet (in this case - 1 token). This is part of assertion whether wallet has enough funds to do operation.
	2 - Reading all tokens from blockchain (in our case, only 1).
	3 - Reading balance for active tokens (in our case, reading balance for 1 token).
	4 - Gas estimation
	5 - Sending transaction
	6 - Fetching receipt (in our case, we have blockchain observer which is fetching receipt from latest block every 1s + fallback mechanism so if after 40 attempts it couldn’t find receipt, then blockchain call for receipt).
	7 - Reading balance for all active tokens.

	I was investigating it deeply, there are places for improvements
	Step 2 is not needed, we can probably read only active tokens from database
	+ step 3 is doing more less the same as 1 step, so we can have it cached somewhere
	*/
	const organizationAddress = config.organizationAddress;
	const tokenAddress = config.tokenAddress;
	const beneficiaryAddress = config.beneficiary.address;

	const amount = 1;

	const data = payloadMap.get(k)!;

	const sender = data.account;

	const wallet = (await ethers.getContractFactory("ProxyWallet", sender)).attach(data.wallet);

	// 1
	const token = (await ethers.getContractFactory("ExpiringToken", sender)).attach(tokenAddress);
	let balance = await token.balanceOf(wallet.address);
	if (balance === undefined) throw Error(`[ERROR][useCase][acc: ${zeroPad(k, 5)}] eth_call failed!`);
	balance = parseInt(balance);
	if (balance < amount) throw Error(`[useCase][acc: ${zeroPad(k, 5)}] Wallet ${wallet.address} does not have enough tokens to send! [balance=${balance}]`);

	const organization = (await ethers.getContractFactory("Organization", sender)).attach(organizationAddress);
	let calldata = organization.interface.encodeFunctionData("transfer", [
		beneficiaryAddress,
		[tokenAddress],
		[amount],
	]);

	// 4
	let estimateGas = await wallet.estimateGas.execute(organizationAddress, calldata, { gasLimit, gasPrice });
	if (estimateGas === undefined) throw Error(`[ERROR][useCase][acc: ${zeroPad(k, 5)}] estimateGas failed!`);

	// 5
	let txn = await wallet.execute(organizationAddress, calldata, { gasLimit, gasPrice });

	// 6
	let blockNumber;
	let receipt;
	if (receiptFromChain) receipt = await txn.wait();
	else receipt = await getReceiptLocally(txn.hash, 250, 100);
	const t = Date.now() - start;
	if (receipt === undefined) throw Error(`[useCase][acc: ${zeroPad(k, 5)}] Failed to get receipt for ${txn.hash} [t: ${t}ms]${t > 12000 ? "***" : ""}`);
	// else console.log(`[useCase][acc: ${zeroPad(k, 5)}] Got receipt for ${txn.hash} [t: ${t}ms | fromChain=${receiptFromChain}]${t > 12000 ? "***" : ""}`);
	blockNumber = parseInt(receipt.blockNumber, 16);

	// 7
	let newBalance = await token.balanceOf(wallet.address);
	if (newBalance === undefined) throw Error(`[ERROR][useCase][acc: ${zeroPad(k, 5)}] eth_call failed!`);
	newBalance = parseInt(newBalance);
	if (newBalance > balance) throw Error(`[useCase][acc: ${zeroPad(k, 5)}] Transaction failed! [${newBalance} < ${balance}]`);

	return [txn.hash, blockNumber];
}

const useCaseRaw = async (
	k: number,
	config: any,
	nonce: number,
	gasLimit: BigNumber,
	gasPrice: BigNumber,
	chainId: number,
	fetchReceipt: boolean,
	receiptFromChain: boolean,
	start: number,
) => {
	const organizationAddress = config.organizationAddress;
	const tokenAddress = config.tokenAddress;
	const beneficiaryAddress = config.beneficiary.address;

	const amount = 1;

	const data = payloadMap.get(k)!;

	const sender = data.account;

	const wallet = (await ethers.getContractFactory("ProxyWallet", sender)).attach(data.wallet);

	const token = (await ethers.getContractFactory("ExpiringToken", sender)).attach(tokenAddress);
	let balancePayload = await token.populateTransaction.balanceOf(wallet.address);
	let balance = await waitForResponse("eth_call", [balancePayload], 250, 10);
	if (balance === undefined) throw Error(`[ERROR][useCase][acc: ${zeroPad(k, 5)}] eth_call failed!`);
	balance = parseInt(balance, 16);
	if (balance < amount) throw Error(`[useCase][acc: ${zeroPad(k, 5)}] Wallet ${wallet.address} does not have enough tokens to send! [balance=${balance}]`);

	const organization = (await ethers.getContractFactory("Organization", sender)).attach(organizationAddress);
	let calldata = organization.interface.encodeFunctionData("transfer", [
		beneficiaryAddress,
		[tokenAddress],
		[amount],
	]);

	let unsigned = await wallet.populateTransaction.execute(organizationAddress, calldata);

	let estimateGas = await waitForResponse("eth_estimateGas", [unsigned], 250, 10);
	if (estimateGas === undefined) console.log(`[ERROR][useCase][acc: ${zeroPad(k, 5)}] estimateGas failed!`);

	unsigned = {
		...unsigned,
		gasLimit,
		gasPrice,
		nonce,
		chainId,
	};

	let payload = await sender.signTransaction(unsigned);
	let r = await post("eth_sendRawTransaction", [payload]);
	if (!r || r.error) r = { result: ethers.utils.keccak256(payload) };
	let txHash = r.result;
	// console.log(`[useCase][acc: ${zeroPad(k, 5)}] TxHash: ${txHash} [estimateGas: ${parseInt(estimateGas, 16)}]`);
	let nextNonce = nonce + 1;
	nonceMap.set(k, nextNonce);

	let blockNumber;
	if (fetchReceipt) {
		let receipt;
		if (receiptFromChain) receipt = await waitForResponse("eth_getTransactionReceipt", [txHash], 500, 20);
		else receipt = await getReceiptLocally(txHash, 250, 100);
		if (receipt === undefined) throw Error(`[useCase][acc: ${zeroPad(k, 5)}] Failed to get receipt for ${txHash} [t: ${Date.now() - start}ms]`);
		blockNumber = parseInt(receipt.blockNumber, 16);
		// else console.log(`[useCase][acc: ${zeroPad(k, 5)}] Got receipt for ${txHash} [t: ${Date.now() - start}ms | fromChain=${receiptFromChain}]`);
	}

	let newBalance = await waitForResponse("eth_call", [balancePayload], 250, 10);
	if (newBalance === undefined) throw Error(`[ERROR][useCase][acc: ${zeroPad(k, 5)}] eth_call failed!`);
	newBalance = parseInt(newBalance, 16);
	if (newBalance > balance) throw Error(`[useCase][acc: ${zeroPad(k, 5)}] Transaction failed! [${newBalance} < ${balance}]`);

	return [txHash, blockNumber];
}

const updateNonces = async (length: number) => {
	for (let k = 0; k < length; k++) {
		const account = accountMap.get(k)!;
		const nonce = await account.getTransactionCount();
		console.log(`[updateNonces] ${account.address} -> ${nonce}`);
		nonceMap.set(k, nonce);
	}
}

const resetMaps = () => {
	accountMap.clear();
	payloadMap.clear();
	nonceMap.clear();
}

const setupDirs = () => {
	try {
		fs.mkdirSync(ROOT_DIR);
	} catch (error: any) {
		if (error.code !== "EEXIST") {
			console.error(`[ERROR] Failed to create directories [${ROOT_DIR}]: ${error.message}`);
			process.exit(1);
		}
	}
}

const setup = async (staticProvider: Provider) => {
	setupDirs();
	try {
		let config;
		try {
			config = await readJSON(CONFIG_FILE);
		} catch (_) { }

		let deployer = await getDeployer(staticProvider, CONFIG_FILE);
		if (!config) {
			config = await deploy(deployer, staticProvider, CONFIG_FILE);
			resetMaps();
		}
		if (accountMap.size === 0) await setupAccounts(staticProvider, ACCOUNTS_FILE, ACCOUNTS);
		if (payloadMap.size === 0) await setupWallets(deployer, config, ACCOUNTS, WALLETS_FILE);
		if (nonceMap.size === 0) await updateNonces(ACCOUNTS);
	} catch (error: any) {
		console.error(`[ERROR] setup: ${error.message}`);
	}
}

const innerUseCase = async (k: number) => {
	const config = await readJSON(CONFIG_FILE);
	const gasLimit = ethers.BigNumber.from("200000");
	const gasPrice = ethers.BigNumber.from("0");
	const nonce = nonceMap.get(k)!;
	if (nonce === undefined) throw Error(`[useCase][acc: ${zeroPad(k, 5)}] Nonce not found! [len=${nonceMap.size}]`);
	const start = Date.now();
	return [start, config, gasLimit, gasPrice, nonce];
}

const main = async () => {

	const chainId = (await ethers.provider.getNetwork()).chainId;
	const staticProvider = new ethers.providers.StaticJsonRpcProvider(ETHEREUM_JSONRPC_URL, { name: 'tps', chainId });

	let counter = 1;
	let nextKey = 0;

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

	app.get("/useCase", async (req, res) => {
		let k = nextKey;
		nextKey++;
		if (nextKey >= ACCOUNTS) nextKey = 0;
		try {
			const [start, config, gasLimit, gasPrice, _] = await innerUseCase(k);
			const [txHash, blockNumber] = await useCase(k, config, gasLimit, gasPrice, true, start);
			const t = Date.now() - start;
			const msg = `[req: ${zeroPad(counter, 5)}][acc: ${zeroPad(k, 5)}] useCase: ${txHash} [b: ${zeroPad(blockNumber, 5)} | t: ${t}]${t > 12000 ? " ***" : ""}`;
			counter++;
			console.log(msg);
			res.send(msg);
		} catch (error: any) {
			console.error(`[ERROR][req: ${zeroPad(counter, 5)}][acc: ${zeroPad(k, 5)}] useCase: ${error.message}`);
			res.status(500).send(`Internal error: ${error.message}`);
		}
	});

	app.get("/useCaseLocalReceipts", async (req, res) => {
		let k = nextKey;
		nextKey++;
		if (nextKey >= ACCOUNTS) nextKey = 0;
		try {
			const [start, config, gasLimit, gasPrice, _] = await innerUseCase(k);
			const [txHash, blockNumber] = await useCase(k, config, gasLimit, gasPrice, false, start);
			const t = Date.now() - start;
			const msg = `[req: ${zeroPad(counter, 5)}][acc: ${zeroPad(k, 5)}] useCaseLocalReceipts: ${txHash} [b: ${zeroPad(blockNumber, 5)} | t: ${t}]${t > 12000 ? " ***" : ""}`;
			counter++;
			console.log(msg);
			res.send(msg);
		} catch (error: any) {
			console.error(`[ERROR][req: ${zeroPad(counter, 5)}][acc: ${zeroPad(k, 5)}] useCaseLocalReceipts: ${error.message}`);
			res.status(500).send(`Internal error: ${error.message}`);
		}
	});

	app.get("/useCaseRaw", async (req, res) => {
		let k = nextKey;
		nextKey++;
		if (nextKey >= ACCOUNTS) nextKey = 0;
		try {
			const [start, config, gasLimit, gasPrice, nonce] = await innerUseCase(k);
			const [txHash, blockNumber] = await useCaseRaw(k, config, nonce, gasLimit, gasPrice, chainId, true, true, start);
			const t = Date.now() - start;
			const msg = `[req: ${zeroPad(counter, 5)}][acc: ${zeroPad(k, 5)}] useCaseRaw: ${txHash} [b: ${zeroPad(blockNumber, 5)} | n: ${nonce} | t: ${t}]${t > 12000 ? " ***" : ""}`;
			counter++;
			console.log(msg);
			res.send(msg);
		} catch (error: any) {
			console.error(`[ERROR][req: ${zeroPad(counter, 5)}][acc: ${zeroPad(k, 5)}] useCaseRaw: ${error.message}`);
			res.status(500).send(`Internal error: ${error.message}`);
		}
	});

	app.get("/useCaseRawLocalReceipts", async (req, res) => {
		let k = nextKey;
		nextKey++;
		if (nextKey >= ACCOUNTS) nextKey = 0;
		try {
			const [start, config, gasLimit, gasPrice, nonce] = await innerUseCase(k);
			const [txHash, blockNumber] = await useCaseRaw(k, config, nonce, gasLimit, gasPrice, chainId, true, false, start);
			const t = Date.now() - start;
			const msg = `[req: ${zeroPad(counter, 5)}][acc: ${zeroPad(k, 5)}] useCaseRawLocalReceipts: ${txHash} [b: ${zeroPad(blockNumber, 5)} | n: ${nonce} | t: ${t}]${t > 12000 ? " ***" : ""}`;
			counter++;
			console.log(msg);
			res.send(msg);
		} catch (error: any) {
			console.error(`[ERROR][req: ${zeroPad(counter, 5)}][acc: ${zeroPad(k, 5)}] useCaseRawLocalReceipts: ${error.message}`);
			res.status(500).send(`Internal error: ${error.message}`);
		}
	});

	app.get("/useCaseRawNoReceipt", async (req, res) => {
		let k = nextKey;
		nextKey++;
		if (nextKey >= ACCOUNTS) nextKey = 0;
		try {
			const [start, config, gasLimit, gasPrice, nonce] = await innerUseCase(k);
			const [txHash, blockNumber] = await useCaseRaw(k, config, nonce, gasLimit, gasPrice, chainId, false, false, start);
			const t = Date.now() - start;
			const msg = `[req: ${zeroPad(counter, 5)}][acc: ${zeroPad(k, 5)}] useCaseRawNoReceipt: ${txHash} [b: ${zeroPad(blockNumber, 5)} | n: ${nonce} | t: ${t}]${t > 12000 ? " ***" : ""}`;
			counter++;
			console.log(msg);
			res.send(msg);
		} catch (error: any) {
			console.error(`[ERROR][req: ${zeroPad(counter, 5)}][acc: ${zeroPad(k, 5)}] useCaseRawNoReceipt: ${error.message}`);
			res.status(500).send(`Internal error: ${error.message}`);
		}
	});

	app.get("/sendRawTransaction", async (req, res) => {
		let k = nextKey;
		nextKey++;
		if (nextKey >= ACCOUNTS) nextKey = 0;
		try {
			const [start, config, gasLimit, gasPrice, nonce] = await innerUseCase(k);
			const txHash = await sendRawTransaction(k, config, nonce, gasLimit, gasPrice, chainId);
			const t = Date.now() - start;
			const msg = `[req: ${zeroPad(counter, 5)}][acc: ${zeroPad(k, 5)}] sendRawTransaction: ${txHash} [n: ${nonce} | t: ${t}]${t > 12000 ? " ***" : ""}`;
			counter++;
			console.log(msg);
			res.send(msg);
		} catch (error: any) {
			console.error(`[ERROR][req: ${zeroPad(counter, 5)}][acc: ${zeroPad(k, 5)}] sendRawTransaction: ${error.message}`);
			res.status(500).send(`Internal error: ${error.message}`);
		}
	});

	await setup(staticProvider);

	receiptsFetcher(1000);

	app.listen(PORT, () => {
		console.log(`> Listening at http://localhost:${PORT}`);
	});
}

main().catch((error) => {
	console.error(`[ERROR] ${error.message}`);
	process.exit(1);
});
