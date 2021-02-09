import { TOKEN_ID, add_valid_tokens, get_setup } from "./contract";
import { run_task } from "./runner";

export default async function run_balance() {
    await run_task(
        "getValidBalance",
        [
            { short: "N", desc: "# of tokens", values: [20, 50] },
        ],
        run_valid_n,
    );
}

async function run_valid_n(num_tokens: number) {
    const { web3, contract } = await get_setup();
    const beneficiary = web3.eth.accounts.create();

    await add_valid_tokens(beneficiary, num_tokens, 1);
    return contract.methods.getValidBalance(beneficiary.address, TOKEN_ID).estimateGas();
}
