import { get_import_dir, get_params, get_beneficiary } from "../utils";
import { async_batch } from "../../utils";

async function main() {
    const base_dir_1 = await get_import_dir();
    const base_dir_2 = await get_import_dir();
    const params = await get_params();

    await async_batch(params.beneficiaries, async (benef) => {
        const account_1 = await get_beneficiary(base_dir_1, benef);
        const account_2 = await get_beneficiary(base_dir_2, benef);

        for (const token_id of params.token_ids) {
            const balance_1 = (account_1.balances[token_id] || []).reduce((sum, tok) => sum + tok.amount, 0);
            const balance_2 = (account_2.balances[token_id] || []).reduce((sum, tok) => sum + tok.amount, 0);

            if (balance_1 !== balance_2) {
                console.error("Wrong balance found!", benef.id);
            }
        }
    }, { concurrency: 1, progress: true });
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});

