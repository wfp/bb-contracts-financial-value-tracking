import { LedgerParameters, Token } from "../types";
import { async_batch, get_progress_bar } from "../../utils";
import { get_params, get_authorities, get_vendor, get_beneficiary, get_import_dir, get_clusters } from "../utils";
import { get_account_version } from "../api";
import { BuildingBlocksClient, BuildingBlocksClientConfig } from "../../../bb-client";
import { FileDb } from "../../../bb-client/db";
import Config from "../../config";

const BeneficiaryProxyAbi = Config.BeneficiaryProxyContract.abi;
const BeneficiaryProxyBytecode = Config.BeneficiaryProxyContract.bytecode;

const RUN_AUTHORITIES = true;
const RUN_VENDORS = true;

const PROXY_CONCURRENCY = 20;
// const PROXY_CONCURRENCY = 1;

export async function import_data (
    params: LedgerParameters,
    base_dir: string,
) {
    const bb_contract = Config.BuildingBlocksV2;
    const world_contract = Config.World;
    const sender = Config.provider.getAddress(0);

    const bb_db = new FileDb("/tmp/bb-tmp-data");
    const bb_config: BuildingBlocksClientConfig = {
        building_blocks_address: bb_contract.options.address,
        world_contract_address: world_contract.options.address,
        web3: Config.web3,
    };
    const bb_client = new BuildingBlocksClient(bb_config, bb_db);

    if (!(await bb_contract.methods.isAdmin(sender).call())) {
        throw new Error(`The sender ${sender} is not authorised`);
    }

    let num_txs = 0;
    const sent_txs: { [key: string]: number } = {};

    if (RUN_AUTHORITIES) {
        const authorities = await get_authorities(base_dir);
        console.log(`[1/4] Adding ${authorities.length} authorities...`);
        await async_batch(authorities, async (authority) => {
            if (!(await bb_contract.methods.isAuthorised(authority).call())) {
                await bb_contract.methods.addAuthorised(authority).send({ from: sender });
                sent_txs["addAuthorised"] = (sent_txs["addAuthorised"] || 0) + 1;
                num_txs += 1;
            }
        }, { progress: true });
        console.log(`Sent ${num_txs} transactions so far.`);
    }

    if (RUN_VENDORS) {
        console.log(`[2/4] Adding ${params.vendors.length} vendors...`);
        await async_batch(params.vendors, async (account) => {
            const exp_tokens = (await get_vendor(base_dir, account)).balances;

            if (!(await bb_contract.methods.isVendor(account.address).call())) {
                await bb_contract.methods.addVendor(account.address).send({ from: sender });
                num_txs += 1;
                sent_txs["addVendor"] = (sent_txs["addVendor"] || 0) + 1;
            }

            for (const token_id of Object.keys(exp_tokens)) {
                const cur_clusters = await bb_client.get_account_clusters(account.address, token_id);
                const exp_clusters = {} as { [cluster_id: string]: Token[] };

                for (const token of exp_tokens[token_id]) {
                    if (!exp_clusters[token.cluster_id]) {
                        exp_clusters[token.cluster_id] = [];
                    }
                    exp_clusters[token.cluster_id].push(token);
                }

                await async_batch(Object.keys(exp_clusters), async (cluster_id) => {
                    const exp_cluster = exp_clusters[cluster_id];
                    const amount = exp_cluster.reduce((sum, t) => sum + t.amount, 0);
                    const metadata = exp_cluster[0]?.metadata || "";

                    const cur_cluster = cur_clusters.value.get(cluster_id);
                    let cur_amount = cur_cluster?.balance || 0;
                    // If the amount is exceeding, we need to reset the cluster first
                    if (cur_cluster && cur_amount > amount) {
                        await bb_contract.methods.resetClusters(
                            account.address,
                            await get_account_version(bb_contract, account.address),
                            token_id,
                            [ cluster_id ],
                            [ cur_cluster.index ],
                        ).send({ from: sender });
                        cur_amount = 0;
                        num_txs += 1;
                        sent_txs["resetCluster"] = (sent_txs["resetCluster"] || 0) + 1;
                    }

                    if (cur_amount < amount) {
                        await bb_contract.methods.topUp(
                            [ account.address ],
                            [ amount - cur_amount ],
                            token_id,
                            0, 0,
                            cluster_id,
                            metadata,
                        ).send({ from: sender });
                        sent_txs["addVendorBalance"] = (sent_txs["addVendorBalance"] || 0) + 1;
                        num_txs += 1;
                    }
                });
            }
        }, { concurrency: 1, progress: true });
        console.log(`Sent ${num_txs} transactions so far.`);
    }

    // Mapping between a beneficiary and its Proxy contract address
    const benef_proxy_map: Map<string, string> = new Map();
    {
        console.log(`[3/4] Registering ${params.beneficiaries.length} beneficiaries...`);

        await async_batch(params.beneficiaries, async (account) => {
            const proxy_contract = await bb_client.get_proxy_contract(account.id);
            // If not set yet, deploy contract, set values and return
            if (!proxy_contract) {
                const new_proxy_contract = await new Config.web3.eth.Contract(BeneficiaryProxyAbi).deploy({
                    data: BeneficiaryProxyBytecode,
                }).send({ from: sender });
                await Promise.all([
                    new_proxy_contract.methods.authorize(bb_contract.options.address, account.address).send({ from: sender }),
                    world_contract.methods.registerBeneficiary(account.id, new_proxy_contract.options.address).send({ from: sender }),
                ]);
                num_txs += 2;
                sent_txs["authorize"] = (sent_txs["authorize"] || 0) + 1;

                benef_proxy_map.set(account.id, new_proxy_contract.options.address);
                return;
            }

            benef_proxy_map.set(account.id, proxy_contract.options.address);

            const [ auth_count, is_account_auth ] = await Promise.all([
                proxy_contract.methods.authorizedCount(bb_contract.options.address).call().then((v: string) => parseInt(v)),
                proxy_contract.methods.isAuthorized(bb_contract.options.address, account.address).call(),
            ]);

            // If the account is authorized and it's the only one, nothing else to do
            if (auth_count === 1 && is_account_auth) {
                return;
            }

            const auth_accounts = await Promise.all(
                [...Array(auth_count)].map((_, idx) => proxy_contract.methods.authorizedAt(bb_contract.options.address, idx).call())
            );
            // Remove other previously authorised addresses
            const auth_to_rm = auth_accounts.filter((a) => a !== account.address);
            if (auth_to_rm.length > 0) {
                await Promise.all(auth_to_rm.map(async (a) => {
                    await proxy_contract.methods.revoke(bb_contract.options.address, a).send({ from: sender });
                }));
                num_txs += auth_to_rm.length;
                sent_txs["revoke"] = (sent_txs["revoke"] || 0) + auth_to_rm.length;
            }

            // Ensure the current address is authorised
            if (!is_account_auth) {
                await proxy_contract.methods.authorize(bb_contract.options.address, account.address).send({ from: sender });
                num_txs += 1;
                sent_txs["authorize"] = (sent_txs["authorize"] || 0) + 1;
            }
        }, { progress: true, concurrency: PROXY_CONCURRENCY, retries: 5 });
    }
    console.log(`Sent ${num_txs} transactions so far.`);

    {
        console.log(`[4/4] Adding ${params.beneficiaries.length} beneficiaries...`);

        const clusters = await get_clusters(base_dir);
        // Maps cluster_id to map of benef_id to amount
        const clusters_benefs_amounts: Map<string, Map<string, number>> = new Map();
        const clusters_token_id: Map<string, string> = new Map();

        for (const benef of params.beneficiaries) {
            const account = await get_beneficiary(base_dir, benef);
            for (const token_id of Object.keys(account.balances)) {
                const tokens = account.balances[token_id];
                for (const token of tokens) {
                    const { cluster_id, amount } = token;
                    const cluster_info: Map<string, number> = clusters_benefs_amounts.get(cluster_id) || new Map();
                    const benef_info = cluster_info.get(benef.id) || 0;
                    const next_amount =  benef_info + amount;

                    cluster_info.set(benef.id, next_amount);
                    clusters_benefs_amounts.set(cluster_id, cluster_info);

                    clusters_token_id.set(cluster_id, token_id);
                }
            }
        }

        // Reset all clusters that have too high values, and/or update the beneficiaries' amounts
        await async_batch(params.beneficiaries, async (benef_account) => {
            const benef_proxy_address = benef_proxy_map.get(benef_account.id) as string;
            for (const token_id of params.token_ids) {
                const cur_benef_clusters = await bb_client.get_account_clusters(benef_proxy_address, token_id);

                for (const [cluster_id, cur_benef_cluster] of cur_benef_clusters.value.entries()) {
                    const exp_cluster_amount = clusters_benefs_amounts.get(cluster_id)?.get(benef_account.id) || 0;
                    const cur_cluster_amount = cur_benef_cluster.balance;

                    if (exp_cluster_amount < cur_cluster_amount) {
                        await bb_contract.methods.resetClusters(
                            benef_proxy_address,
                            await bb_contract.methods.getAccountVersion(benef_proxy_address).call(),
                            token_id,
                            [ cur_benef_cluster.id ],
                            [ cur_benef_cluster.index ],
                        ).send({ from: sender });
                        num_txs += 1;
                        sent_txs["resetCluster"] = (sent_txs["resetCluster"] || 0) + 1;
                    } else {
                        clusters_benefs_amounts.get(cluster_id)?.set(benef_account.id, exp_cluster_amount - cur_cluster_amount);
                    }
                }
            }
        }, { progress: true, retries: 5 });

        // Send the top-ups for each cluster
        const total = clusters
            .map((c) => clusters_benefs_amounts.get(c.id)?.size || 0)
            .reduce((sum, size) => sum + size, 0);
        const progress_bar = get_progress_bar(total);
        for (const cluster of clusters) {
            const cluster_benefs_amounts = clusters_benefs_amounts.get(cluster.id);
            const token_id = clusters_token_id.get(cluster.id);
            if (!cluster_benefs_amounts || !token_id) {
                continue;
            }

            const benef_ids = Array.from(cluster_benefs_amounts.keys());

            const batch_len = 20;
            const batches_len = Math.ceil(benef_ids.length / batch_len);
            const batches = [...Array(batches_len)].map((_, i) => {
                return benef_ids.slice(i * batch_len, (i + 1) * batch_len);
            });

            await async_batch(batches, async (b_benef_ids) => {
                const non_zero_ids = b_benef_ids.filter((benef_id) => (cluster_benefs_amounts.get(benef_id) || 0) > 0);

                if (non_zero_ids.length > 0) {
                    const b_amounts = non_zero_ids.map((benef_id) => cluster_benefs_amounts.get(benef_id) || 0);
                    const b_proxy_addresses = non_zero_ids.map((benef_id) => benef_proxy_map.get(benef_id) as string);

                    await bb_contract.methods.topUp(
                        b_proxy_addresses,
                        b_amounts,
                        token_id,
                        cluster.valid_from,
                        cluster.valid_until,
                        cluster.id,
                        cluster.metadata,
                    ).send({ from: sender });
                    num_txs += 1;
                    sent_txs["topUpBatch"] = (sent_txs["topUpBatch"] || 0) + 1;
                }

                progress_bar.tick(b_benef_ids.length);
            });
        }
    }

    console.log(`\nSent ${num_txs} transactions`);
    console.log(sent_txs);
}

async function main () {
    const base_dir = await get_import_dir();
    const params = await get_params();

    await import_data(params, base_dir);

    Config.provider.engine.stop();
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
