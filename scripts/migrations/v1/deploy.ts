import Config from "../../config";

async function main () {
    const sender = Config.provider.getAddress(0);

    console.log("Deploying contracts...");
    {
        const contract = new Config.web3.eth.Contract(Config.BuildingBlocksV1Contract.abi);
        const contract_instance = await contract.deploy({
            data: Config.BuildingBlocksV1Contract.bytecode,
        }).send({ from: sender });
        console.log(`> Deployed BuildingBlocksV1 at ${contract_instance.options.address}`);
    }

    Config.provider.engine.stop();
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
