import { BuildingBlocksV2 } from "../types/web3-v1-contracts/BuildingBlocksV2";
import config from "./migrations/config";
import { async_batch } from "./utils";

async function authorizeAccounts(contract: BuildingBlocksV2, accounts: Set<string>) {
    for (const account of accounts.values()) {
        const isAuth = await config.BuildingBlocksV2.methods.isAuthorised(account).call();
        console.log(`Account ${account}: ${isAuth ? "authorized" : "not authorized"}`);

        if (!isAuth) {
            const tx = await config.BuildingBlocksV2.methods.addAuthorised(account).send({
                from: config.provider.getAddress(0),
            });
            console.log("Tx", tx);
            // return;
        }
    }
}

async function main() {
    // const result = await config.World.methods.tokenLen().call();
    // console.log("Res", result);

    const blockNumber = await config.web3.eth.getBlockNumber();
    console.log(`> Block number: ${blockNumber.toLocaleString()}`);

    // for (let day = 0; day < 365; day += 1) {
    //     const fromBlock = blockNumber - (4 * 60 * 24) * (day + 1);
    //     const toBlock = blockNumber - (4 * 60 * 24) * day;
    //     const events = await config.BuildingBlocksV2.getPastEvents("Transfer", { fromBlock, toBlock });
    //     const tokenIds = new Set(events.map((e) => e.returnValues["_type"]));
    //     console.log("Token IDs", tokenIds);
    // }

    // const txHashes = new Set<string>();
    // for (let week = 0; week < 18; week += 1) {
    //     const fromBlock = blockNumber - (4 * 60 * 24 * 7) * (week + 1);
    //     const toBlock = blockNumber - (4 * 60 * 24 * 7) * week;
    //     const events = await config.BuildingBlocksV2.getPastEvents("TopUp", { fromBlock, toBlock });

    //     for (const txHash of events.map((e) => e.transactionHash)) {
    //         txHashes.add(txHash);
    //     }

    //     console.log(` Week ${week + 1}/52`);
    // }

    // console.log(`> Found ${txHashes.size} txs`);
    // const tokenIds = new Set<string>();

    // await async_batch([...txHashes.values()], async (txHash) => {
    //     const tx = await config.web3.eth.getTransaction(txHash);
    //     const txData = tx.input;
    //     const txParams = config.BuildingBlocksV2Contract.abi.find((a) => a.name === "topUp")?.inputs as any[];
    //     const params = config.web3.eth.abi.decodeParameters(txParams, txData.slice(10)) as { accounts: string[]; token_id: string };
    //     // console.log(txHash, params.token_id, params.accounts.length);
    //     tokenIds.add(params.token_id);
    // }, { progress: true });

    // console.log("Token", tokenIds);

    await authorizeAccounts(config.BuildingBlocksV2, new Set([
        "0xbBC2758D8348ba0664FF9d84FD8a7bFfD18046b0",
        "0x787B869224E1f6Af5E5f98E9AfD1485190c5275d",
        "0xae2A0e3ac10Ed1e48b4796eE2952398ef0d517E1",
        "0xE02C7b44702530D4aFf8c9d9F2baaDb46175083C",
    ]));

    const lebContract = new config.web3.eth.Contract(config.BuildingBlocksV2Contract.abi, "0x5433A6d5B8E81EBBa939233e1A5c81be9bb0783F") as unknown as BuildingBlocksV2;
    console.log(await lebContract.methods.getOwner().call());

    await authorizeAccounts(lebContract, new Set([
        "0x87F0EE197BB0Ab9CA0eFA30dB1F30fA508B3cc5d",
        "0x945A4407595d0677aBE5f9a20d5Dad609e07B513",
    ]));
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
