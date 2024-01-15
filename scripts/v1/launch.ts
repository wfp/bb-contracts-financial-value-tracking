import { ethers } from "ethers";
import { abi as v1abi, bytecode as v1bytecode } from "../../artifacts/contracts/v1/v1.sol/BuildingBlocksV1.json";
import {
	abi as dispatchabi,
	bytecode as dispatcherbytecode,
} from "../../artifacts/contracts/v1/dispatcher.sol/Dispatcher.json";

export const launch = async (admin: any) => {
	const v1Factory = new ethers.ContractFactory(v1abi, v1bytecode);
	const dispatcherFactory = new ethers.ContractFactory(dispatchabi, dispatcherbytecode);

	const v1 = await v1Factory.connect(admin).deploy({ gasLimit: ethers.BigNumber.from("20000000") });
	await v1.deployed();

	const dispatcher = await dispatcherFactory
		.connect(admin)
		.deploy(v1.address, { gasLimit: ethers.BigNumber.from("20000000") });
	await dispatcher.deployed();

	console.log({ dispatcher: dispatcher.address, v1: v1.address });
	return { dispatcherAddress: dispatcher.address, contractAddress: v1.address };
};
