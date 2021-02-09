import { get_roles } from "../test/utils";

module.exports = (artifacts: Truffle.Artifacts) => {
    const BuildingBlocksV1 = artifacts.require("BuildingBlocksV1");

    return async function (deployer, network, accounts) {
        if (network === 'development' || network === 'soliditycoverage' || network === 'paritypoa') {
            const roles = get_roles(accounts);
            await deploy_v1(deployer, roles.owner);
            return;
        }

        await deploy_v1(deployer, accounts[0]);
    } as Truffle.Migration;

    async function deploy_v1(deployer: Truffle.Deployer, sender: string) {
        const contractDeployOptions = {
            gasPrice: 0,
            // gas: 10_000_000,
            from: sender,
        };

        console.log(`Deploying contracts from account ${sender} ...`);
        // Deploy the Building Blocks contract
        await deployer.deploy(BuildingBlocksV1, contractDeployOptions);

        if (process.env.AUTHORISED_ADDRESS) {
            const authorisedAddress = `0x${process.env.AUTHORISED_ADDRESS}`;
            console.log(`Adding authorised address "${authorisedAddress}"...`);

            const bb_contract = await BuildingBlocksV1.deployed();
            await bb_contract.addAuthorised(authorisedAddress, contractDeployOptions);

            const authorised = await bb_contract.getAuthorised(authorisedAddress);
            console.log(`Is account ${authorisedAddress} authorised?`, authorised);
        }

        console.log("");
        console.log("> BuildingBlocksV1 deployed at", BuildingBlocksV1.address);
    }
};
