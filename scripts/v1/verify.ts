import { ethers } from "ethers";
import { abi } from "../../artifacts/contracts/v1/v1.sol/BuildingBlocksV1.json";

import { getOrgData } from "./parseData";
const addresses = require("./v1Addresses.json")
require("dotenv").config();

const deployer = process.env.DEPLOYER_KEY ? process.env.DEPLOYER_KEY : "";
const network = process.env.HTTP ? process.env.HTTP : "";
const address = addresses.dispatcherAddress;

const verify = async () => {
	const provider = new ethers.providers.JsonRpcProvider(network);
	const admin = new ethers.Wallet(deployer, provider);

	const v1Instance = new ethers.Contract(address, abi, provider);
	const v1 = v1Instance.connect(admin);

	const type = "CASH";

	const { beneficiariesAddresses, vendorsAddresses } = await getOrgData();

	for (let i = 0; i < beneficiariesAddresses.length; i++) {
		const balances = await v1.getBalance(beneficiariesAddresses[i], type);
		const openTime = await v1.getOpenTime(beneficiariesAddresses[i]);
		const closeTime = await v1.getExpiry(beneficiariesAddresses[i]);
		console.log({
			balances: balances.toString(),
			openTime: openTime.toString(),
			closeTime: closeTime.toString(),
			i,
		});
	}

	for (let i = 0; i < vendorsAddresses.length; i++) {
		const balances = await v1.getVendorAccountBalances(vendorsAddresses[i], type);
		console.log({
			balances: balances.toString(),
			i,
		});
	}
};

verify().catch(console.log);
