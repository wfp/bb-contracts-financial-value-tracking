import { get_web3 } from "./api";
import { top_up, get_time } from "./contract";
import { A_WEEK } from "../utils";
import { run_task } from "./runner";

export default async function run_topup() {
    const task_vars = [
        { short: "N", desc: "# of benef.", values: [5, 10] },
        { short: "M", desc: "metadata size (32-bytes)", values: [2, 4] },
    ];
    await run_task(
        "topUpBatch::first",
        task_vars,
        (num_benef: number, len_meta: number) => run_n(true, num_benef, len_meta),
    );
    await run_task(
        "topUpBatch::nth",
        task_vars,
        (num_benef: number, len_meta: number) => run_n(false, num_benef, len_meta),
    );
}

async function run_n(first_only: boolean, num_benef: number, len_meta: number) {
    const web3 = get_web3();
    const beneficiaries = Array.from(new Array(num_benef))
        .map(() => web3.eth.accounts.create());
    const meta = "0x" + "ca".repeat(len_meta * 32);

    const now = await get_time();
    const valid_from = now - A_WEEK;
    const valid_until = now + A_WEEK;

    const tx_0 = await top_up(beneficiaries, 1337, {
        valid_from, valid_until, meta,
    });

    if (first_only) {
        return tx_0.tx.gasUsed;
    }

    const tx_1 = await top_up(beneficiaries, 1337, {
        valid_from, valid_until, meta,
    });
    return tx_1.tx.gasUsed;
}
