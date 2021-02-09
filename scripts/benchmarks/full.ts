import { Account, TransactionReceipt } from "web3-core";

import { get_setup, top_up, get_time, spend_balance, add_vendor, get_valid_balance, adjust_up, adjust_down, get_building_blocks_client, increase_time } from "./contract";
import { TOKEN_ID } from "./contract";
import { A_WEEK, A_DAY, num_to_str, async_batch, chunk, new_index_array } from "../utils";
import { save_stats, get_logger, save_proc_stats } from "./logs";
import { execute } from "./api";
import { TOKEN_AMOUNT, TX_PER_DAY, ADJUSTMENTS_PERCENTAGE, NUM_BENEFICIARIES, NUM_VENDORS, ADJUSTMENTS_AMOUNT_PERCENTAGE, NUM_WEEKS } from "./config";

async function get_sorted_cluster_ids(beneficiary: Account, amount: number) {
    const { contract } = await get_setup();
    const building_blocks_client = await get_building_blocks_client();

    const { value: sorted_account_clusters, version: account_version } = await building_blocks_client.get_sorted_account_clusters(beneficiary.address, TOKEN_ID);
    const cluster_ids = sorted_account_clusters.map((c) => c.id);
    const clusters = await building_blocks_client.get_clusters(cluster_ids);
    const now = parseInt(await contract.methods.getTime().call());

    let current_sum = 0;
    const filtered_account_clusters = sorted_account_clusters
        .filter((c) => {
            return (clusters.get(c.id)?.valid_from || 0) <= now &&
                now <= (clusters.get(c.id)?.valid_until || 0);
        })
        .filter((c) => {
            if (current_sum >= amount) {
                return false;
            }
            current_sum += c.balance;
            return true;
        });
    if (current_sum < amount) {
        console.error(sorted_account_clusters, clusters, amount, now);
        throw new Error(`[get_sorted_cluster_ids] Not enough funds for ${beneficiary.address}`);
    }
    return {
        cluster_ids: filtered_account_clusters.map((c) => c.id),
        account_version,
    };
}

async function run_top_ups(beneficiaries: Account[]) {
    const { web3 } = await get_setup();
    const logger = get_logger();
    const now = await get_time();

    const block_gas_limit = (await web3.eth.getBlock("latest")).gasLimit;
    const benef_batch_size = Math.round(block_gas_limit / 200_000 / 2);
    // const benef_batch_size = 50;

    logger.info(`> Topping up, ${benef_batch_size} at a time...`);
    const txs_gas = await async_batch(chunk(beneficiaries, benef_batch_size), async (benefs_batch) => {
        const tx = await top_up(benefs_batch, TOKEN_AMOUNT, {
            valid_from: now - A_DAY,
            valid_until: now + 4 * A_WEEK,
        });
        await save_stats("top_up", tx.tx, {
            count: benefs_batch.length,
        });
        return tx.tx.gasUsed;
    }, { progress: true, concurrency: 2, retries: 3 });
    const sum_gas_used = txs_gas.reduce((sum, gas_used) => sum + gas_used, 0);
    logger.info(`\tGas used: ${num_to_str(sum_gas_used / beneficiaries.length)} per beneficiary`);
}

interface RunTransaction {
    id: string;
    beneficiary: Account;
    vendor: Account;
    gas_used: number;
}

async function run_transfers(beneficiaries: Account[], vendors: Account[], txs_count: number, tx_amount: number) {
    const transactions: RunTransaction[] = [];
    const logger = get_logger();
    // If there are less than 1 TX per benef, don't send tx for all benef.
    const f_beneficiaries: Map<string, Account> = new Map();
    while (f_beneficiaries.size * txs_count < TX_PER_DAY * 7) {
        const rnd_idx = Math.floor(Math.random() * beneficiaries.length);
        const rnd_benef = beneficiaries[rnd_idx];
        if (!f_beneficiaries.has(rnd_benef.address)) {
            f_beneficiaries.set(rnd_benef.address, rnd_benef);
        }
    }
    const client = await get_building_blocks_client();

    logger.info(`> Sending ${f_beneficiaries.size * txs_count} "spendBalance" transactions...`);
    await async_batch(Array.from(f_beneficiaries.values()), async (beneficiary) => {
        const total_amount = txs_count * tx_amount;
        const { cluster_ids: sorted_cluster_ids, account_version: init_account_version } =
            await get_sorted_cluster_ids(beneficiary, total_amount);

        try {
            await async_batch(new_index_array(txs_count), async (tx_i) => {
                const vendor_i = tx_i % vendors.length;
                const valid_balance = await get_valid_balance(beneficiary);
                if (valid_balance < tx_amount) {
                    logger.error("[run_transfers] Not enough funds");
                    return;
                }

                // It should only increment of 1 at each transaction
                const account_version = init_account_version + tx_i;
                try {
                    const tx = await spend_balance(beneficiary, vendors[vendor_i], tx_amount, sorted_cluster_ids, account_version);
                    await save_stats("spend_balance", tx.tx, {
                        count: sorted_cluster_ids.length,
                    });

                    transactions.push({
                        id: tx.tx_id,
                        beneficiary: beneficiary,
                        vendor: vendors[vendor_i],
                        gas_used: tx.tx.gasUsed,
                    });
                } catch (error) {
                    logger.error(`${beneficiary.address.slice(0, 10)} - valid_balance=${valid_balance}`);
                    logger.error(`${beneficiary.address.slice(0, 10)} - tx_amount=${tx_amount}`);
                    logger.error(`${beneficiary.address.slice(0, 10)} - cluster_ids=${sorted_cluster_ids.join(";")}`);
                    try {
                        const tokens = await client.get_account_tokens(beneficiary.address, TOKEN_ID);
                        logger.error(`${beneficiary.address.slice(0, 10)} - tokens\n${JSON.stringify(tokens, null, "\t")}`);
                    } catch (e) {
                        logger.error(`[get_account_tokens] Error: ${e.message}`);
                    }
                    throw error;
                }
            }, { concurrency: 1 });
        } catch (e) {
            logger.error(`[run_transfers] Failed to spend balance: ${e.message}`);
        }
    }, { progress: true, concurrency: 5 });

    const avg_gas = transactions.reduce((sum, tx) => tx.gas_used + sum, 0) / transactions.length;
    logger.info(`\tGas used (average): ${num_to_str(avg_gas)} per tx`);

    return transactions;
}

async function run_adjustments(transactions: RunTransaction[], adjustment_amount: number) {
    const logger = get_logger();

    const vendors = new Set<string>();
    const adjustments: Map<string, {
        tx_id: string;
        beneficiary: Account;
        vendor: Account;
        lookup: {
            cluster_ids: string[];
            token_indexes: number[];
        };
        is_adjusting_up: boolean;
    }> = new Map();
    // Build the list of adjustments
    {
        const adjustments_count = Math.round(transactions.length * ADJUSTMENTS_PERCENTAGE / 100);
        while (adjustments.size < adjustments_count) {
            const rnd_idx = Math.floor(Math.random() * transactions.length);
            const rnd_tx = transactions[rnd_idx];
            if (adjustments.has(rnd_tx.id)) {
                continue;
            }

            vendors.add(rnd_tx.vendor.address);
            adjustments.set(rnd_tx.id, {
                tx_id: rnd_tx.id,
                beneficiary: rnd_tx.beneficiary,
                vendor: rnd_tx.vendor,
                lookup: {
                    cluster_ids: [],
                    token_indexes: [],
                },
                is_adjusting_up: Math.random() < 0.5,
            });
        }
    }
    // Fill the look-ups for the adjustments
    {
        const client = await get_building_blocks_client();
        for (const vendor of vendors.values()) {
            const { value: tokens } = await client.get_account_tokens(vendor, TOKEN_ID);

            for (const token of tokens) {
                const adjustment = adjustments.get(token.tx_id);
                if (!adjustment) {
                    continue;
                }
                adjustment.lookup.cluster_ids.push(token.cluster_id);
                adjustment.lookup.token_indexes.push(token.cluster_index);
            }
        }
    }

    logger.info(`> Sending ${adjustments.size} adjustments transactions...`);
    const adj_up_txs: TransactionReceipt[] = [];
    const adj_down_txs: TransactionReceipt[] = [];
    await async_batch(
        Array.from(adjustments.values()),
        async ({ tx_id, beneficiary, vendor, is_adjusting_up, lookup }) => {
            try {
                if (is_adjusting_up) {
                    const tx = await adjust_up(beneficiary, vendor, tx_id, adjustment_amount, lookup);
                    await save_stats("adjust_up", tx);
                    adj_up_txs.push(tx);
                } else {
                    const tx = await adjust_down(beneficiary, vendor, tx_id, adjustment_amount, lookup);
                    await save_stats("adjust_down", tx);
                    adj_down_txs.push(tx);
                }
            } catch (error) {
                logger.error(`[run_adjustments] Failed to adjust: ${error.message}`);
            }
        },
        { progress: true },
    );

    const avg_gas_up = adj_up_txs.reduce((sum, tx) => tx.gasUsed + sum, 0) / adj_up_txs.length;
    const avg_gas_down = adj_down_txs.reduce((sum, tx) => tx.gasUsed + sum, 0) / adj_down_txs.length;
    logger.info(`\tAdj.up: gas used (average): ${num_to_str(avg_gas_up)} per tx`);
    logger.info(`\tAdj.down: gas used (average): ${num_to_str(avg_gas_down)} per tx`);
}

export default async function run_full() {
    const { contract, owner, web3 } = await get_setup();
    const logger = get_logger();

    // Log current CPU and RAM usage every second
    const loggerInterval = setInterval(() => {
        save_proc_stats();
    }, 1_000);

    logger.info("> Enabling account version check");
    await execute(contract.methods.checkAccountsVersion(), owner, contract);

    // Create the beneficiaries and vendors
    logger.info("> Creating accounts...");
    const beneficiaries = [...Array(NUM_BENEFICIARIES)].map(() => web3.eth.accounts.create());
    const vendors = [...Array(NUM_VENDORS)].map(() => web3.eth.accounts.create());

    {
        logger.info("> Setting up vendors...");
        await Promise.all(vendors.map((vendor) => add_vendor(vendor)));
    }

    // Weekly transactions (number of txs & amount)
    const txs_count = Math.ceil(TX_PER_DAY * 7 / NUM_BENEFICIARIES);
    // Only spend 75% of the available balance per week
    const tx_amount = Math.floor(TOKEN_AMOUNT * 0.75 / txs_count);
    const adjustment_amount = Math.round(ADJUSTMENTS_AMOUNT_PERCENTAGE / 100 * tx_amount);

    if (tx_amount < 1) {
        throw new Error(`Invalid tx_amount of 0`);
    }

    for (let week = 1; week <= NUM_WEEKS; week += 1) {
        // await print_time();
        logger.info(`\nWeek #${week}/${NUM_WEEKS}`);

        // Top-up the beneficiaries with 4-weeks valid tokens
        await run_top_ups(beneficiaries);

        // Send all the weekly transactions
        const transactions = await run_transfers(beneficiaries, vendors, txs_count, tx_amount);

        // Send Adjustments
        await run_adjustments(transactions, adjustment_amount);

        // logger.info("> Measuring times...")
        // {
        //     const all_tokens = await measure_time("benef.'s tokens", beneficiaries.map((a) => a.address), get_tokens);
        //     const avg_tokens = all_tokens.reduce((sum, b_tokens) => sum + b_tokens.length, 0) / all_tokens.length;
        //     logger.info(`\t\t${avg_tokens} tokens`);
        // }
        // await measure_time("benef.'s balance", beneficiaries, get_valid_balance);

        // {
        //     const all_tokens = await measure_time("vendor's tokens", vendors.map((a) => a.address), get_tokens);
        //     const avg_tokens = all_tokens.reduce((sum, b_tokens) => sum + b_tokens.length, 0) / all_tokens.length;
        //     logger.info(`\t\t${avg_tokens} tokens`);
        // }
        // await measure_time("vendor's balance", vendors, get_balance);

        await increase_time(7);
    }

    clearInterval(loggerInterval);
    console.log("Full benchmark is done");
}

// async function measure_time<T, U>(name: string, data: T[], async_fn: (datum: T) => Promise<U>) {
//     const logger = get_logger();

//     let sum_elapsed_ms = 0;
//     let runs = 0;

//     const base_started_at = Date.now();
//     const results: U[] = [];
//     // Make the tests last at least 2.5s
//     while (Date.now() - base_started_at < 2_500) {
//         for (const datum of data) {
//             const started_at = Date.now();
//             const result = await async_fn(datum);
//             if (runs === 0) {
//                 results.push(result);
//             }
//             sum_elapsed_ms += Date.now() - started_at;
//         }
//         runs += 1;
//     }
//     const avg_elapsed_ms = sum_elapsed_ms / data.length / runs;
//     const  avg_elapsed_s = avg_elapsed_ms / 1_000;
//     logger.info(`\tTime for "${name}": ${num_to_str(avg_elapsed_s, "s")}`);
//     return results;
// }
