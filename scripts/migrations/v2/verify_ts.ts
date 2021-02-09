import rimraf from "rimraf";

// import Web3 from "web3";

import { generate_accounts, generate_params } from "../generate-test";
import { import_data } from "./import";
import { export_data } from "./export";
import { LedgerAccount, Token, LedgerParameters } from "../types";
import { create_migration_dir, get_authorities, get_vendor, get_beneficiary } from "../utils";
import { promisify } from "util";

export default async function() {
    // const BuildingBlocksV2 = artifacts.require("BuildingBlocksV2");
    // const World = artifacts.require("World");

    // const sender = (await web3.eth.getAccounts())[0];

    function find_total_blalance (tokens: Token[] | undefined) {
        if (!tokens) {
            return 0;
        }
        return tokens.reduce((acc, tok) => acc + tok.amount, 0);
    }

    function compare_accounts (
        params: LedgerParameters,
        expected_account: LedgerAccount,
        found_account: LedgerAccount,
        errors: string[],
    ) {
        const msg_prefix = "A";

        const { account, balances: e_balances } = expected_account;
        const f_balances = found_account.balances;

        for (const token_id of params.token_ids) {
            const e_balance = find_total_blalance(e_balances[token_id]);
            const f_balance = find_total_blalance(f_balances[token_id]);

            if (e_balance !== f_balance) {
                // console.log("EXPECTED", JSON.stringify(e_balances[token], null, 4));
                // console.log("FOUND", JSON.stringify(f_balances[token], null, 4));
                errors.push(`[${msg_prefix}:${account.address.slice(0, 6)}] Invalid balance for ${token_id}: expect ${e_balance} and found ${f_balance}.`);
            }
        }
    }

    async function verify () {
        const base_dir_gen = await create_migration_dir("tmp-gen");
        const base_dir_exp = await create_migration_dir("tmp-exp");

        try {
            console.warn("> Generating random data...");
            const params = generate_params();
            await generate_accounts(params, base_dir_gen);

            console.warn("\n> Deploying a blank contract");
            // const contract = await BuildingBlocksV2.new({ from: sender });
            // const world_contract = await World.new({ from: sender });

            console.warn("\n> Importing data (#1)...");
            // await import_data(artifacts, params, contract, world_contract, base_dir_gen, sender);
            await import_data(params, base_dir_gen);

            console.warn("\n> Exporting data...");
            // await export_data(contract, world_contract, params, base_dir_exp);
            await export_data(params, base_dir_exp);

            console.warn("\n> Verifying data...");
            const errors: string[] = [];

            // Verify authorities
            {
                const gen_authorities = await get_authorities(base_dir_gen);
                const exp_authorities = await get_authorities(base_dir_exp);
                for (const authority of gen_authorities) {
                    if (!exp_authorities.includes(authority)) {
                        errors.push(`Failed to find authority ${authority}`);
                    }
                }
            }
            // Verify vendors
            for (const vendor of params.vendors) {
                const gen_vendor = await get_vendor(base_dir_gen, vendor);
                const exp_vendor = await get_vendor(base_dir_exp, vendor);
                compare_accounts(params, gen_vendor, exp_vendor, errors);
            }
            // Verify beneficiaries
            for (const beneficiary of params.beneficiaries) {
                const gen_benef = await get_beneficiary(base_dir_gen, beneficiary);
                const exp_benef = await get_beneficiary(base_dir_exp, beneficiary);
                compare_accounts(params, gen_benef, exp_benef, errors);
            }

            if (errors.length === 0) {
                console.warn("\nEverything is correct!");
            } else {
                for (const error of errors) {
                    console.error(error);
                }
            }
        } finally {
            await promisify(rimraf)(base_dir_gen);
            await promisify(rimraf)(base_dir_exp);
        }
    }

    await verify();
}
