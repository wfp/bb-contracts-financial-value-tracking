import { getOrgData } from "./parser";
import { deploy } from "./deploy";
import { addOrganizations } from "./organization";
import { createProxies } from "./proxyCreator";
import { migrateUsers } from "./users";
import { abi } from "../../artifacts/contracts/SystemAccessControl.sol/SystemAccessControl.json";
import { SystemAccessControl, SystemRegistrar } from "../../typechain";
import { OrgAddresses, TokenAddresses, AccountInfo } from "../data-types";
import { writeFileSync } from "fs";
import path from "path";
import { ethers } from "ethers";
import { addTokens } from "./tokens";
import { NonceManager } from "../benchmarks/nonce-manager";
import Web3 from "web3";

const deployer = process.env.DEPLOYER_KEY ? process.env.DEPLOYER_KEY : "";
const network = process.env.NETWORK ? process.env.NETWORK : "";

const main = async () => {
	console.time("import");
	const provider = new Web3(network);
	const admin = provider.eth.accounts.privateKeyToAccount(deployer);
	provider.eth.accounts.wallet.add(admin);
	// const admin = new ethers.Wallet(deployer, provider);

	const currentNonce = await provider.eth.getTransactionCount(admin.address, "pending");
	const nonceManager = new NonceManager();
	nonceManager.initAccount(admin.address, currentNonce);

	const systemRegistrar: SystemRegistrar = await deploy(admin, provider, ethers, nonceManager);
	const accessAddress = await systemRegistrar.methods.accessControl().call();
	// @ts-ignore
	const access = new provider.eth.Contract(abi, accessAddress);
	// const access = accessInstance.connect(admin);
	const nonce = nonceManager.getNext(admin.address);

	const tx = await access.methods.grantRole(await systemRegistrar.methods.USER_ADMIN().call(), admin.address).send({
		from: admin.address,
		nonce,
		gas: ethers.BigNumber.from("20000000"),
	});
	nonceManager.addTx(tx.transactionHash, admin.address, nonce);
	nonceManager.setMined(tx.transactionHash);

	const organizationData = await getOrgData();
	const orgs: OrgAddresses[] = await addOrganizations(
		admin,
		provider,
		organizationData.organization,
		systemRegistrar,
		access,
		nonceManager,
	);

	const proxies = await createProxies(
		admin,
		provider,
		organizationData.accounts,
		systemRegistrar,
		orgs,
		nonceManager,
	);

	const tokens: TokenAddresses = await addTokens(
		admin,
		provider,
		organizationData.tokens,
		systemRegistrar,
		access,
		nonceManager,
	);
	const roles: any = await migrateUsers(
		admin,
		provider,
		organizationData.accounts,
		systemRegistrar,
		access,
		orgs,
		nonceManager,
		proxies,
	);
	const data = {
		systemRegistrar: systemRegistrar.options.address,
		access: accessAddress,
		orgs,
		tokens,
		walletAddresses: roles.walletAddresses,
		tokenInfo: roles.tokenInfo,
	};

	writeFileSync(path.resolve(__dirname, "../importers/addresses.json"), JSON.stringify(data));
	console.timeEnd("import");
};
main()
	.then(() => process.exit(0))
	.catch((error) => {
		console.error(error);
		process.exit(1);
	});
