import hre from "hardhat";

async function main() {
	const SystemAccessControl = await hre.ethers.getContractFactory("SystemAccessControl");
	const SystemRegistrar = await hre.ethers.getContractFactory("SystemRegistrar");

	const sac = await SystemAccessControl.deploy();
	await sac.deployed();

	console.log("SystemAccessControl deployed at:", sac.address);

	const reg = await SystemRegistrar.deploy(sac.address);
	await reg.deployed();

	console.log("SystemRegistrar deployed at:", reg.address);
	console.log("");

	const account = "0xC4f45A9F0531E0f09fa0571046Bc6012Ec78bDc7";
	const role = hre.ethers.utils.id("ACCOUNT_ROLE");
	await reg.registerAccount(account, role);

	hre.ethers.provider.network.ensAddress = reg.address;
	console.log(
		`ENS: addr("access-control.contracts") is ${await hre.ethers.provider.resolveName("access-control.contracts")}`,
	);

	console.log(`ENS: addr("${account}.accounts") is ${await hre.ethers.provider.resolveName(`${account}.accounts`)}`);
	console.log(`ENS: role("${account}.accounts") is ${await reg.accountRole(account)}`);
}

main().catch((error) => {
	console.error(`[ERROR] ${error.message}`);
	process.exit(1);
});
