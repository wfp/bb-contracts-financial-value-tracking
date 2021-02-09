import { get_web3 } from "./api";
import { add_vendor, spend_balance, adjust_up, clean_account, add_valid_tokens, get_clusters, get_adjustments_lookup } from "./contract";
import { run_task } from "./runner";

const TOKEN_AMOUNT = 50;

export default async function run_adjust_up() {
    await run_task(
        "adjustUp",
        [
            { short: "B", desc: "# of tokens of Benef.", values: [12, 15] },
            { short: "A", desc: "# of tokens to Adjust", values: [5, 8] },
        ],
        run_n,
    );
}

async function run_n(
    num_benef: number,
    num_adjust: number,
) {
    const web3 = get_web3();
    // Create the beneficiaries and vendors
    const beneficiary = web3.eth.accounts.create();
    const vendor = web3.eth.accounts.create();
    const tx_id = web3.utils.randomHex(32);

    await Promise.all([
        add_vendor(vendor),
        add_valid_tokens(beneficiary, num_benef + num_adjust, 2 * TOKEN_AMOUNT),
    ]);

    const { cluster_ids } = await get_clusters(beneficiary);
    await spend_balance(beneficiary, vendor, TOKEN_AMOUNT * num_adjust, cluster_ids, 0, { tx_id });
    await clean_account(beneficiary);

    const lookup = await get_adjustments_lookup(vendor, tx_id);
    const tx = await adjust_up(beneficiary, vendor, tx_id, 2 * TOKEN_AMOUNT * num_benef + TOKEN_AMOUNT * num_adjust, lookup);
    return tx.gasUsed;
}
