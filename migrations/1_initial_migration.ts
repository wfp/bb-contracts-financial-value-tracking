/// <reference types="../types/truffle-contracts/types" />

module.exports = (inArtifacts: Truffle.Artifacts) => {
    const Migrations = inArtifacts.require("Migrations");

    return function(deployer, network, accounts) {
        if (network == "wfpnet"){
            deployer.deploy(Migrations, { from: "0x00Ea169ce7e0992960D3BdE6F5D539C955316432" });
        } else {
            deployer.deploy(Migrations, { from: accounts[0] });
        }
    } as Truffle.Migration;
};
