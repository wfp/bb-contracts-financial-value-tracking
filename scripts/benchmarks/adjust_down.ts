import { get_web3 } from "./api";
import { add_vendor, spend_balance, clean_account, add_valid_tokens, adjust_down, get_clusters, get_adjustments_lookup } from "./contract";
import { run_task } from "./runner";

const TOKEN_AMOUNT = 50;

export default async function run_adjust_down() {
    await run_task(
        "adjustDown",
        [
            { short: "N", desc: "# of tokens to revert", values: [5, 10] },
        ],
        run_n,
    );
}

async function run_n(
    num_tokens: number,
) {
    const web3 = get_web3();
    // Create the beneficiaries and vendors
    const beneficiary = web3.eth.accounts.create();
    const vendor = web3.eth.accounts.create();
    const tx_id = web3.utils.randomHex(32);

    await Promise.all([
        add_vendor(vendor),
        add_valid_tokens(beneficiary, num_tokens, TOKEN_AMOUNT),
    ]);

    const { cluster_ids } = await get_clusters(beneficiary);
    await spend_balance(beneficiary, vendor, num_tokens * TOKEN_AMOUNT, cluster_ids, 0, { tx_id });
    await clean_account(beneficiary);

    const lookup = await get_adjustments_lookup(vendor, tx_id);
    const tx = await adjust_down(beneficiary, vendor, tx_id, num_tokens * TOKEN_AMOUNT, lookup);
    return tx.gasUsed;
}
