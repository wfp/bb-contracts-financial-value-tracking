import Web3 from "web3";
import { uniq, sum } from "lodash";

import {
    assert_error,
    contains_event,
    get_roles,
    increase_time,
    generate_tx_id,
} from "./utils";
import { BuildingBlocksV2Instance } from "../types/truffle-contracts";
import CustomErrors from "../types/custom_errors";

const BuildingBlocksV2 = artifacts.require("BuildingBlocksV2");

declare let web3: Web3;

function gen_id () {
    return web3.utils.randomHex(32);
}

contract('BuildingBlocksV2', async (accounts) => {
    let contract: BuildingBlocksV2Instance;
    const roles = get_roles(accounts);

    // Before running the tests, setup the accounts
    before(async () => {
        contract = await BuildingBlocksV2.deployed();
    });

    async function get_tokens (account: string, type: string) {
        const cluster_len = (await contract.countAccountClusters(account, type)).toNumber();
        if (cluster_len === 0) {
            return [];
        }

        const cluster_ids = (await contract.getAccountClusters(account, type, 0, cluster_len))[0];
        const clusters = await contract.getTokenClusters(cluster_ids);
        const clusters_map = cluster_ids.reduce((map, cluster_id, i) => {
            map[cluster_id] = {
                valid_from: clusters[0][i].toNumber(),
                valid_until: clusters[1][i].toNumber(),
                metadata: clusters[2][i],
            };
            return map;
        }, {} as {
            [key: string]: {
                valid_from: number;
                valid_until: number;
                metadata: string;
            };
        });

        const tokens = [];
        for (const cluster_id of cluster_ids) {
            const cluster_token_len = (await contract.countAccountTokens(account, type, cluster_id)).toNumber();
            if (cluster_token_len === 0) {
                continue;
            }

            const cluster_tokens = await contract.getAccountTokens(account, type, cluster_id, 0, cluster_token_len);

            for (let i = 0; i < cluster_token_len; i += 1) {
                const token = {
                    cluster_id: cluster_id,
                    valid_from: clusters_map[cluster_id].valid_from,
                    valid_until: clusters_map[cluster_id].valid_until,
                    meta: clusters_map[cluster_id].metadata,

                    token_amount: cluster_tokens[1][i].toNumber(),
                    tx_id: cluster_tokens[0][i],
                    token_index: i,
                }
                tokens.push(token);
            }
        }
        return tokens;
    }

    async function get_lookup (account: string, type: string, tx_id: string) {
        const tokens = await get_tokens(account, type);
        const tx_tokens = tokens.filter((t) => t.tx_id === tx_id && t.token_amount > 0);
        const cluster_ids = tx_tokens.map((t) => t.cluster_id);
        const token_indexes = tx_tokens.map((t) => t.token_index);
        return { cluster_ids, token_indexes };
    }

    /// Print the list of tokens for debugging purposes
    async function print_tokens (account: string, type: string) {
        console.log(`Token (${account}):`);
        const tokens = await get_tokens(account, type);
        for (const token of tokens) {
            const index = token.token_index;
            const valid_from = new Date(token.valid_from * 1000).toISOString().slice(0, 10);
            const valid_until = new Date(token.valid_until * 1000).toISOString().slice(0, 10);
            const token_amount = token.token_amount;
            console.log(` [Cid = ${token.cluster_id} ; #${index}] > From ${valid_from} until ${valid_until}: ${token_amount}`);
        }

        console.log('');
    }

    async function get_clusters(account: string, token_type: string) {
        const len = (await contract.countAccountClusters(account, token_type)).toNumber();
        const results = await contract.getAccountClusters(account, token_type, 0, len);
        const cluster_ids = results[0];
        const cluster_indexes = cluster_ids.map((_, i) => i);
        return { cluster_ids, cluster_indexes };
    }

    async function reset(account: string, token_type: string) {
        const tx_options = {
            from: roles.owner,
        };
        const { cluster_ids, cluster_indexes } = await get_clusters(account, token_type);
        const version = await contract.getAccountVersion(account);
        // console.log("Reset with", { cluster_ids, cluster_indexes });
        // await print_tokens(account, token_type);
        const tx = await contract.resetClusters(account, version, token_type, cluster_ids, cluster_indexes, tx_options);
        return tx;
    }

    async function admin(beneficiary: string, value: number, type: string, valid_from: number, valid_until: number) {
        const meta = "0x00";
        const cluster_id = gen_id();
        await reset(beneficiary, type);
        await contract.topUp([ beneficiary ], [ value ], type, valid_from, valid_until, cluster_id, meta, { from: roles.owner });
        return cluster_id
    }

    /// Checks if the beneficiary's balance is at least `value`
    /// and increases it if not
    async function ensure_balance(beneficiary: string, value: number, type: string) {
        const balance = await contract.getValidBalance(beneficiary, type);

        if (balance.ltn(value)) {
            await admin(beneficiary, value * 2, type, 0, 1000000000000);
            assert.isAtLeast(
                (await contract.getValidBalance(beneficiary, type)).toNumber(),
                value,
                "Failed to increase beneficiary's balance."
            );
        }
    }

    /// Checks if the beneficiary's balance is at least `value`
    /// and increases it if not
    async function ensure_vendor_balance(vendor: string, value: number, type: string) {
        const balance = await contract.getBalance(vendor, type);

        if (balance.ltn(value)) {
            await contract.topUp([ vendor ], [ value * 2 ], type, 0, 0, generate_tx_id(web3), "0x00", { from: roles.owner });
            assert.isAtLeast(
                (await contract.getBalance(vendor, type)).toNumber(),
                value,
                "Failed to increase vendor's balance."
            );
        }
    }

    it('should jump in time', async () => {
        const time_in_s = 100;

        const prev_time = (await contract.getTime()).toNumber();
        await increase_time(web3, time_in_s);
        const new_time = (await contract.getTime()).toNumber();

        assert.isAtLeast(new_time, prev_time + time_in_s, "Time failed to increase.");
    });

    it('should have the right owner', async () => {
        const owner = await contract.getOwner();
        assert.equal(owner, roles.owner, "The contract's owner isn't correct.");
    });

    it('should set authorised accounts', async () => {
        for (const account of roles.authorised) {
            const is_auth = await contract.isAuthorised(account);
            assert(is_auth, "The account is not authorised.");
        }
    });

    it('should set vendor accounts', async () => {
        for (const account of roles.vendors) {
            const is_vendor = await contract.isVendor(account);
            assert(is_vendor, "The account should be a vendor.");
        }

        const is_vendor = await contract.isVendor(roles.beneficiaries[0]);
        assert(!is_vendor, "The account shouldn't be a vendor.");
    });

    it('should add and remove authorised account', async () => {
        const account = roles.others[0];

        {
            await contract.addAuthorised(account, { from: roles.owner });
            const is_auth = await contract.isAuthorised(account);
            assert(is_auth, "The `addAuthorised` method failed.");
        }

        {
            await contract.removeAuthorised(account, { from: roles.owner });
            const is_auth = await contract.isAuthorised(account);
            assert(!is_auth, "The `removeAuthorised` method failed.");
        }
    });

    it('should add and remove vendor account', async () => {
        const account = roles.others[0];

        {
            await contract.addVendor(account, { from: roles.authorised[0] });
            const is_vendor = await contract.isVendor(account);
            assert(is_vendor, "The `addVendor` method failed.");
        }

        {
            await contract.removeVendor(account, { from: roles.authorised[0] });
            const is_vendor = await contract.isVendor(account);
            assert(!is_vendor, "The `removeVendor` method failed.");
        }
    });

    it('should have a 0-balance', async () => {
        const type = 'food-others';

        const balance_0 = await contract.getBalance(roles.beneficiaries[0], type);
        const balance_1 = await contract.getBalance(roles.others[0], type);

        assert.equal(balance_0.toNumber(), 0, "Failed to find the balance.");
        assert.equal(balance_1.toNumber(), 0, "Failed to find the balance.");
    });

    it('should top-up a beneficiary', async () => {
        const beneficiary = roles.beneficiaries[0];

        const type = 'food';
        const value = 1000;

        const prev_balance = await contract.getBalance(beneficiary, type);
        await contract.topUp([ beneficiary ], [ value ], type, 0, 999999, generate_tx_id(web3), "0x00", { from: roles.owner });
        const new_balance = await contract.getBalance(beneficiary, type);

        assert.equal(new_balance.sub(prev_balance).toNumber(), value, "Failed to top-up the account.");
    });

    it('should set-up a beneficiary via the `admin` method', async () => {
        const beneficiary = roles.beneficiaries[0];

        const type = 'food';
        const value = 100;
        const expiry_duration = 105;
        const now = (await contract.getTime()).toNumber();

        await admin(beneficiary, value, type, now, now + expiry_duration);
        const balance = await contract.getBalance(beneficiary, type);
        assert.equal(balance.toNumber(), value, "Failed to update beneficiary via `admin`");
    });

    it('should reclaim beneficiary\'s tokens from clusters', async () => {
        const beneficiary = roles.beneficiaries[0];
        const account_version = 0;

        const type = 'food';
        const value = 25;

        await ensure_balance(beneficiary, value, type);

        const prev_benef_balance = await contract.getBalance(beneficiary, type);
        const tokens = await get_tokens(beneficiary, type);

        const cluster_id = tokens[0].cluster_id;
        const cluster_balance = sum(tokens.filter((t) => t.cluster_id === cluster_id).map((t) => t.token_amount));

        await assert_error(
            contract.reclaim(cluster_balance + 1, type, generate_tx_id(web3), [cluster_id], account_version, { from: beneficiary }),
            CustomErrors.ERROR_NOT_ENOUGH_FUNDS,
        );

        await contract.reclaim(cluster_balance, type, generate_tx_id(web3), [cluster_id], account_version, { from: beneficiary });
        const new_benef_balance = await contract.getBalance(beneficiary, type);
        assert.equal(prev_benef_balance.sub(new_benef_balance).toNumber(), cluster_balance, "Failed to reclaim balance from clusters.");

        const all_cluster_ids = uniq(tokens.map((t) => t.cluster_id));
        await contract.reclaim(new_benef_balance, type, generate_tx_id(web3), all_cluster_ids, account_version, { from: beneficiary });
        assert.equal((await contract.getBalance(beneficiary, type)).toNumber(), 0, "Failed to reclaim balance from all clusters.");
    });

    it('should reclaim vendor\'s balance', async () => {
        const vendor = roles.vendors[0];
        const account_version = 0;

        const type = 'food';
        const value = 25;

        await ensure_vendor_balance(vendor, value, type);

        const prev_balance = await contract.getBalance(vendor, type);
        const { cluster_ids } = await get_clusters(vendor, type);
        await contract.reclaim(value, type, generate_tx_id(web3), cluster_ids, account_version, { from: vendor });
        const new_balance = await contract.getBalance(vendor, type);

        assert.equal(prev_balance.sub(new_balance).toNumber(), value, "Failed to reclaim vendor's balance.");
    });

    it('should top-up accounts in batch', async () => {
        const type = 'food';
        const now = (await contract.getTime()).toNumber();

        const amounts = [];
        const prev_balances = [];

        for (const beneficiary of roles.beneficiaries) {
            // Generate a random amount
            const amount = Math.round(Math.random() * 150);
            const balance = await contract.getBalance(beneficiary, type);

            amounts.push(amount);
            prev_balances.push(balance);
        }

        const c_id = web3.utils.randomHex(32);
        const meta = "0x00";
        await contract.topUp(roles.beneficiaries, amounts, type, now - 50, now + 200, c_id, meta, {
            from: roles.authorised[0]
        });

        for (const idx in roles.beneficiaries) {
            const amount = amounts[idx];
            const beneficiary = roles.beneficiaries[idx];
            const prev_balance = prev_balances[idx];
            const new_balance = await contract.getBalance(beneficiary, type);

            assert.equal(
                new_balance.sub(prev_balance).toNumber(), amount,
                "Failed to top-up batch accounts."
            );
        }
    });

    it('should fail to spend balance', async () => {
        const beneficiary = roles.beneficiaries[0];
        const vendor = roles.vendors[0];
        const type = 'food';
        const amount = 50;
        const account_version = 0;

        const now = (await contract.getTime()).toNumber();
        const expiry_start_in = 50;
        const expiry_duration = 100;
        const expiry_start = now + expiry_start_in;
        const expiry_end = expiry_start + expiry_duration;

        await admin(beneficiary, amount, type, expiry_start, expiry_end);

        // The `start` is in the future
        {
            const old_balance = (await contract.getBalance(beneficiary, type)).toNumber();
            const { cluster_ids } = await get_clusters(beneficiary, type);
            await assert_error(
                contract.spendBalance(vendor, amount, type, generate_tx_id(web3), cluster_ids, account_version, { from: beneficiary }),
                CustomErrors.ERROR_NOT_ENOUGH_FUNDS,
            );
            const new_balance = (await contract.getBalance(beneficiary, type)).toNumber();
            assert.equal(
                new_balance, old_balance,
                "The contract failed to not-spend."
            );
        }

        await increase_time(web3, expiry_start_in + 10);

        // Should be OK to send now
        {
            const tx_amount = amount / 2;
            const old_balance = (await contract.getBalance(beneficiary, type)).toNumber();
            const { cluster_ids } = await get_clusters(beneficiary, type);
            await contract.spendBalance(vendor, tx_amount, type, generate_tx_id(web3), cluster_ids, account_version, { from: beneficiary });
            const new_balance = (await contract.getBalance(beneficiary, type)).toNumber();
            assert.equal(
                new_balance, old_balance - tx_amount,
                "The contract failed to spend."
            );
        }

        await increase_time(web3, expiry_duration);

        {
            const old_balance = (await contract.getBalance(beneficiary, type)).toNumber();
            const { cluster_ids } = await get_clusters(beneficiary, type);
            await assert_error(
                contract.spendBalance(vendor, amount, type, generate_tx_id(web3), cluster_ids, account_version, { from: beneficiary }),
                CustomErrors.ERROR_NOT_ENOUGH_FUNDS,
            );
            const new_balance = (await contract.getBalance(beneficiary, type)).toNumber();
            assert.equal(
                new_balance, old_balance,
                "The contract failed to not-spend."
            );
        }
    });

    it('should throw when adding new authorised', async () => {
        const sender = roles.others[1];
        await assert_error(
            contract.addAuthorised(sender, { from: sender }),
            CustomErrors.ERROR_NOT_ADMIN,
        );
    });

    it("should increase vendor's balance", async () => {
        const sender = roles.authorised[1];
        const vendor = roles.vendors[0];
        const tx = await contract.topUp([ vendor ], [ 10 ], "food", 0, 0, generate_tx_id(web3), "0x00", { from: sender });
        assert(
            contains_event(tx, 'TopUp'),
            "The contract failed to increase vendor's balance."
        );
    });

    it('should deprecate the contract', async () => {
        const tmp_contract = await BuildingBlocksV2.new();
        await assert_error(
            contract.deprecate({ from: roles.others[0] }),
            CustomErrors.ERROR_NOT_OWNER,
        );
        const tx = await tmp_contract.deprecate({ from: roles.owner });
        const version = 0;
        const { cluster_ids, cluster_indexes } = await get_clusters(roles.beneficiaries[0], "food");
        await assert_error(
            tmp_contract.resetClusters(roles.beneficiaries[0], version, "food", cluster_ids, cluster_indexes, { from: roles.owner }),
            CustomErrors.ERROR_DEPRECATED_CONTRACT,
        );
        assert(
            contains_event(tx, 'Deprecated'),
            "The contract failed to emit an `Deprecated` event."
        );
        const is_deprecated = await tmp_contract.isDeprecated();
        assert(is_deprecated, "The contract is not deprecated");
    });

    it('should throw a `MIXED_LENGTH` error', async () => {
        const beneficiary = roles.beneficiaries[0];
        const type = 'food';
        const amount = 50;
        const meta = "0x00";

        await assert_error(
            contract.topUp([ beneficiary ], [ amount, amount ], type, 0, 0, gen_id(), meta, { from: roles.owner }),
            CustomErrors.ERROR_MIXED_ARRAY_LENGTHS,
        );
    });

    it('should throw a `INVALID_POSITION` error', async () => {
        const beneficiary = roles.beneficiaries[0];
        const type = 'food';

        await admin(beneficiary, 50, type, 0, 10);
        const cluster_len = (await contract.countAccountClusters(beneficiary, type)).toNumber();
        const cluster_ids = (await contract.getAccountClusters(beneficiary, type, 0, cluster_len))[0];

        await assert_error(
            contract.getAccountTokens(beneficiary, type, cluster_ids[0], 99, 1),
            CustomErrors.ERROR_INVALID_OFFSET,
        );
    });

    it('should update balances when jumping in time', async () => {
        const beneficiary = roles.beneficiaries[0];

        const type = 'food';
        const value = 25;
        const now = (await contract.getTime()).toNumber();
        const validity_in_s = 120;

        // Set the beneficiary's account to expire in `validity_in_s` seconds
        await admin(beneficiary, value, type, now, now + validity_in_s);
        assert.equal(
            (await contract.getValidBalance(beneficiary, type)).toNumber(),
            value,
            "Failed to set the beneficiary's account."
        );

        // Jump in time before the end of expiry
        await increase_time(web3, Math.round(validity_in_s / 2));
        assert.equal(
            (await contract.getValidBalance(beneficiary, type)).toNumber(),
            value,
            "Beneficiary's balance has been wrongly modified."
        );

        // Jump in time after the end of expiry
        await increase_time(web3, validity_in_s);
        assert.equal(
            (await contract.getValidBalance(beneficiary, type)).toNumber(),
            0,
            "Beneficiary's balance hasn't expired."
        );
    });

    it('should spend valid balances', async () => {
        const beneficiary = roles.beneficiaries[0];
        const vendor = roles.vendors[0];
        const account_version = 0;

        const type = 'food';
        const value = 20;
        const now = (await contract.getTime()).toNumber();
        const validity_s = 10;
        const validity = validity_s;
        const meta = "0x00";

        await admin(beneficiary, value, type, now, now + validity);
        await contract.topUp([ beneficiary ], [ value ], type, now, now + 2 * validity, gen_id(), meta, { from: roles.owner });
        await contract.topUp([ beneficiary ], [ value ], type, now, now + 2 * validity, gen_id(), meta, { from: roles.owner });

        assert.equal(
            (await contract.getValidBalance(beneficiary, type)).toNumber(),
            value * 3,
            "Beneficiary's balance unexpected."
        );

        // Increase time such as the first cluster only is invalid
        await increase_time(web3, validity_s * 1.5);

        assert.equal(
            (await contract.getValidBalance(beneficiary, type)).toNumber(),
            value * 2,
            "Beneficiary's balance unexpected."
        );

        const tx_id = generate_tx_id(web3);
        const { cluster_ids } = await get_clusters(beneficiary, type);
        await contract.spendBalance(vendor, value * 1.5, type, tx_id, cluster_ids ,account_version, { from: beneficiary });
        assert.equal(
            (await contract.getValidBalance(beneficiary, type)).toNumber(),
            value * 0.5,
            "Beneficiary's balance unexpected."
        );
    });

    it('should spend balance in the given order', async () => {
        const benef = roles.beneficiaries[0];
        const vendor = roles.vendors[0];
        const account_version = 0;

        const type = 'food';
        const value = 20;
        const now = (await contract.getTime()).toNumber();
        const valid_until_1 = now + 10;
        const valid_until_2 = now + 30;

        const c_id_1 = generate_tx_id(web3);
        const c_id_2 = generate_tx_id(web3);
        const meta = "0x00";

        await reset(benef, type);
        await contract.topUp([ benef ], [ value ], type, now, valid_until_1, c_id_1, meta, { from: roles.owner });
        await contract.topUp([ benef ], [ value ], type, now, valid_until_2, c_id_2, meta, { from: roles.owner });

        assert.equal(
            (await get_tokens(benef, type))[0].cluster_id,
            c_id_1,
            "Wrong cluster ID at position 0",
        );
        assert.equal(
            (await get_tokens(benef, type))[1].cluster_id,
            c_id_2,
            "Wrong cluster ID at position 1",
        );

        await contract.spendBalance(vendor, 1, type, generate_tx_id(web3), [ c_id_1 ], account_version, { from: benef });
        assert.equal(
            (await get_tokens(benef, type))[0].token_amount,
            value - 1,
            "Wrong token value at position 0.",
        );

        await assert_error(
            contract.spendBalance(vendor, value * 10, type, generate_tx_id(web3), [ c_id_2, c_id_1 ], account_version, { from: benef }),
            CustomErrors.ERROR_NOT_ENOUGH_FUNDS,
        );

        {
            const tx = await contract.spendBalance(vendor, 1, type, generate_tx_id(web3), [ c_id_2, c_id_1 ], account_version, { from: benef });
            assert(
                contains_event(tx, 'Transfer', benef),
                "The contract failed to emit an Transfer event."
            );
            assert.equal(
                (await get_tokens(benef, type))[1].token_amount,
                value - 1,
                "Wrong token value at position 1.",
            );
        }

        // Fail to spend more than what is available in the cluster
        await assert_error(
            contract.spendBalance(vendor, value, type, generate_tx_id(web3), [ c_id_1 ], account_version, { from: benef }),
            CustomErrors.ERROR_NOT_ENOUGH_FUNDS,
        );
        {
            const tx = await contract.spendBalance(vendor, value, type, generate_tx_id(web3), [ c_id_1, c_id_2 ], account_version, { from: benef });
            assert(
                contains_event(tx, 'Transfer', benef),
                "The contract failed to emit an Transfer event."
            );
            assert.equal(
                (await get_tokens(benef, type))[0].token_amount,
                0,
                "Wrong token value at position 1.",
            );
            assert.equal(
                (await get_tokens(benef, type))[1].token_amount,
                value - 2,
                "Wrong token value at position 0.",
            );
        }
    });

    it('should keep the correct token clusters between transfers and reverses', async () => {
        const benef_1 = roles.beneficiaries[0];
        const benef_2 = roles.beneficiaries[1];
        const vendor = roles.vendors[0];
        const account_version = 0;

        const type = 'food';
        const amount = 50;
        // Tokens will be valid during 60 seconds
        const expiry_duration = 60;

        async function check_token_group (benef: string, expiry_start: number, expiry_end: number, tx_id: string) {
            const tokens = await get_tokens(benef, type);
            const tx_tokens = tokens.filter((t) => t.tx_id === tx_id && t.token_amount > 0);
            assert(tx_tokens.length > 0, "Wrong number of tokens");
            const { valid_from, valid_until, token_amount } = tx_tokens[0];
            assert.equal(
                valid_from,
                expiry_start,
                "Reversed the wrong token clusters (validity start mismatch)."
            );
            assert.equal(
                valid_until,
                expiry_end,
                "Reversed the wrong token clusters (validity end mismatch)."
            );
            assert.equal(
                token_amount,
                amount,
                "Reversed the wrong token clusters (amount mismatch)."
            );
        }

        async function check_balances () {
            assert.equal(
                (await contract.getBalance(benef_1, type)).toNumber(),
                amount,
                "Beneficiary 1 doesn't have the right balance."
            );
            assert.equal(
                (await contract.getBalance(benef_2, type)).toNumber(),
                amount,
                "Beneficiary 2 doesn't have the right balance."
            );
        }

        const now = await contract.getTime();
        const expiry_start_1 = now.subn(50);
        const expiry_start_2 = now.subn(10);
        const expiry_end_1 = expiry_start_1.addn(expiry_duration);
        const expiry_end_2 = expiry_start_2.addn(expiry_duration);

        // Beneficiary 1 will have Token Group; []
        const cluster_id_0 = await admin(benef_1, amount, type, expiry_start_1.toNumber(), expiry_end_1.toNumber());
        const cluster_id_1 = await admin(benef_2, amount, type, expiry_start_2.toNumber(), expiry_end_2.toNumber());
        const cluster_ids = [ cluster_id_0, cluster_id_1 ];

        // Check the balances
        await check_balances();

        // Send the tokens to the vendor
        {
            const tx_id_1 = generate_tx_id(web3);
            const tx_id_2 = generate_tx_id(web3);
            await contract.spendBalance(vendor, amount, type, tx_id_1, cluster_ids, account_version, { from: benef_1 });
            await contract.spendBalance(vendor, amount, type, tx_id_2, cluster_ids, account_version, { from: benef_2 });

            // Reverse the transfers (1 then 2)
            await contract.adjustDown(
                benef_1,
                vendor,
                amount,
                type,
                tx_id_1,
                await get_lookup(vendor, type, tx_id_1),
                { from: roles.owner },
            );
            await contract.adjustDown(
                benef_2,
                vendor,
                amount,
                type,
                tx_id_2,
                await get_lookup(vendor, type, tx_id_2),
                { from: roles.owner },
            );

            // Check the balances
            await check_balances();

            // Check that reverse didn't mix-up the expiry dates
            await check_token_group(benef_1, expiry_start_1.toNumber(), expiry_end_1.toNumber(), tx_id_1);
            await check_token_group(benef_2, expiry_start_2.toNumber(), expiry_end_2.toNumber(), tx_id_2);
        }

        // Re-do the same checks the other-way around
        {
            // Send the tokens to the vendor
            const tx_id_1 = generate_tx_id(web3);
            const tx_id_2 = generate_tx_id(web3);
            await contract.spendBalance(vendor, amount, type, tx_id_1, cluster_ids, account_version, { from: benef_1 });
            await contract.spendBalance(vendor, amount, type, tx_id_2, cluster_ids, account_version, { from: benef_2 });

            // Reverse the transfers (2 then 1)
            await contract.adjustDown(
                benef_2,
                vendor,
                amount,
                type,
                tx_id_2,
                await get_lookup(vendor, type, tx_id_2),
                { from: roles.owner },
            );
            await contract.adjustDown(
                benef_1,
                vendor,
                amount,
                type,
                tx_id_1,
                await get_lookup(vendor, type, tx_id_1),
                { from: roles.owner },
            );

            // Check the balances
            await check_balances();

            // Check that reverse didn't mix-up the expiry dates
            await check_token_group(benef_1, expiry_start_1.toNumber(), expiry_end_1.toNumber(), tx_id_1);
            await check_token_group(benef_2, expiry_start_2.toNumber(), expiry_end_2.toNumber(), tx_id_2);
        }
    });

    it('should adjust transacations up and down', async () => {
        const benef = roles.beneficiaries[0];
        const vendor = roles.vendors[0];
        const type = 'food';
        const amount = 100;
        const amount_tx = 25;
        const amount_adj = 5;
        const expiry_duration = 60;
        const meta = "0x00";
        const account_version = 0;

        const now = await contract.getTime();
        const expiry_start = now.subn(50);
        const expiry_end = expiry_start.addn(expiry_duration);

        await admin(benef, amount_tx, type, expiry_start.toNumber(), expiry_end.toNumber());
        await contract.topUp([ benef ], [ amount_tx ], type, expiry_start, expiry_end, gen_id(), meta, { from: roles.owner });
        await contract.topUp([ benef ], [ amount_tx ], type, expiry_start, expiry_end, gen_id(), meta, { from: roles.owner });
        await contract.topUp([ benef ], [ amount_tx ], type, expiry_start, expiry_end, gen_id(), meta, { from: roles.owner });
        const { cluster_ids } = await get_clusters(benef, type);

        const tx_id = generate_tx_id(web3);
        {
            const tx = await contract.spendBalance(vendor, amount_tx, type, tx_id, cluster_ids, account_version, { from: benef });
            assert(
                contains_event(tx, 'Transfer'),
                "The contract failed to spend the beneficiary's balance."
            );
            assert.equal(
                (await contract.getBalance(benef, type)).toNumber(),
                amount - amount_tx,
                "Beneficiary doesn't have the right balance."
            );
        }

        await assert_error(
            contract.adjustDown(benef, vendor, amount_adj, type, tx_id, await get_lookup(vendor, type, tx_id), { from: benef }),
            CustomErrors.ERROR_NOT_AUTHORISED,
        );

        await assert_error(
            contract.adjustDown(benef, vendor, amount * 2, type, tx_id, await get_lookup(vendor, type, tx_id), { from: roles.owner }),
            CustomErrors.ERROR_NOT_ENOUGH_FUNDS,
        );

        {
            const tx = await contract.adjustDown(benef, vendor, amount_adj, type, tx_id, await get_lookup(vendor, type, tx_id), { from: vendor });
            assert(
                contains_event(tx, 'AdjustedDown', benef, vendor, tx_id),
                "The contract failed to emit a AdjustedDown event."
            );
            assert.equal(
                (await contract.getBalance(benef, type)).toNumber(),
                amount - amount_tx + amount_adj,
                "Beneficiary doesn't have the right balance."
            );
        }

        await assert_error(
            contract.adjustUp(benef, vendor, amount_adj, type, tx_id, await get_lookup(vendor, type, tx_id), { from: roles.others[0] }),
            CustomErrors.ERROR_NOT_AUTHORISED,
        );

        await assert_error(
            contract.adjustUp(benef, vendor, amount * 2, type, tx_id, await get_lookup(vendor, type, tx_id), { from: roles.owner }),
            CustomErrors.ERROR_NOT_ENOUGH_FUNDS,
        );

        {
            const tx = await contract.adjustUp(benef, vendor, amount_tx * 2, type, tx_id, await get_lookup(vendor, type, tx_id), { from: roles.owner });
            assert(
                contains_event(tx, 'AdjustedUp', benef, vendor, tx_id),
                "The contract failed to emit a AdjustedUp event."
            );
            assert.equal(
                (await contract.getBalance(benef, type)).toNumber(),
                amount - amount_tx + amount_adj - amount_tx * 2,
                "Beneficiary doesn't have the right balance."
            );
        }
    });

    it('should not adjust invalid transacations', async () => {
        const benef = roles.beneficiaries[0];
        const vendor = roles.vendors[0];
        const type = 'food';
        const amount = 50;
        const amount_tx = 25;
        const amount_adj = 5;
        const expiry_duration = 60;
        const account_version = 0;

        const now = await contract.getTime();
        const expiry_start = now.subn(50);
        const expiry_end = expiry_start.addn(expiry_duration);
        const meta = "0x00";

        const cluster_id = await admin(benef, amount, type, expiry_start.toNumber(), expiry_end.toNumber());
        const cluster_ids = [ cluster_id ];

        const tx_id = generate_tx_id(web3);
        await contract.spendBalance(vendor, amount_tx, type, tx_id, cluster_ids, account_version, { from: benef });

        await reset(benef, type);
        await contract.topUp([ benef ], [ amount ], type, expiry_start, expiry_end, gen_id(), meta, { from: roles.owner });

        const tx_id_2 = gen_id();
        await assert_error(
            contract.adjustDown(benef, vendor, amount_adj, type, tx_id_2, await get_lookup(vendor, type, tx_id_2), { from: roles.owner }),
            CustomErrors.ERROR_NOT_ENOUGH_FUNDS,
        );
    });

    it('should lock and unlock an account', async () => {
        const account = roles.beneficiaries[0];
        const vendor = roles.vendors[0];
        const type = "food";
        const amount = 10;
        const account_version = 0;

        const now = await contract.getTime();
        const expiry_start = now.subn(50);
        const expiry_end_1 = now.addn(50);
        const expiry_end_2 = now.addn(150);

        const cluster_id = await admin(account, amount, type, expiry_start.toNumber(), expiry_end_2.toNumber());
        const cluster_ids = [ cluster_id ];

        // Check that only authorised can lock an account
        await assert_error(
            contract.lockAccount(account, expiry_start, expiry_end_1, { from: account }),
            CustomErrors.ERROR_NOT_ADMIN,
        );

        // Check that the owner can lock the account
        {
            const tx = await contract.lockAccount(account, expiry_start, expiry_end_1, { from: roles.owner });
            assert(
                contains_event(tx, 'LockedAccount', account),
                "The contract failed to lock the beneficiary's account."
            );
            assert(await contract.isAccountLocked(account), "The account is not locked.");
            const validity = await contract.getAccountValidity(account);
            assert.equal(validity[0].toNumber(), expiry_start.toNumber(), "Wrong validity start for locked account.");
            assert.equal(validity[1].toNumber(), expiry_end_1.toNumber(), "Wrong validity start for locked account.");
        }

        // Check that the account is locked
        {
            const tx_id = generate_tx_id(web3);
            const tx = await contract.spendBalance(vendor, 1, type, tx_id, cluster_ids, account_version, { from: account });
            assert(
                contains_event(tx, 'Transfer'),
                "The contract failed to spend the beneficiary's balance when locked."
            );

            await increase_time(web3, 60);

            const tx_id_2 = generate_tx_id(web3);
            await assert_error(
                contract.spendBalance(vendor, 1, type, tx_id_2, cluster_ids, account_version, { from: account }),
                CustomErrors.ERROR_ACCOUNT_LOCKED,
            );
        }

        // Check that only authorised can unlock an account
        await assert_error(
            contract.unlockAccount(account, { from: account }),
            CustomErrors.ERROR_NOT_ADMIN,
        );

        // Check that the owner can unlock the account
        {
            const tx = await contract.unlockAccount(account, { from: roles.owner });
            assert(
                contains_event(tx, 'UnlockedAccount', account),
                "The contract failed to unlock the beneficiary's account."
            );
            assert(!(await contract.isAccountLocked(account)), "The account is not unlocked.");
        }

        // Check that the account is unlocked
        {
            const tx_id = generate_tx_id(web3);
            const tx = await contract.spendBalance(vendor, 1, type, tx_id, cluster_ids, account_version, { from: account });
            assert(
                contains_event(tx, 'Transfer'),
                "The contract failed to spend the beneficiary's balance."
            );
        }
    });

    it('should clean a specific cluster', async () => {
        const account = roles.beneficiaries[0];
        const type = "food";
        const amount = 10;
        const meta = "0x00";
        const cluster_id = gen_id();
        const cluster_id_bis = gen_id();
        const version = await contract.getAccountVersion(account);

        await reset(account, type);
        await Promise.all([
            contract.topUp([ account ], [ amount ], type, 0, 1, cluster_id_bis, meta, { from: roles.owner }),
            contract.topUp([ account ], [ amount ], type, 0, 1, cluster_id_bis, meta, { from: roles.owner }),
        ]);
        await Promise.all([
            contract.topUp([ account ], [ amount ], type, 0, 1, cluster_id, meta, { from: roles.owner }),
            contract.topUp([ account ], [ amount ], type, 0, 1, cluster_id, meta, { from: roles.owner }),
        ]);

        assert.equal(
            (await get_tokens(account, type)).length,
            4,
            "Wrong number of tokens."
        );

        await assert_error(
            contract.cleanClusters(account, version, type, [ cluster_id ], [ 0 ], true, { from: account }),
            CustomErrors.ERROR_NOT_ADMIN,
        );
        await assert_error(
            contract.cleanClusters(account, version, type, [ gen_id() ], [ 0 ], true, { from: roles.owner }),
            CustomErrors.ERROR_INVALID_CLUSTER,
        );

        {
            const { cluster_ids, cluster_indexes } = await get_clusters(account, type);
            const cluster_index = cluster_indexes.find((i) => cluster_ids[i] === cluster_id) || 0;
            const tx = await contract.cleanClusters(account, version, type, [ cluster_id ], [ cluster_index ], true, { from: roles.owner });
            assert(
                contains_event(tx, 'CleanedClusters', account, type),
                "The contract failed to emit a CleanedClusters event."
            );
        }
        assert.equal(
            (await get_tokens(account, type)).length,
            2,
            "Wrong number of tokens."
        );
    });

    it("should clean only expired clusters", async () => {
        const benef = roles.beneficiaries[0];
        const admin = roles.authorised[0];
        const token_id = "FOOD";

        // Reset the entire account first
        {
            const { cluster_ids, cluster_indexes } = await get_clusters(benef, token_id);
            await contract.resetClusters(benef, 0, token_id, cluster_ids, cluster_indexes, { from: admin });
        }

        const now = (await contract.getTime()).toNumber();
        const cluster_id_0 = gen_id();
        const cluster_id_1 = gen_id();
        const cluster_id_2 = gen_id();
        // Create 3 clusters: 1 expired, 1 valid, 1 in the future
        await contract.topUp([ benef ], [ 10 ], token_id, now - 100, now - 50, cluster_id_0, "0x00", { from: admin });
        await contract.topUp([ benef ], [ 10 ], token_id, now - 50, now + 50, cluster_id_1, "0x00", { from: admin });
        await contract.topUp([ benef ], [ 10 ], token_id, now - 50, now + 50, cluster_id_1, "0x00", { from: admin });
        await contract.topUp([ benef ], [ 10 ], token_id, now + 50, now + 100, cluster_id_2, "0x00", { from: admin });

        await contract.spendBalance(roles.vendors[0], 10, token_id, gen_id(), [ cluster_id_1 ], 0, { from: benef });
        // Clean all the clusters
        {
            const cluster_ids = [ cluster_id_0, cluster_id_1, cluster_id_2 ];
            const cluster_indexes = [ 0, 1, 2 ];
            await contract.cleanClusters(benef, 0, token_id, cluster_ids, cluster_indexes, true, { from: admin });
        }
        // There should be 2 clusters remaining
        const { cluster_ids } = await get_clusters(benef, token_id);
        const s_cur_cluster_ids = cluster_ids.sort();
        const s_exp_cluster_ids = [ cluster_id_1, cluster_id_2 ].sort();
        assert.deepEqual(s_cur_cluster_ids, s_exp_cluster_ids, "Failed to clean the right number of clusters.");
    });

    it("should reset an account's cluster", async () => {
        const account = roles.beneficiaries[0];
        const type = "food";
        const amount = 10;
        const meta = "0x00";
        const cluster_id = gen_id();
        const version = await contract.getAccountVersion(account);

        await reset(account, type);
        await contract.topUp([ account ], [ amount ], type, 0, 1, cluster_id, meta, { from: roles.owner });
        // Ensure only auth. can reset Cluster
        await assert_error(
            contract.resetClusters(account, version, type, [ cluster_id ], [ 0 ], { from: account }),
            CustomErrors.ERROR_NOT_ADMIN,
        );
        // Ensure it validates the cluster ID
        await assert_error(
            contract.resetClusters(account, version, type, [ gen_id() ], [ 0 ],  { from: roles.owner }),
            CustomErrors.ERROR_INVALID_CLUSTER,
        );
        await contract.resetClusters(account, version, type, [ cluster_id ], [ 0 ], { from: roles.owner });
        const tokens = await get_tokens(account, type);
        assert.equal(tokens.length, 0, "Failed to reset the account's cluster");
    });

    it('should update a token validity', async () => {
        const account = roles.beneficiaries[0];
        const type = "food";
        const amount = 10;
        const now = await contract.getTime();
        const expiry_start = now.subn(50);
        const expiry_end = now.addn(50);

        const c_id = gen_id();
        const meta = "0x00";
        await reset(account, type);
        await contract.topUp([ account ], [ amount ], type, 0, 1, c_id, meta, { from: roles.owner });

        await assert_error(
            contract.updateTokenValidity(account, type, c_id, expiry_start, expiry_end, { from: account }),
            CustomErrors.ERROR_NOT_ADMIN,
        );

        await assert_error(
            contract.updateTokenValidity(account, type, gen_id(), expiry_start, expiry_end, { from: roles.owner }),
            CustomErrors.ERROR_INVALID_CLUSTER,
        );

        {
            const tx = await contract.updateTokenValidity(account, type, c_id, expiry_start, expiry_end, { from: roles.owner });
            assert(
                contains_event(tx, 'TokenValidityUpdated', account, type, c_id),
                "The contract failed to emit a TokenValidityUpdated event."
            );
            const token = (await get_tokens(account, type))[0];
            assert.equal(token.valid_from, expiry_start.toNumber(), "Invalid start date");
            assert.equal(token.valid_until, expiry_end.toNumber(), "Invalid end date");
        }
    });

    it('should freeze the contract', async () => {
        // Freeze the contract
        await assert_error(
            contract.freeze({ from: roles.others[0] }),
            CustomErrors.ERROR_NOT_ADMIN,
        );
        {
            const tx = await contract.freeze({ from: roles.owner });
            assert(
                contains_event(tx, 'Frozen'),
                "The contract failed to emit the Frozen event."
            );
        }

        // Try some methods to check if frozen
        await assert_error(
            contract
                .topUp([ roles.beneficiaries[0] ], [ 10 ], "food", 0, 100, gen_id(), gen_id(), { from: roles.owner }),
            CustomErrors.ERROR_FROZEN_CONTRACT,
        );

        // Unfreeze the contract
        await assert_error(
            contract.unfreeze({ from: roles.others[0] }),
            CustomErrors.ERROR_NOT_ADMIN,
        );
        {
            const tx = await contract.unfreeze({ from: roles.owner });
            assert(
                contains_event(tx, 'Unfrozen'),
                "The contract failed to emit the Unfrozen event."
            );
        }
    });

    it("shouldn't removeAuthorised an account that is other", async () => {
        await assert_error(
            contract.removeAuthorised(roles.others[0], { from: roles.owner }),
            CustomErrors.ERROR_ACCOUNT_INVALID_TYPE,
        );
    });

    it("shouldn't removeVendor an account that is other", async () => {
        await assert_error(
            contract.removeVendor(roles.others[0], { from: roles.owner }),
            CustomErrors.ERROR_ACCOUNT_NOT_VENDOR,
        );
    });

    it("shouldn't addVendor an account that is not other", async () => {
        await assert_error(
            contract.addVendor(roles.vendors[0], { from: roles.owner }),
            CustomErrors.ERROR_ACCOUNT_NOT_OTHER,
        );
    });

    it("should merge the tokens by the given tx ID", async () => {
        const account = roles.vendors[0];
        const type = "food";
        const amount = 10;

        const c_id = gen_id();
        const tx_id = gen_id();
        const account_version = 0;
        // Setup the account's cluster with 2 tokens
        {
            const benef = roles.beneficiaries[0];
            const other_tx_id = gen_id();
            const meta = "0x00";
            const now = (await contract.getTime()).toNumber();
            // Reset the beneficiary and vendor accounts
            await reset(benef, type);
            await reset(account, type);
            await contract.topUp([ benef ], [ amount * 5 ], type, now - 50, now + 50, c_id, meta, { from: roles.owner });

            await contract.spendBalance(account, amount, type, other_tx_id, [ c_id ], account_version, { from: benef });
            await contract.spendBalance(account, amount, type, tx_id, [ c_id ], account_version, { from: benef });
            await contract.spendBalance(account, amount, type, other_tx_id, [ c_id ], account_version, { from: benef });
            await contract.spendBalance(account, amount, type, tx_id, [ c_id ], account_version, { from: benef });
            await contract.spendBalance(account, amount, type, tx_id, [ c_id ], account_version, { from: benef });
        }

        // Ensure only authorised accounts can call the method
        await assert_error(
            contract.mergeTokens(account, account_version, type, c_id, tx_id, [], [], { from: account }),
            CustomErrors.ERROR_NOT_ADMIN,
        );
        // Ensure it cannot be called with <2 indexes
        await assert_error(
            contract.mergeTokens(account, account_version, type, c_id, tx_id, [ 0 ], [ tx_id ], { from: roles.owner }),
            CustomErrors.ERROR_INVALID_ARRAY_LENGTH,
        );
        // Ensure it cannot be called with invalid indexes
        await assert_error(
            contract.mergeTokens(account, account_version, type, c_id, tx_id, [ 100, 200 ], [ tx_id, tx_id ], { from: roles.owner }),
            CustomErrors.ERROR_INVALID_ARRAY_INDEX,
        );
        // Ensure it cannot be called with an invalid tx ID
        await assert_error(
            contract.mergeTokens(account, account_version, type, c_id, gen_id(), [ 0, 1 ], [ tx_id, tx_id ], { from: roles.owner }),
            CustomErrors.ERROR_INVALID_TX_ID,
        );
        // Ensure it cannot be called with invalid indexes
        await assert_error(
            contract.mergeTokens(account, account_version, type, c_id, tx_id, [ 0, 1 ], [ tx_id, tx_id ], { from: roles.owner }),
            CustomErrors.ERROR_INVALID_TX_ID,
        );

        const tokens = await get_tokens(account, type);
        const tokens_indexes = tokens.filter((t) => t.tx_id === tx_id).map((t) => t.token_index).sort();
        const token_tx_ids = tokens_indexes.map(() => tx_id);

        // Ensure it cannot be called with not sorted indexes
        await assert_error(
            contract.mergeTokens(account, account_version, type, c_id, tx_id, [...tokens_indexes].reverse(), token_tx_ids, { from: roles.owner }),
            CustomErrors.ERROR_UNSORTED_ARRAY,
        );

        await contract.mergeTokens(account, account_version, type, c_id, tx_id, tokens_indexes, token_tx_ids, { from: roles.owner });
        const num_tokens = await contract.countAccountTokens(account, type, c_id);
        assert.equal(num_tokens.toNumber(), 3, "Failed to merge all tokens");
    });

    it("should enable and disable checking account versions", async () => {
        await assert_error(
            contract.checkAccountsVersion({ from: roles.others[0] }),
            CustomErrors.ERROR_NOT_ADMIN,
        );
        await contract.checkAccountsVersion({ from: roles.authorised[0] });

        assert(await contract.isCheckingAccountsVersion(), "Failed to enable checking account versions.");

        await assert_error(
            contract.ignoreAccountsVersion({ from: roles.others[0] }),
            CustomErrors.ERROR_NOT_ADMIN,
        );
        await contract.ignoreAccountsVersion({ from: roles.authorised[0] });
    });

    it("should check and ignore account versions", async () => {
        await contract.checkAccountsVersion({ from: roles.authorised[0] });

        {
            const account = roles.beneficiaries[0];
            const vendor = roles.vendors[0];
            await ensure_balance(account, 10, "FOOD");
            const { cluster_ids } = await get_clusters(account, "FOOD");

            const account_version = (await contract.getAccountVersion(account)).toNumber();
            const vendor_version = (await contract.getAccountVersion(vendor)).toNumber();

            await assert_error(
                contract.spendBalance(vendor, 1, "FOOD", gen_id(), cluster_ids, account_version - 1, { from: account }),
                CustomErrors.ERROR_INVALID_ACCOUNT_VERSION,
            );
            await contract.spendBalance(vendor, 1, "FOOD", gen_id(), cluster_ids, account_version,  { from: account });
            assert.equal(
                (await contract.getAccountVersion(account)).toNumber(),
                account_version + 1,
                "Failed to increment account version after spendBalance",
            );
            assert.equal(
                (await contract.getAccountVersion(vendor)).toNumber(),
                vendor_version + 1,
                "Failed to increment vendor version after spendBalance",
            );

            await assert_error(
                contract.reclaim(1, "FOOD", gen_id(), cluster_ids, account_version, { from: account }),
                CustomErrors.ERROR_INVALID_ACCOUNT_VERSION,
            );
            await contract.reclaim(1, "FOOD", gen_id(), cluster_ids, account_version + 1, { from: account });
            assert.equal(
                (await contract.getAccountVersion(account)).toNumber(),
                account_version + 2,
                "Failed to increment account version after reclaim",
            );
        }

        await contract.ignoreAccountsVersion({ from: roles.authorised[0] });
    });

    it("should add and remove account as beneficiary", async () => {
        const account = web3.eth.accounts.create().address;
        const benef = roles.beneficiaries[0];
        const admin = roles.authorised[0];
        await assert_error(
            contract.addBeneficiary(account, { from: benef }),
            CustomErrors.ERROR_NOT_ADMIN,
        );
        {
            const tx = await contract.addBeneficiary(account, { from: admin });
            assert(
                contains_event(tx, "AddedBeneficiary", account),
                "The contract failed to set the account as a Beneficiary."
            );
            const is_benef = await contract.isBeneficiary(account);
            assert(is_benef, "Failed to set account as Beneficiary");
        }

        await assert_error(
            contract.addBeneficiary(account, { from: admin }),
            CustomErrors.ERROR_ACCOUNT_NOT_OTHER,
        );

        await assert_error(
            contract.removeBeneficiary(admin, { from: admin }),
            CustomErrors.ERROR_ACCOUNT_NOT_BENEFICIARY,
        );
        await assert_error(
            contract.removeBeneficiary(account, { from: benef }),
            CustomErrors.ERROR_NOT_ADMIN,
        );
        {
            const tx = await contract.removeBeneficiary(account, { from: admin });
            assert(
                contains_event(tx, "RemovedBeneficiary", account),
                "The contract failed to unset the account as a Beneficiary."
            );
            const is_benef = await contract.isBeneficiary(account);
            assert(!is_benef, "Failed to unset account as Beneficiary");
        }
    });

    it("should set an account as beneficiary on top-up", async () => {
        const account = web3.eth.accounts.create().address;
        const admin = roles.authorised[0];

        {
            const is_benef = await contract.isBeneficiary(account);
            assert(!is_benef, "Account shouldn't be a Beneficiary by default");
        }
        await contract.topUp([account], [1], "FOOD", 0, 0, gen_id(), "0x00", { from: admin });
        {
            const is_benef = await contract.isBeneficiary(account);
            assert(is_benef, "Failed to set account as Beneficiary");
        }
    });

    it("should ensure transfer types are valid", async () => {
        const transfer_types = {
            BeneficiaryToVendor: 0,
            VendorToBeneficiary: 1,
            BeneficiaryToBeneficiary: 2,
            VendorToVendor: 3,
        };

        const benef_1 = roles.beneficiaries[0];
        const benef_2 = roles.beneficiaries[1];
        const vendor_1 = roles.vendors[0];
        const vendor_2 = roles.vendors[1];
        const admin = roles.authorised[0];
        const token_id = "FOOD";
        const cluster_id = gen_id();
        const valid_from = (await contract.getTime()).toNumber() - 1_000;
        const valid_until = (await contract.getTime()).toNumber() + 1_000;

        await contract.topUp([ benef_1, benef_2 ], [ 100, 100 ], token_id, valid_from, valid_until, cluster_id, "0x00", { from: admin });
        await contract.topUp([ vendor_1, vendor_2 ], [ 100, 100 ], token_id, valid_from, valid_until, cluster_id, "0x00", { from: admin });

        // By default, only B->B should be valid
        assert(await contract.isTransferValid(transfer_types.BeneficiaryToVendor), "Invalid transfer type");
        assert(!(await contract.isTransferValid(transfer_types.VendorToBeneficiary)), "Invalid transfer type");
        assert(!(await contract.isTransferValid(transfer_types.BeneficiaryToBeneficiary)), "Invalid transfer type");
        assert(!(await contract.isTransferValid(transfer_types.VendorToVendor)), "Invalid transfer type");

        await contract.spendBalance(vendor_1, 1, token_id, gen_id(), [ cluster_id ], 0, { from: benef_1 });
        await assert_error(
            contract.spendBalance(benef_1, 1, token_id, gen_id(), [ cluster_id ], 0, { from: vendor_1 }),
            CustomErrors.ERROR_INVALID_TRANSFER,
        );
        await assert_error(
            contract.spendBalance(benef_1, 1, token_id, gen_id(), [ cluster_id ], 0, { from: benef_2 }),
            CustomErrors.ERROR_INVALID_TRANSFER,
        );
        await assert_error(
            contract.spendBalance(vendor_2, 1, token_id, gen_id(), [ cluster_id ], 0, { from: vendor_1 }),
            CustomErrors.ERROR_INVALID_TRANSFER,
        );

        // Enable V->V transfers, and checks validity
        await contract.setTransferValidity(transfer_types.VendorToVendor, true);
        assert(await contract.isTransferValid(transfer_types.VendorToVendor), "Invalid transfer type");
        await contract.spendBalance(vendor_2, 1, token_id, gen_id(), [ cluster_id ], 0, { from: vendor_1 });
        // Disable V->V again
        await contract.setTransferValidity(transfer_types.VendorToVendor, false);
        assert(!(await contract.isTransferValid(transfer_types.VendorToVendor)), "Invalid transfer type");
        await assert_error(
            contract.spendBalance(vendor_2, 1, token_id, gen_id(), [ cluster_id ], 0, { from: vendor_1 }),
            CustomErrors.ERROR_INVALID_TRANSFER,
        );
    });

    it("should update the ledger accounting", async () => {
        const benef = roles.beneficiaries[0];
        const vendor = roles.vendors[0];
        const admin = roles.authorised[0];
        const token_id = "FOOD";
        const amount = 50;
        const cluster_id = gen_id();
        const valid_from = (await contract.getTime()).toNumber() - 1_000;
        const valid_until = (await contract.getTime()).toNumber() + 1_000;

        async function get_accounting() {
            const accounting = await contract.getAccounting(token_id);
            return {
                total_minted: parseInt(accounting.total_minted.toString()),
                total_reclaimed: parseInt(accounting.total_reclaimed.toString()),
                total_cleaned: parseInt(accounting.total_cleaned.toString()),
                total_reset: parseInt(accounting.total_reset.toString()),
            };
        }

        const init_accounting = await get_accounting();
        await contract.topUp([ benef ], [ 2 * amount ], token_id, valid_from, valid_until, cluster_id, "0x00", { from: admin });
        /// Ensures the number of minted tokens increases
        {
            const accounting = await get_accounting();
            assert.equal(accounting.total_minted, init_accounting.total_minted + 2 * amount, "Failed to increase minted tokens count");
            assert.equal(accounting.total_reclaimed, init_accounting.total_reclaimed, "Invalid reclaimed amount");
        }
        await contract.spendBalance(vendor, amount, token_id, gen_id(), [ cluster_id ], 0, { from: benef });
        /// Ensures the number of minted tokens does not change on spend balances
        {
            const accounting = await get_accounting();
            assert.equal(accounting.total_minted, init_accounting.total_minted + 2 * amount, "Invalid minted amount");
            assert.equal(accounting.total_reclaimed, init_accounting.total_reclaimed, "Invalid reclaimed amount");
        }
        await contract.reclaim(amount, token_id, gen_id(), [ cluster_id ], 0, { from: vendor });
        {
            const accounting = await get_accounting();
            assert.equal(accounting.total_minted, init_accounting.total_minted + 2 * amount, "Invalid minted amount");
            assert.equal(accounting.total_reclaimed, init_accounting.total_reclaimed + amount, "Invalid reclaimed amount");
        }
        // Ensure that the reset amounts are correct
        const { cluster_ids, cluster_indexes } = await get_clusters(benef, token_id);
        const account_balance = (await contract.getBalance(benef, token_id)).toNumber();
        assert.isAbove(account_balance, 0);
        await contract.resetClusters(benef, 0, token_id, cluster_ids, cluster_indexes, { from: admin });
        {
            const accounting = await get_accounting();
            assert.equal(accounting.total_reset, init_accounting.total_reset + account_balance, "Invalid reset amount");
        }
        // Ensure that the clean amounts are correct
        const cluster_id_1 = gen_id();
        await contract.topUp([ benef ], [ amount ], token_id, 0, 10, cluster_id_1, "0x00", { from: admin });
        await contract.topUp([ benef ], [ amount ], token_id, valid_from, valid_until, cluster_id, "0x00", { from: admin });
        await contract.cleanClusters(benef, 0, token_id, [ cluster_id_1, cluster_id ], [ 0, 1 ], true, { from: admin });
        {
            const accounting = await get_accounting();
            assert.equal(accounting.total_cleaned, init_accounting.total_cleaned + amount, "Invalid clean amount");
        }
    });

    it("should restrict authorization to owner only", async () => {
        const owner = roles.owner;
        const admin = roles.authorised[0];
        const other = web3.eth.accounts.create().address;

        // Admin should be able to add other admins by default
        await contract.addAuthorised(other, { from: admin });
        await contract.removeAuthorised(other, { from: admin });

        await assert_error(
            contract.setAuthorisationRestricted(true, { from: admin }),
            CustomErrors.ERROR_NOT_OWNER,
        );
        await contract.setAuthorisationRestricted(true, { from: owner });
        assert(await contract.isAuthorisationRestricted(), "Failed to set restricted auth.");

        await assert_error(
            contract.addAuthorised(other, { from: admin }),
            CustomErrors.ERROR_NOT_OWNER,
        );
        await contract.addAuthorised(other, { from: owner });
        await contract.removeAuthorised(other, { from: owner });

        await contract.setAuthorisationRestricted(false, { from: owner });
        assert.isFalse(await contract.isAuthorisationRestricted(), "Failed to set restricted auth.");
    });
});
