import { ethers } from "ethers";
import { abi } from "../../artifacts/contracts/v1/v1.sol/BuildingBlocksV1.json";

const addresses = require("./v1Addresses.json");
require("dotenv").config();

const deployer = process.env.DEPLOYER_KEY ? process.env.DEPLOYER_KEY : "";
const network = process.env.HTTP ? process.env.HTTP : "";
const address = addresses.dispatcherAddress;
const newOwner = "0x002eDCd722837d36Bd52EeD70480Ed0026ab3232";

const verifyAdmin = async () => {
	const provider = new ethers.providers.JsonRpcProvider(network);
	const admin = new ethers.Wallet(deployer, provider);

	const v1Instance = new ethers.Contract(address, abi, provider);
	const v1 = v1Instance.connect(admin);

	const owner = await v1.getOwner();
	const isMeAuthorized = await v1.getAuthorised(admin.address);
	const isTheyAuthorized = await v1.getAuthorised(owner);
	console.log({ owner, isMeAuthorized, isTheyAuthorized });

	if (owner != newOwner) {
		throw new Error("owner issue");
	}
	if (isMeAuthorized || !isTheyAuthorized) {
		throw new Error("auth issue");
	}
	console.log("done");
};
verifyAdmin();
