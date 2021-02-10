import fs from "fs-extra";
import path from "path";

import inquirer from "inquirer";

import { LedgerParameters } from "../types";
import { async_batch } from "../../utils";
import { MIGRATION_BASE_DIRPATH, get_params, get_authorities, get_vendor, get_beneficiary } from "../utils";
import Config from "../../config";

export async function import_data (
    params: LedgerParameters,
    base_dir: string,
) {
    const contract = Config.BuildingBlocksV1;
    const sender = Config.provider.getAddress(0);

    if (!(await contract.methods.getAuthorised(sender).call()) && (await contract.methods.getOwner().call()).toLowerCase() !== sender.toLowerCase()) {
        throw new Error(`The sender ${sender} is not authorised`);
    }

    let num_txs = 0;

    {
        const authorities = await get_authorities(base_dir);
        console.log(`[1/3] Adding ${authorities.length} authorities...`);
        await async_batch(authorities, async (authority) => {
            if (!(await contract.methods.getAuthorised(authority).call())) {
                await contract.methods.addAuthorised(authority).send({ from: sender });
                num_txs += 1;
            }
        }, { progress: true });
    }

    {
        console.log(`[2/3] Adding ${params.vendors.length} vendors...`);
        await async_batch(params.vendors, async (account) => {
            const vendor = await get_vendor(base_dir, account);

            const { balances } = vendor;
            if (!(await contract.methods.getVendor(account.address).call())) {
                await contract.methods.addVendor(account.address).send({ from: sender });
                num_txs += 1;
            }

            for (const token_id of Object.keys(balances)) {
                const sum_balance = balances[token_id].reduce((sum, t) => sum + t.amount, 0);
                const cur_balance = parseInt(await contract.methods.getVendorAccountBalances(account.address, token_id).call());

                if (cur_balance > sum_balance) {
                    console.warn(`Vendor ${account} has too much ${token_id} balance: ${cur_balance} vs. ${sum_balance}`);
                } else if (cur_balance < sum_balance) {
                    const amount = sum_balance - cur_balance;
                    await contract.methods.addVendorBalance(account.address, amount, token_id).send({ from: sender });
                    num_txs += 1;
                }
            }
        }, { progress: true, concurrency: 1 });
    }

    {
        console.log(`[3/3] Adding ${params.beneficiaries.length} beneficiaries...`);
        await async_batch(params.beneficiaries, async (account) => {
            const beneficiary = await get_beneficiary(base_dir, account);
            const { balances } = beneficiary;
            for (const type of Object.keys(balances)) {
                const cur_balance = parseInt(await contract.methods.getBalance(account.address, type).call());
                const sum_balance = balances[type].reduce((sum, t) => sum + t.amount, 0);

                if (cur_balance !== sum_balance) {
                    const last_token = balances[type].slice(-1)[0];
                    await contract.methods
                        .admin(account.address, sum_balance, type, last_token.valid_from, last_token.valid_until)
                        .send({ from: sender })
                    num_txs += 1;
                }
            }
        }, { progress: true });
    }

    console.log(`\nSent ${num_txs} transactions`);
}

async function main () {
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

    const params = await get_params();

    await import_data(params, base_dir);

    Config.provider.engine.stop();
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
