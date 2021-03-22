import { waffle, artifacts } from "hardhat";
import { ethers } from "ethers";
import "@nomiclabs/hardhat-waffle";

import { getSigner } from "./helpers";

async function main() {
	const provider = new ethers.providers.JsonRpcProvider("http://127.0.0.1:8545");
	const signer = getSigner(ethers, provider);

	const SystemAccessControl = await artifacts.readArtifact("SystemAccessControl");
	const access = await waffle.deployContract(signer, SystemAccessControl);
	const tx = await access.deployed();
	console.log({ accessAddress: tx.address });

	const ENS = await artifacts.readArtifact("SystemRegistrar");
	const ens = await waffle.deployContract(signer, ENS, [access.address]);
	const tx2 = await ens.deployed();
	console.log({ ensAddress: tx2.address });
}

// We recommend this pattern to be able to use async/await everywhere
// and properly handle errors.
main()
	.then(() => process.exit(0))
	.catch((error) => {
		console.error(error);
		process.exit(1);
	});
