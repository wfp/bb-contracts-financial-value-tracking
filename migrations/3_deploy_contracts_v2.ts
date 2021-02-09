import { get_roles } from "../test/utils";

module.exports = (artifacts: Truffle.Artifacts) => {
    const BuildingBlocksV2 = artifacts.require("BuildingBlocksV2");
    const World = artifacts.require("World");

    return async function (deployer, network, accounts) {
        await deploy_v2(deployer, accounts[0]);

        if (network === 'development' || network === 'soliditycoverage' || network === 'paritypoa') {
            const roles = get_roles(accounts);
            const contract = await BuildingBlocksV2.deployed();

            for (const account of roles.authorised) {
                await contract.addAuthorised(account, { from: roles.owner });
            }

            for (const account of roles.vendors) {
                await contract.addVendor(account, { from: roles.authorised[0] });
            }
        }
    } as Truffle.Migration;

    async function deploy_v2(deployer: Truffle.Deployer, sender: string) {
        const contractDeployOptions = {
            gasPrice: 0,
            // gas: 20_000_000,
            from: sender,
        };

        console.log(`Deploying contracts from account ${sender} ...`);
        // Deploy the Building Blocks contract
        await deployer.deploy(BuildingBlocksV2, contractDeployOptions);
        // Deploy the registries (all in World)
        await deployer.deploy(World, contractDeployOptions);

        console.log("");
        console.log("> BuildingBlocksV2 deployed at", BuildingBlocksV2.address);
        console.log("> World deployed at", World.address);
    }
};
