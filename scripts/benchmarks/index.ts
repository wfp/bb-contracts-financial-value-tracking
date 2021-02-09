import { get_web3 } from "./api";
import { num_to_str } from "../utils";
import { setup_contract } from "./contract";

import run_balance from "./balance";
import run_topup from "./top_up";
import run_spend from "./spend";
import run_clean from "./clean";
import run_reset from "./reset";
import run_adjust_up from "./adjust_up";
import run_adjust_down from "./adjust_down";
import run_full from "./full";
import run_reclaim from "./reclaim";
import { HttpProvider } from "web3-core";

async function main() {
    const web3 = get_web3();
    const last_block = await web3.eth.getBlock("latest");
    console.log(`Last block: #${last_block.number} ; ${num_to_str(last_block.gasLimit, "gas")}`);

    await setup_contract();

    await run_reclaim();

    await run_topup();
    await run_spend();

    await run_clean();
    await run_reset();

    await run_adjust_up();
    await run_adjust_down();

    await run_balance();

    await run_full();

    console.log("Benchmarks suite is done");
    (web3.currentProvider as HttpProvider).disconnect();

    // Forces to exit the script
    setTimeout(() => {
        process.exit(0);
    }, 1_500);
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
