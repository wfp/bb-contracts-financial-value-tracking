import Config from "../../config";

async function main () {
    const sender = Config.provider.getAddress(0);

    console.log("Deploying contracts...");
    {
        const contract = new Config.web3.eth.Contract(Config.BuildingBlocksV2Contract.abi);
        const contract_instance = await contract.deploy({
            data: Config.BuildingBlocksV2Contract.bytecode,
        }).send({ from: sender });
        console.log(`> Deployed BuildingBlocksV2 at ${contract_instance.options.address}`);
    }
    {
        const contract = new Config.web3.eth.Contract(Config.WorldContract.abi);
        const contract_instance = await contract.deploy({
            data: Config.WorldContract.bytecode,
        }).send({ from: sender });
        console.log(`> Deployed World at ${contract_instance.options.address}`);
    }

    Config.provider.engine.stop();
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
