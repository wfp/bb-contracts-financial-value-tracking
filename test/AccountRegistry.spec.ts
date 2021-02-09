import { contains_event, get_roles, assert_error } from "./utils";
import { AccountRegistryInstance } from "../types/truffle-contracts";
import CustomErrors from "../types/custom_errors";

const BuildingBlocksV2 = artifacts.require("BuildingBlocksV2");
const World = artifacts.require("World");

contract('AccountRegistry', (accounts) => {
	const roles = get_roles(accounts);

	let contract: AccountRegistryInstance;
	let base_account: {
        id: string;
        type: string;
		proxy: string;
	};

	before(async () => {
		contract = (await World.deployed()) as unknown as AccountRegistryInstance;

		base_account = {
            id: "toto",
            type: "vendor",
			proxy: "0xCAfEcAfeCAfECaFeCaFecaFecaFECafECafeCaFe",
		};
	});

	// Ensures that each tests run with exactly one account registered
	beforeEach(async () => {
		const count = (await contract.accountLen(base_account.type)).toNumber();
		let found = false;

		for (let i = 0; i < count; i += 1) {
			const id = await contract.accountAt(base_account.type, i);

			if (id !== base_account.id) {
				await contract.unregisterAccount(base_account.type, id, { from: roles.owner });
			} else {
				found = true;
			}
		}

		if (!found) {
			await contract.registerAccount(base_account.type, base_account.id, base_account.proxy, { from: roles.owner });
		}
	});

	it('should register an account', async () => {
		const count = (await contract.accountLen(base_account.type)).toNumber();
		assert.equal(count, 1, "Only one account should exist.");

		const id = await contract.accountAt(base_account.type, 0);
		assert.equal(id, base_account.id, "Wrong ID found for account #0.");

		const proxy = await contract.accountGet(base_account.type, id);
		assert.equal(proxy, base_account.proxy, "Wrong Proxy address found for account #0.");
	});

	it('should edit a account', async () => {
		const new_proxy = '0x' + '1'.repeat(40);

		const tx = await contract.editAccount(base_account.type, base_account.id, new_proxy, { from: roles.owner });
		assert(contains_event(tx, 'AccountEdited'), "Could not find `AccountEdited` event.");

		const proxy = await contract.accountGet(base_account.type, base_account.id);
		assert.equal(proxy, new_proxy, "Failed to edit Proxy for account #0.");
	});

	it('should unregister a account', async () => {
		const tx = await contract.unregisterAccount(base_account.type, base_account.id, { from: roles.owner });
		assert(contains_event(tx, 'AccountUnregistered'), "Could not find `AccountUnregistered` event.");

		const count = (await contract.accountLen(base_account.type)).toNumber();
		assert.equal(count, 0, "Failed to unregister a account.");
	});

	it('should not edit an unknown account', async () => {
		const new_proxy = '0x' + '1'.repeat(40);
		await assert_error(
			contract.editAccount(base_account.type, 'bar', new_proxy, { from: roles.owner }),
			CustomErrors.ERROR_NOT_ACTIVE,
        );
    });

    it('should not register an already active account', async () => {
        await assert_error(
            contract.registerAccount(base_account.type, base_account.id, base_account.proxy, { from: roles.owner }),
            CustomErrors.ERROR_ALREADY_REGISTERED,
        );
    });

    it('should not register a account from a non-owner', async () => {
        await assert_error(
            contract.registerAccount(base_account.type, base_account.id, base_account.proxy, { from: roles.others[0] }),
            CustomErrors.ERROR_NOT_AUTHORISED,
        );
    });

    it('should edit metadata', async () => {
        const meta_key = "TEST_METADATA";
        const meta_value = "FVALUE";

        await assert_error(
            contract.editAccountMetadata(base_account.type, base_account.id, meta_key, meta_value, { from: roles.others[0] }),
            CustomErrors.ERROR_NOT_AUTHORISED,
        );

        await contract.editAccountMetadata(base_account.type, base_account.id, meta_key, meta_value, { from: roles.owner });
        assert.equal(await contract.accountGetMetadata(base_account.type, base_account.id, meta_key), meta_value, "Failed to set metadata");
    });

    it('should register a account from an agency owner', async () => {
        const agency_1 = {
            id: 'ag_1',
            name: 'Agecy 1',
            owner: roles.others[0],
            admin: roles.others[1],
            ledger: (await BuildingBlocksV2.new({ from: roles.others[0] })),
        };
        await agency_1.ledger.addAuthorised(agency_1.admin, { from: agency_1.owner });
        const agency_2 = {
            id: 'ag_2',
            name: 'Agecy 2',
            owner: roles.others[1],
            admin: roles.others[2],
            ledger: (await BuildingBlocksV2.new({ from: roles.others[1] })),
        };
        await agency_2.ledger.addAuthorised(agency_2.admin, { from: agency_2.owner });

        // Register 2 new agencies with 2 new owners, so there are now 3 agencies
        await contract.registerAgency(agency_1.id, agency_1.ledger.address, agency_1.name, { from: roles.owner });
        await contract.registerAgency(agency_2.id, agency_2.ledger.address, agency_2.name, { from: roles.owner });

        // Register a new Account from the last owner's address
        const account_id = 'test-mul';
        const tx = await contract.registerAccount(base_account.type, account_id, base_account.proxy, { from: agency_2.admin });
        assert(contains_event(tx, 'AccountRegistered'), "Failed to register new account.");
    });
});
