import { get_roles, assert_error } from "./utils";
import { TokenRegistryInstance } from "../types/truffle-contracts";
import CustomErrors from "../types/custom_errors";

const BuildingBlocksV2 = artifacts.require("BuildingBlocksV2");
const World = artifacts.require("World");

contract('TokenRegistry', (accounts) => {
    let contract: TokenRegistryInstance;
    const roles = get_roles(accounts);

    const base_token = {
        id: 'base',
        name: 'Base Token',
        base: 10,
        admin: roles.authorised[0],
    };

    before(async () => {
        contract = (await World.deployed()) as unknown as TokenRegistryInstance;

        const ledger = await BuildingBlocksV2.deployed();

        await contract.registerAgency('wfp', ledger.address, 'World Food', { from: roles.owner });
        await contract.registerToken(base_token.id, base_token.name, base_token.base, { from: base_token.admin });
    });

    it('should register a token', async () => {
        const sender = roles.owner;

        const id = 'food';
        const name = 'Food Token';
        const base = 10;

        const prev_count = (await contract.tokenLen()).toNumber();
        await contract.registerToken(id, name, base, { from: sender });
        const count = (await contract.tokenLen()).toNumber();

        assert.equal(count - prev_count, 1, "Failed to register the token.");

        const token_r = await contract.tokenGet(id);
        const token = {
            name: token_r[0],
            base: token_r[1].toNumber(),
        };

        assert.deepEqual(token, {
            name: name,
            base: base,
        }, "Wrong token have been registered.");

        assert.equal(await contract.tokenAt(count - 1), id, "Invalid ID at last position.");
    });

    it('should edit a token', async () => {
        const next_token = {
            name: 'Edited Base Token',
            base: 20,
        };

        await assert_error(
            contract.editToken(base_token.id, next_token.name, next_token.base, { from: roles.others[2] }),
            CustomErrors.ERROR_NOT_AUTHORISED,
        );

        await contract.editToken(base_token.id, next_token.name, next_token.base, { from: base_token.admin });

        const token_r = await contract.tokenGet(base_token.id);
        const token = {
            name: token_r[0],
            base: token_r[1].toNumber(),
        };

        assert.deepEqual(token, next_token, "Failed to edit the token.");

        // Revert to original
        await contract.editToken(base_token.id, base_token.name, base_token.base, { from: base_token.admin });
    });

    it('should edit a token as the owner', async () => {
        const next_token = {
            name: 'Edited Base Token',
            base: 20,
        };

        await contract.editToken(base_token.id, next_token.name, next_token.base, { from: roles.owner });

        const token_r = await contract.tokenGet(base_token.id);
        const token = {
            name: token_r[0],
            base: token_r[1].toNumber(),
        };

        assert.deepEqual(token, next_token, "Failed to edit the token.");

        // Revert to original
        await contract.editToken(base_token.id, base_token.name, base_token.base, { from: roles.owner });
    });

    it('should unregister a token', async () => {
        const other_owner = roles.others[2];

        await assert_error(
            contract.unregisterToken(base_token.id, { from: other_owner }),
            CustomErrors.ERROR_NOT_AUTHORISED,
        );

        const prev_count = (await contract.tokenLen()).toNumber();
        await contract.unregisterToken(base_token.id, { from: base_token.admin });
        const count = (await contract.tokenLen()).toNumber();

        assert.equal(prev_count - count, 1, "Failed to unregister the token.");

        // Revert to original state
        await contract.registerToken(base_token.id, base_token.name, base_token.base, { from: base_token.admin });
    });

    it('should not register the same token twice', async () => {
        await assert_error(
            contract.registerToken(base_token.id, base_token.name, base_token.base, { from: base_token.admin }),
            CustomErrors.ERROR_ALREADY_REGISTERED,
        );
    });

    it('should fail to unregister a non-existing token', async () => {
        const id = 'foo';
        await assert_error(
            contract.unregisterToken(id, { from: roles.owner }),
            CustomErrors.ERROR_NOT_ACTIVE,
        );
    });
});
