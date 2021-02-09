import { get_web3 } from "./api";
import { add_vendor, spend_balance, add_valid_tokens, get_account_version } from "./contract";
import { run_task } from "./runner";

const TOKEN_AMOUNT = 50;

export default async function run_spend() {
    await run_task(
        "spendBalance",
        [
            { short: "N", desc: "# of cluster IDs", values: [10, 15] },
        ],
        run_n,
    );
}

async function run_n(
    len_cluster_ids: number,
) {
    const num_tokens = len_cluster_ids + 4;
    const web3 = get_web3();
    // Create the beneficiaries and vendors
    const beneficiary = web3.eth.accounts.create();
    const vendor = web3.eth.accounts.create();

    await add_vendor(vendor);
    const group_ids = (await add_valid_tokens(beneficiary, num_tokens, TOKEN_AMOUNT))
        .map(({ group_id }) => group_id);
    const account_version = await get_account_version(beneficiary.address);

    await spend_balance(beneficiary, vendor, TOKEN_AMOUNT, group_ids.slice(0, 2), account_version);

    const cluster_ids: string[] = group_ids.slice(2, 2 + len_cluster_ids);
    const { tx } = await spend_balance(beneficiary, vendor, TOKEN_AMOUNT * cluster_ids.length, cluster_ids, account_version + 1);

    return tx.gasUsed;
}
