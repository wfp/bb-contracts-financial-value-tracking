import fs from "fs-extra";
import Web3 from "web3";

import { get_params, create_migration_dir, get_authorities_filepath, get_beneficiary_filepath, get_vendor_filepath, get_clusters_filepath } from "../utils";
import { LedgerParameters, LedgerAccount, LedgerCluster } from "../types";
import { async_batch } from "../../utils";
import Config from "../../config";

function get_cluster_id(token_id: string, valid_from: number, valid_until: number) {
    return Web3.utils.sha3(`token::${token_id}::cluster::${valid_from}::${valid_until}`) as string;
}

export async function export_data (params: LedgerParameters, base_dir: string) {
    const contract = Config.BuildingBlocksV1;

    {
        const authorities = [];
        console.warn(`[1/3] Exporting ${params.authorities.length} authorities...`);
        for (const authority of params.authorities) {
            const is_authorised = await contract.methods.getAuthorised(authority).call();
            if (is_authorised) {
                authorities.push(authority);
            }
        }
        await fs.writeJSON(get_authorities_filepath(base_dir), authorities);
    }

    const clusters: Map<string, LedgerCluster> = new Map();

    {
        console.warn(`[2/3] Exporting ${params.vendors.length} vendors...`);
        const valid_from = 0;
        const valid_until = 0;
        await async_batch(params.vendors, async (account) => {
            const is_vendor = await contract.methods.getVendor(account.address).call();
            if (is_vendor) {
                const vendor: LedgerAccount = {
                    account,
                    balances: {},
                };
                for (const token_id of params.token_ids) {
                    const balance = parseInt(await contract.methods.getVendorAccountBalances(account.address, token_id).call());
                    const cluster_id = get_cluster_id(token_id, valid_from, valid_until);
                    const cluster: LedgerCluster = {
                        id: cluster_id,
                        valid_from,
                        valid_until,
                        metadata: "0x0",
                    };
                    clusters.set(cluster_id, cluster);

                    if (balance > 0) {
                        vendor.balances[token_id] = [ {
                            amount: balance,
                            valid_from,
                            valid_until,
                            metadata: "0x0",
                            cluster_id: cluster_id,
                        } ];
                    }
                }
                await fs.writeJSON(get_vendor_filepath(base_dir, account), vendor);
            } else {
                console.warn(`> ${account.address} is not a vendor.`);
            }
        }, { progress: true });
    }

    {
        console.warn(`[3/3] Exporting ${params.beneficiaries.length} beneficiaries...`);
        await async_batch(params.beneficiaries, async (account) => {
            const beneficiary: LedgerAccount = {
                account,
                balances: {},
            };

            const valid_from = parseInt(await contract.methods.getOpenTime(account.address).call());
            const valid_until = parseInt(await contract.methods.getExpiry(account.address).call());

            for (const token_id of params.token_ids) {
                const cluster_id = get_cluster_id(token_id, valid_from, valid_until);
                const balance = parseInt(await contract.methods.getBalance(account.address, token_id).call());
                const cluster: LedgerCluster = {
                    id: cluster_id,
                    valid_from,
                    valid_until,
                    metadata: "0x0",
                };
                clusters.set(cluster_id, cluster);

                beneficiary.balances[token_id] = [ {
                    amount: balance,
                    valid_from,
                    valid_until,
                    metadata: "0x0",
                    cluster_id: cluster_id,
                } ];
            }

            await fs.writeJSON(get_beneficiary_filepath(base_dir, account), beneficiary);
        }, { progress: true });
    }

    await fs.writeJSON(get_clusters_filepath(base_dir), [ ...clusters.values() ]);
}

async function main () {
    const base_dir = await create_migration_dir("exported");
    const params = await get_params();
    await export_data(params, base_dir);

    // console.log("Latest block", await web3.eth.getBlockNumber());
    // const contract_instance = (contract.contract as BuildingBlocksV1);
    // const events = await contract_instance.getPastEvents("TopUpBatch", {
    //     fromBlock: 1,
    //     toBlock: "latest",
    // });
    // console.log("From", events[0].blockNumber, "until", events.slice(-1)[0].blockNumber);
    // const tx_hashes = events.map((e) => e.transactionHash);
    // const beneficiaries: Set<string> = new Set();
    // let i = 0;
    // console.log(`Fetching ${tx_hashes.length} transactions...`);
    // await async_batch(tx_hashes, async (tx_hash) => {
    //     const tx = await web3.eth.getTransaction(tx_hash);
    //     const data = web3.eth.abi.decodeParameters([
    //         "address[]", "uint256[]", "string", "uint256", "uint256",
    //     ], "0x" + tx.input.slice(10));
    //     const benef_addresses = data[0] as string[];
    //     for (const benef_address of benef_addresses) {
    //         beneficiaries.add(benef_address);
    //     }
    // }, { progress: true });
    // console.log(`Found ${beneficiaries.size} beneficiaries`);

    console.log(`\nExported data to ${base_dir}`);

    Config.provider.engine.stop();
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
