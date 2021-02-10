import Config from "../../config";
import { FileDb } from "../../../bb-client/db";
import { BuildingBlocksClientConfig, BuildingBlocksClient } from "../../../bb-client";

// const AGENCY_ID = "WFP";
// const AGENCY_NAME = "World Food Programme";
// const EMPTY_ADDRESS = /^(0x)?0*$/;

async function main () {
    const bb_contract = Config.BuildingBlocksV2;
    const world_contract = Config.World;

    const bb_db = new FileDb("/tmp/bb-tmp-data");
    const bb_config: BuildingBlocksClientConfig = {
        building_blocks_address: bb_contract.options.address,
        world_contract_address: world_contract.options.address,
        web3: Config.web3,
    };
    const bb_client = new BuildingBlocksClient(bb_config, bb_db);

    // const sender = Config.provider.getAddress(0);

    // const agency = await world_contract.methods.agencyGet(AGENCY_ID).call();
    // if (EMPTY_ADDRESS.test(agency[0])) {
    //     console.log("Agency not registered");
    //     await world_contract.methods.registerAgency(AGENCY_ID, bb_contract.options.address, AGENCY_NAME).send({
    //         from: sender,
    //     });
    //     console.log("Agency registered!");
    // } else {
    //     console.log("Agency already registered!");
    // }

    // const is_vendor = await bb_contract.methods.isAuthorised("0x00def8f0d95bca80e223e352093902dd61878707").call();
    // console.log({ is_vendor });

    const account = "0x00def8f0d95bca80e223e352093902dd61878707";
    const token_id = "WFP-JOR-JOD-FOD";

    const clusters = await bb_client.get_account_clusters(account, token_id);
    const tokens = (await bb_client.get_account_tokens(account, token_id)).value;
    console.log(tokens.length, clusters.value.size);

    const balance = (await bb_contract.methods.getBalance(account, token_id).call());
    console.log({ balance });

    // const events = await bb_contract.getPastEvents("Transfer", {
    //     fromBlock: 0,
    //     toBlock: "latest",
    // });
    // console.log(events);

    // const tx_id = "0x" + "cafe".repeat(64/4);
    // const amount = 33_484_794;
    // const amount = 27_236_745;

    // let cur_bal = 0;
    // const sf_clusters = Array.from(clusters.value.values())
    //     // .sort((a, b) => a.version - b.version)
    //     .filter((c) => {
    //         if (cur_bal >= amount) {
    //             return false;
    //         }
    //         cur_bal += c.balance;
    //         return true;
    //     });

    // const cluster_ids = sf_clusters.map((c) => c.id);
    // console.log({
    //     clusters: sf_clusters.map((c) => Object.assign({}, c, {
    //         tokens: tokens.filter((t) => t.cluster_id === c.id).length,
    //     })),
    //     cur_bal,
    //     amount,
    // });

    const zero_count = tokens.filter((t) => t.balance === 0);
    console.log("Has", zero_count.length, "0-value tokens");

    // let total_amount = 0;
    // for (let i = 0; i < tokens.length; i += 1_000) {
    //     const all_cluster_ids = Array.from(clusters.value.keys());
    //     const amount = tokens.slice(i, i + 1_000).reduce((sum, t) => sum + t.balance, 0);
    //     total_amount += amount;
    //     console.log(total_amount, amount, tokens.slice(i, i + 1_000).length);

    //     const data = bb_contract.methods.reclaim(amount, token_id, tx_id, all_cluster_ids, 0).encodeABI();

    //     // const cluster_id = "0x381d6ed840afc68e329c2b48a3e72836bcea08d81a7f6ae13ba43eac8dece4a9";
    //     // const c_tokens = tokens
    //     //     .filter((t) => t.cluster_id === cluster_id)
    //     //     .slice(0, 1_000);
    //     // const token_indexes = c_tokens.map((t) => t.cluster_index);
    //     // const tokens_tx_id = c_tokens.map((t) => t.tx_id);
    //     // const data = bb_contract.methods.mergeTokens(
    //     //     account,
    //     //     0,
    //     //     token_id,
    //     //     cluster_id,
    //     //     tx_id,
    //     //     token_indexes,
    //     //     tokens_tx_id,
    //     // ).encodeABI();

    //     const params = {
    //         from: account,
    //         // from: Config.provider.getAddress(0),
    //         to: bb_contract.options.address,
    //         data,
    //         // gas: "0x" + (40_000_000).toString(16),
    //     };
    //     const req = await fetch("http://localhost:8545", {
    //         method: "POST",
    //         headers: {
    //             "Content-Type": "application/json",
    //         },
    //         body: JSON.stringify({
    //             method: "eth_estimateGas",
    //             params: [ params ],
    //             id: "1",
    //             jsonrpc: "2.0",
    //         }),
    //     });
    //     const result = await req.json();
    //     console.log(result);
    // }

    Config.provider.engine.stop();
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
