import { Account } from "web3-core";

import { execute, get_web3, deploy, estimate_gas } from "./api";
import { A_WEEK, batch_call, A_DAY } from "../utils";
import { BuildingBlocksV2Tests } from "../../types/web3-v1-contracts/BuildingBlocksV2_Tests";
import { BuildingBlocksClient } from "../../bb-client";
import { BuildingBlocksToken, BuildingBlocksCluster } from "../../bb-client/models";
import { FileDb } from "../../bb-client/db";
import { CLIENT_DB_DIRPATH } from "./config";

export const TOKEN_ID = "food";

let CONTRACT: BuildingBlocksV2Tests | null = null;
let OWNER: Account | null = null;
let BB_CLIENT: BuildingBlocksClient | null = null;

export interface Token {
    cluster: TokenCluster;
    value: number;
    tx_id: string;
    token_index: number;
}

export interface TokenCluster {
    id: string;
    valid_from: Date;
    valid_until: Date;
    metadata: string;
}

export async function setup_contract() {
    const web3 = get_web3();
    const owner = web3.eth.accounts.create();
    console.log(`Owner account: ${owner.address}`);

    const contract = await deploy(owner);
    console.log(`Deployed contract at ${contract.options.address}\n`);

    const client_config = {
        building_blocks_address: contract.options.address,
        world_contract_address: "",
        web3,
    };
    const fs_db = new FileDb(CLIENT_DB_DIRPATH);
    const client = new BuildingBlocksClient(client_config, fs_db);

    CONTRACT = contract;
    BB_CLIENT = client;
    OWNER = owner;

    return { owner, contract, client };
}

export async function get_contract() {
    if (!CONTRACT) {
        const { contract } = await setup_contract();
        return contract;
    }
    return CONTRACT;
}

export async function get_owner() {
    if (!OWNER) {
        const { owner } = await setup_contract();
        return owner;
    }
    return OWNER;
}

export async function get_building_blocks_client() {
    if (!BB_CLIENT) {
        const { client } = await setup_contract();
        return client;
    }
    return BB_CLIENT;
}

export async function get_setup() {
    const web3 = get_web3();
    const owner = await get_owner();
    const contract = await get_contract();
    const building_blocks_client = await get_building_blocks_client();

    return { building_blocks_client, contract, owner, web3 };
}

export async function get_tokens(account: string): Promise<BuildingBlocksToken[]> {
    const client = await get_building_blocks_client();
    return (await client.get_account_tokens(account, TOKEN_ID)).value;
}

export async function print_tokens(account: string) {
    const tokens = await get_tokens(account);
    const cluster_ids = [...new Set(tokens.map((t) => t.cluster_id)).values()];
    const clusters = await (await get_building_blocks_client()).get_clusters(cluster_ids);

    console.log(`Account ${account} has ${tokens.length} tokens:`);
    for (const i in tokens) {
        const token = tokens[i];
        const cluster = clusters.get(token.cluster_id) as BuildingBlocksCluster;
        console.log(`  -[#${i} ; ${token.cluster_id}]`, token.balance, `${new Date(cluster.valid_from * 1000).toISOString()} -> ${new Date(cluster.valid_until * 1000).toISOString()}`);
    }
}

export async function get_account_version(account: string): Promise<number> {
    const { contract } = await get_setup();
    const account_version = await contract.methods.getAccountVersion(account).call();
    return parseInt(account_version);
}

export async function add_vendor(vendor: Account) {
    const { contract, owner } = await get_setup();
    return execute(contract.methods.addVendor(vendor.address), owner, contract);
}

export async function add_vendor_balance(vendor: Account, amount: number) {
    const { contract, owner, web3 } = await get_setup();
    const tx_id = web3.utils.randomHex(32);
    const c_id = web3.utils.randomHex(32);
    const valid_from = 0;
    const valid_until = 0;

    return execute(contract.methods.topUp(
        [ vendor.address ],
        [ amount ],
        TOKEN_ID,
        valid_from,
        valid_until,
        c_id,
        tx_id,
    ), owner, contract);
}
export async function get_time() {
    const { contract } = await get_setup();
    const now = parseInt(await contract.methods.getTime().call());
    return now;
}

export async function get_valid_balance(beneficiary: Account) {
    const { contract } = await get_setup();
    return parseInt(await contract.methods.getValidBalance(beneficiary.address, TOKEN_ID).call());
}

export async function get_balance(beneficiary: Account) {
    const { contract } = await get_setup();
    return parseInt(await contract.methods.getBalance(beneficiary.address, TOKEN_ID).call());
}

export async function get_clusters(account: Account) {
    const { building_blocks_client } = await get_setup();
    const clusters = await building_blocks_client.get_account_clusters(account.address, TOKEN_ID);
    const clusters_val = Array.from(clusters.value.values());
    const cluster_ids = clusters_val.map((c) => c.id);
    const cluster_indexes = clusters_val.map((c) => c.index);
    return { cluster_ids, cluster_indexes };
}

export async function clean_account(account: Account) {
    const { contract, owner } = await get_setup();
    const { cluster_ids, cluster_indexes } = await get_clusters(account);
    return execute(contract.methods.cleanClusters(
        account.address,
        await get_account_version(account.address),
        TOKEN_ID,
        cluster_ids,
        cluster_indexes,
        true,
    ), owner, contract);
}

export async function reset_account(account: Account) {
    const { contract, owner } = await get_setup();
    const { cluster_ids, cluster_indexes } = await get_clusters(account);
    return execute(contract.methods.resetClusters(
        account.address,
        await get_account_version(account.address),
        TOKEN_ID,
        cluster_ids,
        cluster_indexes,
    ), owner, contract);
}

interface AdjustmentLookup {
    cluster_ids: string[];
    token_indexes: number[];
}

export async function get_adjustments_lookup(account: Account, tx_id: string): Promise<AdjustmentLookup> {
    const client = await get_building_blocks_client();
    const tokens = (await client.get_account_tokens(account.address, TOKEN_ID)).value;
    const f_tokens = tokens.filter((t) => t.tx_id === tx_id);
    const cluster_ids = f_tokens.map((t) => t.cluster_id);
    const token_indexes = f_tokens.map((t) => t.cluster_index);

    return {
        cluster_ids,
        token_indexes,
    };
}

export async function adjust_up(sender: Account, recipient: Account, tx_id: string, amount: number, lookup: AdjustmentLookup) {
    const { contract, owner } = await get_setup();
    return execute(contract.methods.adjustUp(
        sender.address,
        recipient.address,
        amount,
        TOKEN_ID,
        tx_id,
        [lookup.cluster_ids, lookup.token_indexes],
    ), owner, contract);
}

export async function adjust_down(sender: Account, recipient: Account, tx_id: string, amount: number, lookup: AdjustmentLookup) {
    const { contract, owner } = await get_setup();
    return execute(contract.methods.adjustDown(
        sender.address,
        recipient.address,
        amount,
        TOKEN_ID,
        tx_id,
        [lookup.cluster_ids, lookup.token_indexes],
    ), owner, contract);
}

export async function spend_balance(
    beneficiary: Account,
    vendor: Account,
    amount: number,
    c_ids: string[],
    account_version: number,
    options?: { tx_id?: string },
) {
    const { contract, web3 } = await get_setup();
    const tx_id = options?.tx_id || web3.utils.randomHex(32);
    // const account_version = await get_account_version(beneficiary.address);
    const tx = await execute(contract.methods.spendBalance(
        vendor.address,
        amount,
        TOKEN_ID,
        tx_id,
        c_ids,
        account_version,
    ), beneficiary, contract);
    return { tx, tx_id };
}

export async function reclaim(
    vendor: Account,
    amount: number,
    c_ids: string[],
    account_version: number,
    options?: { tx_id?: string },
) {
    const { contract, web3 } = await get_setup();
    const tx_id = options?.tx_id || web3.utils.randomHex(32);
    const tx = await execute(contract.methods.reclaim(
        amount,
        TOKEN_ID,
        tx_id,
        c_ids,
        account_version,
    ), vendor, contract);
    return { tx, tx_id };
}

export async function reclaim_estimate_gas(
    vendor: Account,
    amount: number,
    c_ids: string[],
    account_version: number,
    options?: { tx_id?: string },
) {
    const { contract, web3 } = await get_setup();
    const tx_id = options?.tx_id || web3.utils.randomHex(32);
    const gas_estimation = await estimate_gas(contract.methods.reclaim(
        amount,
        TOKEN_ID,
        tx_id,
        c_ids,
        account_version,
    ), vendor, contract);
    return gas_estimation;
}

export async function top_up(beneficiaries: Account[], amount: number, options: {
    valid_from: number;
    valid_until: number;
    meta?: string;
    group_id?: string;
}) {
    const { contract, owner, web3 } = await get_setup();
    const { valid_from, valid_until } = options;
    const meta = options.meta || web3.utils.randomHex(32);
    const group_id = options.group_id || web3.utils.randomHex(32);
    const amounts = beneficiaries.map(() => amount);
    const tx = await execute(contract.methods.topUp(
        beneficiaries.map((b) => b.address),
        amounts,
        TOKEN_ID,
        valid_from,
        valid_until,
        group_id,
        meta,
    ), owner, contract);
    return { tx, group_id };
}

export async function add_expired_tokens(beneficiary: Account, num_tokens: number, token_amount: number) {
    const now = await get_time();
    const valid_from = now - A_WEEK;
    const valid_until = now - 1;

    return await batch_call(num_tokens, () => {
        return top_up([ beneficiary ], token_amount, {
            valid_from, valid_until,
        });
    });
}

export async function add_valid_tokens(beneficiary: Account, num_tokens: number, token_amount: number) {
    const now = await get_time();
    const valid_from = now - A_WEEK;
    const valid_until = now + A_WEEK;

    return await batch_call(num_tokens, () => {
        return top_up([ beneficiary ], token_amount, {
            valid_from, valid_until,
        });
    });
}

/// Increase the contract's time by the given number of days
export async function increase_time(days: number) {
    const { contract, owner } = await get_setup();
    const current_delta = parseInt(await contract.methods.getTimeDelta().call());
    const new_delta = current_delta + days * A_DAY;
    await execute(contract.methods.setTimeDelta(new_delta), owner, contract);
}
