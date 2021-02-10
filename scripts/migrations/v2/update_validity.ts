import fs from "fs-extra";
import path from "path";

import Config from "../../config";
import { async_batch } from "../../utils";

if (!process.argv[2]) {
    console.error(`USAGE: ts-node <SCRIPT> <DATA_FILEPATH>`);
    process.exit(1);
}

const DATA_FILEPATH = path.resolve(process.argv[2]);

interface ClusterData {
    token: string;
    cluster: string;
    valid_from: string;
    valid_until: string;
}

interface ClusterInfo {
    id: string;
    valid_from: Date;
    valid_until: Date;
}

async function get_clusters(cluster_ids: string[]): Promise<ClusterInfo[]> {
    const bb_contract = Config.BuildingBlocksV2;
    const clusters = await bb_contract.methods.getTokenClusters(cluster_ids).call();
    const data: ClusterInfo[] = [];
    for (let idx = 0; idx < cluster_ids.length; idx += 1) {
        const cluster_id = cluster_ids[idx];
        const valid_from = new Date(parseInt(clusters.valid_from[idx]) * 1_000);
        const valid_until = new Date(parseInt(clusters.valid_until[idx]) * 1_000);

        data.push({
            id: cluster_id,
            valid_from,
            valid_until,
        });
    }
    return data;
}

async function print_clusters(cluster_ids: string[]) {
    const clusters = await get_clusters(cluster_ids);
    for (const cluster of clusters) {
        console.log(`\tID: ${cluster.id}`);
        console.log(`\tValid From: ${cluster.valid_from.toISOString()}`);
        console.log(`\tValid Until: ${cluster.valid_until.toISOString()}`);
        console.log("");
    }
}

interface ContractData {
    /// Mapping from a Token ID to a set of Cluster IDs
    tokens: Map<string,  ClusterInfo[]>;
    /// Mapping from Cluster ID to a list of transactions
    cluster_txs: Map<string, string[]>;
    beneficiaries: Set<string>;
}

async function fetch_info(): Promise<ContractData> {
    const bb_contract = Config.BuildingBlocksV2;
    console.log(`Fetching all "TopUp" events...`);
    const topup_events = await bb_contract.getPastEvents("TopUp", {
        fromBlock: 1,
        toBlock: "latest",
    });

    console.log(`Fetching ${topup_events.length} transactions...`);
    const beneficiaries = new Set<string>();
    const tokens = new Map<string, Set<string>>();
    const cluster_txs = new Map<string, string[]>();
    await async_batch(topup_events, async (event) => {
        const tx = await Config.web3.eth.getTransaction(event.transactionHash);
        const data = Config.web3.eth.abi.decodeParameters([
            "address[]",
            "uint128[]",
            "string",
            "uint128",
            "uint128",
            "bytes32",
            "bytes",
        ], "0x" + tx.input.slice(10));

        const token_id = data[2];
        const cluster_id = data[5];

        const token_clusters = tokens.get(token_id) || new Set<string>();
        token_clusters.add(cluster_id);
        tokens.set(token_id, token_clusters);

        for (const account of data[0]) {
            beneficiaries.add(account);
        }

        const cur_cluster_txs = cluster_txs.get(cluster_id) || [];
        cur_cluster_txs.push(tx.hash);
        cluster_txs.set(cluster_id, cur_cluster_txs);
    }, { progress: true });

    const tokens_data = new Map<string, ClusterInfo[]>();
    for (const [ token_id, cluster_ids ] of tokens.entries()) {
        const clusters_data = await get_clusters(Array.from(cluster_ids.values()));
        tokens_data.set(token_id, clusters_data);
    }

    return {
        beneficiaries,
        tokens: tokens_data,
        cluster_txs,
    };
}

// async function get_vendors() {
//     const bb_contract = Config.BuildingBlocksV2;
//     console.log(`Fetching all "AddedVendor" events...`);
//     const events = await bb_contract.getPastEvents("AddedVendor", {
//         fromBlock: 1,
//         toBlock: "latest",
//     });

//     const vendors = new Set<string>(events.map((e) => e.returnValues[0]));
//     return vendors;
// }

async function main () {
    const bb_contract = Config.BuildingBlocksV2;
    const sender = Config.provider.getAddress(0);

    const data: ClusterData[] = await fs.readJSON(DATA_FILEPATH);

    const cluster_ids = data.map((d) => d.cluster);

    console.log("> Current state:");
    await print_clusters(cluster_ids);

    for (const cluster_data of data) {
        console.log(`Modifying validation dates for ${cluster_data.cluster}`);
        const valid_from = Math.round((new Date(cluster_data.valid_from).getTime()) / 1_000);
        const valid_until = Math.round((new Date(cluster_data.valid_until).getTime()) / 1_000);

        const tx = await bb_contract.methods.updateTokenValidity(
            "0x" + "0".repeat(40),
            cluster_data.token,
            cluster_data.cluster,
            valid_from,
            valid_until,
        ).send({
            from: sender,
        });

        console.log(`Sent transaction`, tx);
    }

    const info = await fetch_info();
    console.log(`Found ${info.beneficiaries.size} beneficiaries`);
    console.log(info.tokens);
    console.log(info.cluster_txs.get("0xe981d9b632f4c09bc9c5254a4369d7e1b8ce2ba13bc6769b9cc032c07831ef29"));

    Config.provider.engine.stop();
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
