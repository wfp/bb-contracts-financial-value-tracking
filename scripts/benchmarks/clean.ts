import { get_web3 } from "./api";
import { clean_account, add_valid_tokens, add_expired_tokens } from "./contract";
import { run_task } from "./runner";

export default async function run_clean() {
    await run_task(
        "clean",
        [
            { short: "V", desc: "# of valid tokens", values: [20, 12] },
            { short: "E", desc: "# of expired tokens", values: [20, 24] },
        ],
        run_n,
    );
}

async function run_n(
    num_valid: number,
    num_expired: number,
) {
    const web3 = get_web3();
    const beneficiary = web3.eth.accounts.create();

    await add_expired_tokens(beneficiary, num_expired, 1);
    await add_valid_tokens(beneficiary, num_valid, 1);

    const tx = await clean_account(beneficiary);
    return tx.gasUsed;
}
