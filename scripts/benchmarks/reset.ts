import { get_web3 } from "./api";
import { reset_account, add_valid_tokens } from "./contract";
import { run_task } from "./runner";

export default async function run_reset() {
    await run_task(
        "reset",
        [
            { short: "N", desc: "# of tokens", values: [20, 12] },
        ],
        run_n,
    );
}

async function run_n(
    num_tokens: number,
) {
    const web3 = get_web3();
    const beneficiary = web3.eth.accounts.create();

    await add_valid_tokens(beneficiary, num_tokens, 1);
    const tx = await reset_account(beneficiary);
    return tx.gasUsed;
}
