import fs from "fs-extra";

import { get_params, create_migration_dir, get_authorities_filepath, get_beneficiary_filepath, get_vendor_filepath } from "../utils";
import { LedgerParameters, LedgerAccount, Tokens } from "../types";
import { async_batch } from "../../utils";
import { FileDb } from "../../../bb-client/db";
import { BuildingBlocksClientConfig, BuildingBlocksClient } from "../../../bb-client";
import { BuildingBlocksCluster } from "../../../bb-client/models";
import Config from "../../config";

async function get_account_balances(client: BuildingBlocksClient, params: LedgerParameters, account_address: string) {
    const balances: Tokens = {};
    for (const token_id of params.token_ids) {
        const account_tokens = await client.get_account_tokens(account_address, token_id);
        const cluster_ids = new Set(account_tokens.value.map((t) => t.cluster_id));
        const clusters = await client.get_clusters(Array.from(cluster_ids.values()));

        balances[token_id] = account_tokens.value.map((t) => {
            const cluster = clusters.get(t.cluster_id) as BuildingBlocksCluster;

            return {
                amount: t.balance,
                cluster_id: t.cluster_id,
                valid_from: cluster.valid_from,
                valid_until: cluster.valid_until,
                metadata: cluster.metadata,
            };
        });
    }
    return balances;
}

export async function export_data (params: LedgerParameters, base_dir: string) {
    const bb_contract = Config.BuildingBlocksV2;
    const world_contract = Config.World;

    const bb_db = new FileDb("/tmp/bb-tmp-data");
    const bb_config: BuildingBlocksClientConfig = {
        building_blocks_address: bb_contract.options.address,
        world_contract_address: world_contract.options.address,
        web3: Config.web3,
    };
    const bb_client = new BuildingBlocksClient(bb_config, bb_db);

    {
        const authorities = [];
        console.warn(`[1/3] Exporting ${params.authorities.length} authorities...`);
        for (const authority of params.authorities) {
            const is_authorised = await bb_contract.methods.isAuthorised(authority).call();
            if (is_authorised) {
                authorities.push(authority);
            }
        }
        await fs.writeJSON(get_authorities_filepath(base_dir), authorities);
    }

    {
        console.warn(`[2/3] Exporting ${params.vendors.length} vendors...`);
        await async_batch(params.vendors, async (account) => {
            const is_vendor = await bb_contract.methods.isVendor(account.address).call();
            if (is_vendor) {
                const balances = await get_account_balances(bb_client, params, account.address);
                const vendor: LedgerAccount = { balances, account };
                await fs.writeJSON(get_vendor_filepath(base_dir, account), vendor);
            } else {
                console.warn(`> ${account.address} is not a vendor.`);
            }
        }, { progress: true });
    }

    {
        console.warn(`[3/3] Exporting ${params.beneficiaries.length} beneficiaries...`);
        await async_batch(params.beneficiaries, async (account) => {
            const proxy_address = await world_contract.methods.beneficiaryGet(account.id).call();
            const balances = await get_account_balances(bb_client, params, proxy_address);
            const beneficiary: LedgerAccount = { balances, account };
            await fs.writeJSON(get_beneficiary_filepath(base_dir, account), beneficiary);
        }, { progress: true, retries: 3 });
    }
}

async function main () {
    const base_dir = await create_migration_dir("exported");
    const params = await get_params();

    await export_data(params, base_dir);
    console.log(`\nExported data to ${base_dir}`);

    Config.provider.engine.stop();
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
