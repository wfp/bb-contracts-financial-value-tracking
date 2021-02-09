import { contains_event, generate_tx_id, get_roles, assert_error } from "./utils";
import Web3 from "web3";

import { BeneficiaryProxyInstance, BuildingBlocksV2Instance } from "../types/truffle-contracts";
import CustomErrors from "../types/custom_errors";

const BeneficiaryProxy = artifacts.require("BeneficiaryProxy");
const BuildingBlocksV2 = artifacts.require("BuildingBlocksV2");

declare let web3: Web3;

contract('BeneficiaryProxy', (accounts) => {
    const roles = get_roles(accounts);
    const authorized_sender = roles.others[0];

    let contract: BeneficiaryProxyInstance;
    let building_blocks: BuildingBlocksV2Instance;

    before(async () => {
        contract = await BeneficiaryProxy.new();
        building_blocks = await BuildingBlocksV2.deployed();

        // await building_blocks.addAuthorised(roles.owner, { from: roles.owner });
        // await building_blocks.addVendor(roles.vendors[0], { from: roles.owner });

        const tx = await contract.authorize(building_blocks.address, authorized_sender, { from: roles.owner });
        assert(contains_event(tx, 'Authorized'), "Authorized event should have been emitted.");
    });

    const get_clusters = async (account: string, type: string) => {
        const clusters_len = (await building_blocks.countAccountClusters(account, type)).toNumber();
        const results = await building_blocks.getAccountClusters(account, type, 0, clusters_len);
        const cluster_ids = results[0];
        const cluster_indexes = cluster_ids.map((_, i) => i);
        return { cluster_ids, cluster_indexes };
    };

    const admin = async (beneficiary: string, value: number, type: string, valid_from: number, valid_until: number) => {
        const c_id = generate_tx_id(web3);
        const meta = "0x0";
        const version = await building_blocks.getAccountVersion(beneficiary);
        const { cluster_ids, cluster_indexes } = await get_clusters(beneficiary, type);
        await building_blocks.resetClusters(beneficiary, version, type, cluster_ids, cluster_indexes, { from: roles.owner });
        await building_blocks.topUp([ beneficiary ], [ value ], type, valid_from, valid_until, c_id, meta, { from: roles.owner });
        return c_id;
    };

    it('should have authorized the sender', async () => {
        const is_auth = await contract.isAuthorized(building_blocks.address, authorized_sender);
        assert(is_auth, "Failed to authorize the account.");

        const count = (await contract.authorizedCount(building_blocks.address)).toNumber();
        assert.isAbove(count, 0, "Failed to add account to authorized list.");

        const account = await contract.authorizedAt(building_blocks.address, 0);
        assert.equal(account, authorized_sender, "Failed to authorize the account.");
    });

    it('should not have authorized other accounts', async () => {
        const is_auth = await contract.isAuthorized(building_blocks.address, roles.others[2]);
        assert(!is_auth, "Wrongly authorized the account.");
    });

    it('should not authorize an account twice', async () => {
        const tx = await contract.authorize(building_blocks.address, authorized_sender, { from: roles.owner });
        assert(!contains_event(tx, 'Authorized'), "Account should not have been authorized twice.");
    });

    it('should not authorize sent from a non-owner account', async () => {
        const sender = roles.others[2];
        await assert_error(
            contract.authorize(building_blocks.address, authorized_sender, { from: sender }),
            CustomErrors.ERROR_NOT_ADMIN,
        );
    });

    it('should revoke accounts', async () => {
        const other = roles.others[2];

        await contract.authorize(building_blocks.address, other, { from: roles.owner });

        {
            const tx = await contract.revoke(building_blocks.address, other, { from: roles.owner });
            assert(contains_event(tx, 'Revoked'), "Account should have been revoked.");
        }
        {
            const tx = await contract.revoke(building_blocks.address, authorized_sender, { from: roles.owner });
            assert(contains_event(tx, 'Revoked'), "Account should have been revoked.");
        }

        await contract.authorize(building_blocks.address, authorized_sender, { from: roles.owner });
    });

    it('should not revoke inactive accounts', async () => {
        const tx = await contract.revoke(building_blocks.address, roles.others[2], { from: roles.owner });
        assert(!contains_event(tx, 'Revoked'), "Account should not have been revoked.");
    });

    it('should not spend balance from an unauthorized sender', async () => {
        const sender = roles.others[2];
        const account_version = 0;

        const vendor = roles.vendors[0];
        const amount = 10;
        const token = 'food';

        const tx_id = generate_tx_id(web3);
        const { cluster_ids } = await get_clusters(sender, token);
        await assert_error(
            contract.spendBalance(building_blocks.address, vendor, amount, token, tx_id, cluster_ids, account_version, { from: sender }),
            CustomErrors.ERROR_NOT_AUTHORISED,
        );
    });

    it('should spend balance', async () => {
        const vendor = roles.vendors[0];
        const amount = 10;
        const token = 'food';
        const now = (await building_blocks.getTime()).toNumber();

        const prev_vendor_balance = await building_blocks.getBalance(vendor, token);

        // Increase the account's balance
        await admin(contract.address, amount, token, now - 50, now + 50);
        assert.equal(
            (await building_blocks.getValidBalance(contract.address, token)).toNumber(),
            amount,
            "Invalid balance."
        );

        const tx_id = generate_tx_id(web3);
        const account_version = 0;
        const { cluster_ids } = await get_clusters(contract.address, token);
        await contract.spendBalance(building_blocks.address, vendor, amount, token, tx_id, cluster_ids, account_version, { from: authorized_sender });
        assert.equal(
            (await building_blocks.getValidBalance(contract.address, token)).toNumber(),
            0,
            "Invalid balance."
        );
        assert.equal(
            (await building_blocks.getBalance(vendor, token))
                .sub(prev_vendor_balance)
                .toNumber(),
            amount,
            "Invalid balance."
        );
    });

    it('should reclaim balance', async () => {
        const amount = 10;
        const token = 'food';
        const now = (await building_blocks.getTime()).toNumber();

        // Increase the account's balance
        await admin(contract.address, amount, token, now - 50, now + 50);
        assert.equal(
            (await building_blocks.getValidBalance(contract.address, token)).toNumber(),
            amount,
            "Invalid balance."
        );

        const tx_id = generate_tx_id(web3);
        const account_version = 0;
        const { cluster_ids } = await get_clusters(contract.address, token);
        await contract.reclaim(building_blocks.address, amount, token, tx_id, cluster_ids, account_version, { from: authorized_sender });
        assert.equal(
            (await building_blocks.getValidBalance(contract.address, token)).toNumber(),
            0,
            "Failed to reclaim."
        );
    });
});
