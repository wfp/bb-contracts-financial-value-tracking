import { get_roles, assert_error } from "./utils";
import { AgencyRegistryInstance } from "../types/truffle-contracts";
import CustomErrors from "../types/custom_errors";

const World = artifacts.require("World");
const BuildingBlocksV2 = artifacts.require("BuildingBlocksV2");

interface Agency {
    id: string;
    name: string;
    ledger: string;
    owner: string;
    admin: string;
}

contract('AgencyRegistry', (accounts) => {
    const roles = get_roles(accounts);

    let contract: AgencyRegistryInstance;
    let base_agency: Agency;

    before(async () => {
        contract = (await World.deployed()) as unknown as AgencyRegistryInstance;

        const building_blocks = await BuildingBlocksV2.deployed();

        base_agency = {
            id: 'wfp',
            name: 'World Food Program',
            ledger: building_blocks.address,
            owner: roles.owner,
            admin: roles.authorised[0],
        };

        await contract.registerAgency(base_agency.id, base_agency.ledger, base_agency.name, { from: roles.owner });
    });

    it('should register an agency', async () => {
        const sender = roles.owner;

        const id = 'unw';
        const ledger = base_agency.ledger;
        const name = 'UN Women';

        const prev_count = (await contract.agencyLen()).toNumber();
        await contract.registerAgency(id, ledger, name, { from: sender });
        const count = (await contract.agencyLen()).toNumber();

        assert.equal(count - prev_count, 1, "Failed to register the agency.");

        const result = await contract.agencyGet(id);
        const [ ledger_r, name_r ] = [ result[0], result[1] ];
        assert.equal(ledger_r, ledger, "Failed to register the agency.");
        assert.equal(name_r, name, "Failed to register the agency.");

        assert.equal(await contract.agencyAt(count - 1), id, "Invalid ID at last position.");
    });

    it('should edit an agency', async () => {
        const next_ledger = '0x' + '1'.repeat(40);
        await assert_error(
            contract.editAgency(base_agency.id, next_ledger, base_agency.name, { from: roles.others[2] }),
            CustomErrors.ERROR_NOT_AUTHORISED,
        );

        await contract.editAgency(base_agency.id, next_ledger, base_agency.name, { from: base_agency.admin });

        const ledger_r = (await contract.agencyGet(base_agency.id))[0];
        assert.equal(ledger_r, next_ledger, "Failed to edit the agency.");

        // Revert to original
        await contract.editAgency(base_agency.id, base_agency.ledger, base_agency.name, { from: roles.owner });
    });

    it('should edit an agency as the owner', async () => {
        const next_ledger = '0x' + '1'.repeat(40);

        await contract.editAgency(base_agency.id, next_ledger, base_agency.name, { from: roles.owner });

        const ledger_r = (await contract.agencyGet(base_agency.id))[0];
        assert.equal(ledger_r, next_ledger, "Failed to edit the agency.");

        // Revert to original
        await contract.editAgency(base_agency.id, base_agency.ledger, base_agency.name, { from: roles.owner });
    });

    it('should unregister an agency', async () => {
        const other_owner = roles.others[2];
        await assert_error(
            contract.unregisterAgency(base_agency.id, { from: other_owner }),
            CustomErrors.ERROR_NOT_AUTHORISED,
        );

        const prev_count = (await contract.agencyLen()).toNumber();
        await contract.unregisterAgency(base_agency.id, { from: base_agency.admin });
        const count = (await contract.agencyLen()).toNumber();

        assert.equal(prev_count - count, 1, "Failed to unregister the token.");

        // Revert to original state
        await contract.registerAgency(base_agency.id, base_agency.ledger, base_agency.name, { from: roles.owner });
    });

    it('should not register the same agency twice', async () => {
        await assert_error(
            contract.registerAgency(base_agency.id, base_agency.ledger, base_agency.name, { from: roles.owner }),
            CustomErrors.ERROR_ALREADY_REGISTERED,
        );
    });

    it('should fail to unregister a non-existing agency', async () => {
        const id = 'foo';
        await assert_error(
            contract.unregisterAgency(id, { from: roles.owner }),
            CustomErrors.ERROR_NOT_ACTIVE,
        );
    });

    it('should edit an agency from the agency owner', async () => {
        const next_ledger = '0x' + '1'.repeat(40);
        const next_owner = roles.others[2];

        await contract.transferOwnership(next_owner, { from: roles.owner });

        await contract.editAgency(base_agency.id, next_ledger, base_agency.name, { from: base_agency.admin });

        const ledger_r = (await contract.agencyGet(base_agency.id))[0];
        assert.equal(ledger_r, next_ledger, "Failed to edit the agency.");

        // Revert to original
        await contract.editAgency(base_agency.id, base_agency.ledger, base_agency.name, { from: next_owner });
        await contract.transferOwnership(roles.owner, { from: next_owner });
    });
});
