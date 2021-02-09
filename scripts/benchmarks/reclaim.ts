import { get_web3 } from "./api";
import { add_vendor, spend_balance, get_time, top_up, reclaim_estimate_gas } from "./contract";
import { run_task } from "./runner";
import { A_WEEK } from "../utils";

const TOKEN_AMOUNT = 50;

export default async function run_reclaim() {
    await run_task(
        "reclaim",
        [
            { short: "C", desc: "# of cluster IDs", values: [5, 10] },
            { short: "T", desc: "# of tokens", values: [10, 50] },
        ],
        run_n,
    );
}

async function run_n(
    len_clusters: number,
    len_tokens: number,
) {
    // const len_clusters = 1;
    // const len_tokens = 5;
    const web3 = get_web3();
    // Create the beneficiaries and vendors
    const beneficiary = web3.eth.accounts.create();
    const vendor = web3.eth.accounts.create();

    const now = await get_time();
    const valid_from = now - A_WEEK;
    const valid_until = now + A_WEEK;

    const cluster_ids: string[] = [];

    await add_vendor(vendor);
    for (let i_cluster = 0; i_cluster < len_clusters; i_cluster += 1) {
        const cluster_id = web3.utils.randomHex(32);
        for (let i_token = 0; i_token < len_tokens; i_token += 1) {
            await top_up(
                [ beneficiary ],
                TOKEN_AMOUNT,
                {
                    valid_from,
                    valid_until,
                    group_id: cluster_id,
                },
            );
        }
        cluster_ids.push(cluster_id);
    }

    // Spend all to vendor, each token (per cluster) at a time
    for (let i_cluster = 0; i_cluster < len_clusters; i_cluster += 1) {
        for (let i_token = 0; i_token < len_tokens; i_token += 1) {
            await spend_balance(beneficiary, vendor, TOKEN_AMOUNT, cluster_ids, 0);
        }
    }

    const total_amount = TOKEN_AMOUNT * len_clusters * len_tokens;
    // const { tx } = await reclaim(vendor, total_amount, cluster_ids, 0);
    // console.log(len_clusters * len_tokens, tx.gasUsed);
    // return tx.gasUsed;

    const gas_estimation = await reclaim_estimate_gas(vendor, total_amount, cluster_ids, 0);
    return gas_estimation;
}
