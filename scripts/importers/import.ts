import { getOrgData } from "./parser";
import { deploy } from "../deploy";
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

const deployer = process.env.DEPLOYER_KEY ? process.env.DEPLOYER_KEY : "";
const network = process.env.NETWORK ? process.env.NETWORK : "";

const organizations = ["WFP-JOR", "WFP-BGD-COX", "WFP-BGD-DHK"];

const main = async () => {
	console.time("import");
	const provider = new ethers.providers.WebSocketProvider(network);
	const admin = new ethers.Wallet(deployer, provider);

	const currentNonce = await provider.getTransactionCount(admin.address, "pending");
	const nonceManager = new NonceManager();
	nonceManager.initAccount(admin.address, currentNonce);

	const systemRegistrar: SystemRegistrar = await deploy(admin, provider, ethers, nonceManager);
	const accessAddress = await systemRegistrar.accessControl();
	const tokenFactoryAddress = await systemRegistrar.tokenFactory();
	const walletFactoryAddress = await systemRegistrar.walletFactory();
	const organizationFactoryAddress = await systemRegistrar.organizationFactory();
	const accessInstance = new ethers.Contract(accessAddress, abi, provider);
	const access = accessInstance.connect(admin);
	const nonce = nonceManager.getNext(admin.address);
	const tx = await access.grantRole(await systemRegistrar.USER_ADMIN(), admin.address, {
		nonce,
		gasLimit: ethers.BigNumber.from("20000000"),
	});
	nonceManager.addTx(tx.hash, admin.address, nonce);
	nonceManager.setMined(tx.hash);
	await tx.wait();
	const organizationData = await getOrgData();
	const orgs: OrgAddresses[] = await addOrganizations(
		admin,
		provider,
		organizations,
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
		organizationData.accounting,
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
		systemRegistrar: systemRegistrar.address,
		walletFactoryAddress,
		tokenFactoryAddress,
		organizationFactoryAddress,
		access: access.address,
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
