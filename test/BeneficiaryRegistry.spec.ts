import { contains_event, get_roles, assert_error } from "./utils";
import { BeneficiaryRegistryInstance } from "../types/truffle-contracts";
import CustomErrors from "../types/custom_errors";

const BuildingBlocksV2 = artifacts.require("BuildingBlocksV2");
const World = artifacts.require("World");
const BeneficiaryProxy = artifacts.require("BeneficiaryProxy");

contract('BeneficiaryRegistry', (accounts) => {
    const roles = get_roles(accounts);

    let contract: BeneficiaryRegistryInstance;
    let base_benef: {
        id: string;
        proxy: string;
    };

    before(async () => {
        contract = (await World.deployed()) as unknown as BeneficiaryRegistryInstance;

        const ledger = await BuildingBlocksV2.deployed();
        const proxy = await BeneficiaryProxy.new();

        await contract.registerAgency('wfp', ledger.address, 'World Food', { from: roles.owner });

        base_benef = {
            id: 'toto',
            proxy: proxy.address,
        };
    });

    // Ensures that each tests run with exactly one beneficiary registered
    beforeEach(async () => {
        const count = (await contract.beneficiaryLen()).toNumber();
        let found = false;

        for (let i = 0; i < count; i += 1) {
            const id = await contract.beneficiaryAt(i);

            if (id !== base_benef.id) {
                await contract.unregisterBeneficiary(id, { from: roles.owner });
            } else {
                found = true;
            }
        }

        if (!found) {
            await contract.registerBeneficiary(base_benef.id, base_benef.proxy, { from: roles.owner });
        }
    });

    it('should register an beneficiary', async () => {
        const count = (await contract.beneficiaryLen()).toNumber();
        assert.equal(count, 1, "Only one Beneficiary should exist.");

        const id = await contract.beneficiaryAt(0);
        assert.equal(id, base_benef.id, "Wrong ID found for Beneficiary #0.");

        const proxy = await contract.beneficiaryGet(id);
        assert.equal(proxy, base_benef.proxy, "Wrong Proxy address found for Beneficiary #0.");
    });

    it('should edit a beneficiary', async () => {
        const new_proxy = '0x' + '1'.repeat(40);

        const tx = await contract.editBeneficiary(base_benef.id, new_proxy, { from: roles.owner });
        assert(contains_event(tx, 'BeneficiaryEdited'), "Could not find `BeneficiaryEdited` event.");

        const proxy = await contract.beneficiaryGet(base_benef.id);
        assert.equal(proxy, new_proxy, "Failed to edit Proxy for Beneficiary #0.");
    });

    it('should unregister a beneficiary', async () => {
        const tx = await contract.unregisterBeneficiary(base_benef.id, { from: roles.owner });
        assert(contains_event(tx, 'BeneficiaryUnregistered'), "Could not find `BeneficiaryUnregistered` event.");

        const count = (await contract.beneficiaryLen()).toNumber();
        assert.equal(count, 0, "Failed to unregister a beneficiary.");
    });

    it('should not edit an unknown beneficiary', async () => {
        const new_proxy = '0x' + '1'.repeat(40);
        await assert_error(
            contract.editBeneficiary('bar', new_proxy, { from: roles.owner }),
            CustomErrors.ERROR_NOT_ACTIVE,
        );
    });

    it('should not register an already active beneficiary', async () => {
        await assert_error(
            contract.registerBeneficiary(base_benef.id, base_benef.proxy, { from: roles.owner }),
            CustomErrors.ERROR_ALREADY_REGISTERED,
        );
    });

    it('should not register a beneficiary from a non-owner', async () => {
        await assert_error(
            contract.registerBeneficiary(base_benef.id, base_benef.proxy, { from: roles.others[0] }),
            CustomErrors.ERROR_NOT_AUTHORISED,
        );
    });

    it('should register a beneficiary from an agency owner', async () => {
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

        // Register a new Beneficiary from the last owner's address
        const benef_id = 'test-mul';
        const tx = await contract.registerBeneficiary(benef_id, base_benef.proxy, { from: agency_2.admin });
        assert(contains_event(tx, 'BeneficiaryRegistered'), "Failed to register new beneficiary.");
    });
});
