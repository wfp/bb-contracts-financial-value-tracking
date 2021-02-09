import fs from "fs-extra";
import path from "path";

import inquirer from "inquirer";

import { LedgerParameters, LedgerAccount, AccountInfo, LedgerCluster } from "./types";

const CONTRACT_BUILD_DIRPATH = path.join(__dirname, "../../build/contracts");
const V1_META_PATH = path.join(CONTRACT_BUILD_DIRPATH, "BuildingBlocksV1.json");
const V2_META_PATH = path.join(CONTRACT_BUILD_DIRPATH, "BuildingBlocksV2.json");

export const MIGRATION_BASE_DIRPATH = process.env["OUTPUT_DIR"] || path.join(__dirname, "../../migration-data");
fs.ensureDirSync(MIGRATION_BASE_DIRPATH);

export async function get_import_dir() {
    const sub_entries = await fs.readdir(MIGRATION_BASE_DIRPATH);
    const sub_dir_entries = sub_entries
        .filter((entry_name) => fs.statSync(path.join(MIGRATION_BASE_DIRPATH, entry_name)).isDirectory());

    const answers = await inquirer.prompt([ {
        type: "list",
        name: "sub_entry",
        message: "Choose the export to use",
        choices: sub_dir_entries,
    } ]);
    const base_dir = path.join(MIGRATION_BASE_DIRPATH, answers.sub_entry);
    console.log(`Using the data in ${base_dir}\n`);
    return base_dir;
}

export function get_vendors_dirpath(base_dir: string) {
    return path.resolve(base_dir, "vendors");
}

export function get_beneficiaries_dirpath(base_dir: string) {
    return path.resolve(base_dir, "beneficiaries");
}

export function get_params_filepath() {
    return path.resolve(MIGRATION_BASE_DIRPATH, "params.json");
}

export function get_clusters_filepath(base_dir: string) {
    return path.resolve(base_dir, "clusters.json");
}

export function get_authorities_filepath(base_dir: string) {
    return path.resolve(base_dir, "authorities.json");
}

export function get_vendor_filepath(base_dir: string, account: AccountInfo) {
    return path.resolve(get_vendors_dirpath(base_dir), account.id.toLowerCase() + ".json");
}

export function get_beneficiary_filepath(base_dir: string, account: AccountInfo) {
    return path.resolve(get_beneficiaries_dirpath(base_dir), account.id.toLowerCase() + ".json");
}

export async function get_authorities(base_dir: string) {
    return await fs.readJSON(get_authorities_filepath(base_dir)) as string[];
}

export async function get_clusters(base_dir: string) {
    return await fs.readJSON(get_clusters_filepath(base_dir)) as LedgerCluster[];
}

export async function get_beneficiary(base_dir: string, account: AccountInfo) {
    return await fs.readJSON(get_beneficiary_filepath(base_dir, account)) as LedgerAccount;
}

export async function get_vendor(base_dir: string, account: AccountInfo) {
    return await fs.readJSON(get_vendor_filepath(base_dir, account)) as LedgerAccount;
}

export async function create_migration_dir(prefix: string) {
    const dirname = `${prefix}-${(new Date()).toISOString().slice(0, 19)}`;
    const dirpath = path.join(MIGRATION_BASE_DIRPATH, dirname);

    await fs.mkdir(dirpath);
    await fs.mkdir(get_vendors_dirpath(dirpath));
    await fs.mkdir(get_beneficiaries_dirpath(dirpath));

    return dirpath;
}

export function get_contract_meta(version: 1 | 2) {
    let meta_path = "";
    switch (version) {
        case 1:
            meta_path = V1_META_PATH;
            break;
        case 2:
            meta_path = V2_META_PATH;
            break;
        default:
            throw new Error(`Unkown contract version: v${version}`);
    }

    const contract_json = fs.readFileSync(meta_path).toString();
    const contract_meta = JSON.parse(contract_json);
    return contract_meta;
}

export async function get_params() {
    try {
        const json_str = (await fs.readFile(get_params_filepath())).toString();
        return JSON.parse(json_str) as LedgerParameters;
    } catch (e) {
        throw new Error("Invalid parameters file: " + e.message);
    }
}

function deep_sort_object<T>(data: { [key: string]: T }) {
    const result: { [key: string]: T } = {};
    for (const key of deep_sort(Object.keys(data))) {
        result[key] = deep_sort(data[key]);
    }
    return result;
}

function deep_sort_array<T>(values: T[]): T[] {
    if (values.length === 0) {
        return values;
    }
    const inner_type = Object.prototype.toString.call(values[0]);
    if (/Number/.test(inner_type)) {
        return (values as unknown as number[]).slice().sort((a, b) => a - b) as unknown as T[];
    }
    if (/String/.test(inner_type)) {
        return (values as unknown as string[]).slice().sort((a, b) => a.localeCompare(b)) as unknown as T[];
    }
    if (/Array/.test(inner_type) || /Object/.test(inner_type)) {
        return values
            .slice()
            // Sort the inner-data
            .map((sub_d) => deep_sort(sub_d))
            // Compare their JSON representation
            .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    }
    // Fallback to default sort
    return values.slice().sort();
}

/**
 * Deep sort the given data (which could be an object or an array)
 */
export function deep_sort<T, U = T[] | { [key: string]: T }>(data: U): U {
    const type = Object.prototype.toString.call(data);
    if (/Array/.test(type)) {
        return deep_sort_array(data as unknown as T[]) as unknown as U;
    }
    if (/Object/.test(type)) {
        return deep_sort_object(data as unknown as { [key: string]: T }) as unknown as U;
    }
    return data;
}
