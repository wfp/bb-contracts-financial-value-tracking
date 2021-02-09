import fs from "fs-extra";

import Web3 from "web3";

import { Tokens, LedgerParameters, LedgerCluster } from "./types";
import { create_migration_dir, get_params_filepath, get_authorities_filepath, get_vendor_filepath, get_beneficiary_filepath, get_clusters_filepath } from "./utils";
import { async_batch, A_WEEK } from "../utils";

const TOKEN_IDS = ["FOOD", "CASH"];

// const NUM_BENEFICIARIES = 50_000;
// const NUM_VENDORS = 20;
// const NUM_AUTHORITIES = 5;
// const NUM_CLUSTERS = 52 * 4;

// const NUM_TOKENS_BENEF = 5;
// const NUM_TOKENS_VENDOR = 500;

const NUM_BENEFICIARIES = 500;
const NUM_VENDORS = 20;
const NUM_AUTHORITIES = 5;
const NUM_CLUSTERS = 52;

const NUM_TOKENS_BENEF = 50;
const NUM_TOKENS_VENDOR = 50;

const MAX_AMOUNT = 10;

function generate_tokens (tokens_count: number, clusters: LedgerCluster[]) {
    const tokens: Tokens = {};

    for (const token of TOKEN_IDS) {
        tokens[token] = [];
        // Between 90% and 110% of the given count
        const num_tokens = Math.round(Math.random() * tokens_count * 0.2) + tokens_count * 0.9;
        for (let j = 0; j < num_tokens; j += 1) {
            const amount = Math.round(Math.random() * MAX_AMOUNT);
            const cluster = clusters[Math.floor(Math.random() * clusters.length)];
            const { valid_from, valid_until, id: cluster_id } = cluster;
            const metadata = Web3.utils.randomHex(32);

            tokens[token].push({ amount, valid_from, valid_until, cluster_id, metadata });
        }
    }
    return tokens;
}

export function generate_params () {
    console.log("> Generating the ledger parameters...");
    const params: LedgerParameters = {
        authorities: [],
        vendors: [],
        beneficiaries: [],
        token_ids: TOKEN_IDS,
    };

    for (let i = 0; i < NUM_AUTHORITIES; i += 1) {
        const address = Web3.utils.toChecksumAddress(Web3.utils.randomHex(20));
        params.authorities.push(address);
    }

    for (let i = 0; i < NUM_VENDORS; i += 1) {
        const address = Web3.utils.toChecksumAddress(Web3.utils.randomHex(20));
        const id = `vendor_${i}`;
        params.vendors.push({ id, address });
    }

    for (let i = 0; i < NUM_BENEFICIARIES; i += 1) {
        const address = Web3.utils.toChecksumAddress(Web3.utils.randomHex(20));
        const id = `beneficiary_${i}`;
        params.beneficiaries.push({ id, address });
    }

    return params;
}

export async function generate_accounts (params: LedgerParameters, base_dir: string) {
    console.log("> Generating the ledger accounts...");

    await fs.writeJSON(get_authorities_filepath(base_dir), params.authorities);

    const now = Math.round(Date.now() / 1_000);
    const cluster_ids = [...Array(NUM_CLUSTERS)].map(() => Web3.utils.randomHex(32));
    const clusters: LedgerCluster[] = cluster_ids.map((cluster_id) => {
        // Between now - 52 weeks and now + 52 weeks
        const valid_from = now - A_WEEK * 52 + A_WEEK * Math.round(Math.random() * 52 * 2);
        const valid_until = valid_from + 4 * A_WEEK;
        const metadata = Web3.utils.randomHex(64);

        return { id: cluster_id, valid_from, valid_until, metadata };
    });

    await fs.writeJSON(get_clusters_filepath(base_dir), clusters);

    await async_batch(params.vendors, async (account) => {
        const vendor = {
            account: account,
            balances: generate_tokens(NUM_TOKENS_VENDOR, clusters),
        };
        await fs.writeJSON(get_vendor_filepath(base_dir, account), vendor);
    }, { concurrency: 1, progress: true });

    await async_batch(params.beneficiaries, async (account) => {
        const beneficiary = {
            account: account,
            balances: generate_tokens(NUM_TOKENS_BENEF, clusters),
        };
        await fs.writeJSON(get_beneficiary_filepath(base_dir, account), beneficiary);
    }, { concurrency: 10, progress: true });
}

async function main () {
    const dirpath = await create_migration_dir("generated");

    const params = generate_params();
    const params_filepath = get_params_filepath();
    fs.writeFileSync(params_filepath, JSON.stringify(params, null, 4));

    await generate_accounts(params, dirpath);
}

// Run the main methods when the script is run directly
if (require.main === module) {
    main()
        .then(() => {
            process.exit(0);
        })
        .catch((error) => {
            console.error(error.message);
            process.exit(1);
        });
}
