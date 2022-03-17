import { ethers } from "ethers";
import { abi } from "../../artifacts/contracts/v1/v1.sol/BuildingBlocksV1.json";

import { launch } from "./launch";
import { getOrgData } from "./parseData";
import { NonceManager } from "../benchmarks/nonce-manager";
import { addBeneficiaries } from "./beneficiaries";
import { addVendors } from "./vendors";
import { writeFileSync } from "fs";
import path from "path";
require("dotenv").config();

const deployer = process.env.DEPLOYER_KEY ? process.env.DEPLOYER_KEY : "";
const network = process.env.HTTP ? process.env.HTTP : "";
const oldAddress = "0xfcd88ae9A57Aa3330FC9B0fc22D48e15401B398B";

const migrate = async () => {
	const provider = new ethers.providers.JsonRpcProvider(network);
	const admin = new ethers.Wallet(deployer, provider);
	// const { dispatcherAddress, contractAddress } = await launch(admin);
	// console.log({ dispatcherAddress, contractAddress });

	const { beneficiariesAddresses, vendorsAddresses } = await getOrgData();

	// const currentNonce = await provider.getTransactionCount(admin.address, "pending");
	// const nonceManager = new NonceManager();
	// nonceManager.initAccount(admin.address, currentNonce);

	const oldV1Instance = new ethers.Contract(oldAddress, abi, provider);
	const oldV1 = oldV1Instance.connect(admin);

	// const v1Instance = new ethers.Contract(dispatcherAddress, abi, provider);
	// const v1 = v1Instance.connect(admin);

	const type = "CASH";

	// const tx = await v1.addAuthorised(admin.address, {
	// 	nonce: nonceManager.getNext(admin.address),
	// 	gasLimit: ethers.BigNumber.from("20000000"),
	// });
	// nonceManager.addTx(tx.hash, admin.address, nonceManager.getCurrent(admin.address));
	// nonceManager.setMined(tx.hash);

	const beneficiariesBalances = await addBeneficiaries(beneficiariesAddresses, type, oldV1);
	const vendorBalances = await addVendors(vendorsAddresses, type, oldV1);

	const data = { beneficiariesBalances, vendorBalances };
	// const data = { dispatcherAddress, contractAddress };
	// console.log({ data });
	writeFileSync(path.resolve(__dirname, "v1Data.json"), JSON.stringify(data));
};

migrate().catch(console.log);
