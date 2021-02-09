pragma solidity ^0.6.1;
pragma experimental ABIEncoderV2;

import "./BuildingBlocksV2.sol";


contract BuildingBlocksV2_ETest is BuildingBlocksV2 {
    struct Tx {
        address sender;
        address recipient;
        bytes32 id;
    }

    address constant ECHIDNA_CALLER = 0x00a329C0648769a73afAC7F9381e08fb43DBEA70;
    string constant TOKEN_ID = "FOOD";

    bytes32[] CLUSTER_IDS;
    Tx[] TXS;


    address[] BENEFS;
    address[] VENDORS;

    constructor() BuildingBlocksV2() public {
        // Fill the cluster IDs
        CLUSTER_IDS.push(0xcafecafecafecafecafecafecafecafecafecafecafecafecafecafecafecaf0);
        CLUSTER_IDS.push(0xcafecafecafecafecafecafecafecafecafecafecafecafecafecafecafecaf1);

        BENEFS.push(0x00A329C0648769a73aFAc7F9381E08fB43DbeA50);
        BENEFS.push(0x00A329C0648769A73aFaC7F9381e08Fb43dBea51);
        // BENEFS.push(0x00a329c0648769a73aFAc7F9381E08FB43DbeA52);
        // BENEFS.push(0x00a329C0648769a73afAc7F9381e08fB43DBea53);
        // BENEFS.push(0x00a329C0648769a73afaC7F9381E08fB43dBEA54);
        // BENEFS.push(0x00A329c0648769a73afAC7f9381E08fb43DbEA55);
        // BENEFS.push(0x00A329c0648769a73afac7f9381E08Fb43dBeA56);
        // BENEFS.push(0x00a329c0648769A73Afac7f9381e08fB43DBea57);

        VENDORS.push(0x00a329C0648769a73AFaC7f9381E08Fb43dBeA60);
        VENDORS.push(0x00a329C0648769a73AfAC7f9381E08Fb43dBEa61);
        // VENDORS.push(0x00A329C0648769A73AFAc7F9381e08fB43dbEA62);
        // VENDORS.push(0x00A329c0648769a73afAC7F9381e08fB43DBEa63);
        // VENDORS.push(0x00a329C0648769A73afAC7f9381E08Fb43Dbea64);
        // VENDORS.push(0x00A329C0648769a73afac7f9381E08Fb43dbeA65);
        // VENDORS.push(0x00a329C0648769a73AfaC7F9381E08fB43dbea66);
        // VENDORS.push(0x00a329C0648769a73AfAc7F9381e08fb43DbEa67);

        for (uint i = 0; i < VENDORS.length; i += 1) {
            addVendor(VENDORS[i]);
        }

        _owner = ECHIDNA_CALLER;
    }

    uint topUpCounts = 0;

    function e_topUp() public {
        uint128 value = 2;
        uint128 valid_from = uint128(getTime()) - 1e3;
        uint128 valid_until = uint128(getTime()) + 1e6;
        bytes memory metadata = "";

        uint128[] memory amounts = new uint128[](BENEFS.length);
        for (uint j = 0; j < BENEFS.length; j += 1) {
            amounts[j] = value;
        }

        for (uint i = 0; i < CLUSTER_IDS.length * 2; i += 1) {
            topUp(
                BENEFS,
                amounts,
                TOKEN_ID,
                valid_from,
                valid_until,
                CLUSTER_IDS[i / 2],
                metadata
            );
        }

        topUpCounts += 1;
    }

    bool spentNonValidBalance = false;
    function e_spend(uint8 vendorIdx, bytes32 txId, uint128 i_amount) public {
    // function e_spend(uint8 vendorIdx, bytes32 txId) public {
        uint prevValidAmount = getValidBalance(msg.sender, TOKEN_ID);
        // Values between 0% and 200% of total valid amount
        // uint128 amount = i_amount % (uint128(prevValidAmount) * 2);
        uint128 amount = i_amount % (uint128(prevValidAmount) * 1 + 1);
        address vendor = VENDORS[vendorIdx % VENDORS.length];
        spendBalance(
            vendor,
            amount,
            TOKEN_ID,
            txId,
            CLUSTER_IDS,
            0
        );
        uint nextValidAmount = getValidBalance(msg.sender, TOKEN_ID);

        if (prevValidAmount - nextValidAmount != amount) {
            spentNonValidBalance = true;
        }

        TXS.push(Tx({
            sender: msg.sender,
            recipient: vendor,
            id: txId
        }));
    }

    function e_reclaim(uint8 clusterIdx, bytes32 txId, uint128 amount) public {
        bytes32[] memory cluster_ids = new bytes32[](1);
        cluster_ids[0] = CLUSTER_IDS[clusterIdx % CLUSTER_IDS.length];

        reclaim(
            amount,
            TOKEN_ID,
            txId,
            cluster_ids,
            0
        );

        TXS.push(Tx({
            sender: msg.sender,
            recipient: address(0x0),
            id: txId
        }));
    }

    // bool called = false;
    // function echidna_test() public view returns(bool) {
    //     return !called;
    // }

    function e_merge(
        uint8 accountIdx,
        bool isAccountVendor,
        uint8 clusterIdx,
        uint8 token_index_0,
        uint8 token_index_1
    ) public {
        address account = isAccountVendor
            ? VENDORS[accountIdx % VENDORS.length]
            : BENEFS[accountIdx % BENEFS.length];
        bytes32 cluster_id = CLUSTER_IDS[clusterIdx % CLUSTER_IDS.length];

        uint[] memory tokens_indexes = new uint[](2);
        bytes32[] memory tokens_tx_id = new bytes32[](2);

        tokens_indexes[0] = uint(token_index_0);
        tokens_indexes[1] = uint(token_index_1);

        tokens_tx_id[0] = _accounts[account]
            .tokens[TOKEN_ID]
            .clusters[cluster_id]
            .tokens[token_index_0].tx_id;
        tokens_tx_id[1] = _accounts[account]
            .tokens[TOKEN_ID]
            .clusters[cluster_id]
            .tokens[token_index_1].tx_id;

        mergeTokens(
            account,
            0,
            TOKEN_ID,
            cluster_id,
            blockhash(block.number),
            tokens_indexes,
            tokens_tx_id
        );

        // called = true;
    }

    function e_adjustUp(uint8 benefIdx, uint8 vendorIdx, uint32 txIdIdx, uint128 amount) public {
        e_adjust(benefIdx, vendorIdx, txIdIdx, amount, true);
    }

    function e_adjustDown(uint8 benefIdx, uint8 vendorIdx, uint32 txIdIdx, uint128 amount) public {
        e_adjust(benefIdx, vendorIdx, txIdIdx, amount, false);
    }

    function e_adjust(uint8 benefIdx, uint8 vendorIdx, uint32 txIdIdx, uint128 amount, bool adjusingtUp) internal {
        // Ensures owner is calling
        // assert(msg.sender == _owner);

        address original_sender = BENEFS[benefIdx % BENEFS.length];
        address original_recipient = VENDORS[vendorIdx % VENDORS.length];
        Tx storage selected_tx = TXS[txIdIdx % TXS.length];

        assert(original_sender == selected_tx.sender);
        assert(original_recipient == selected_tx.recipient);

        bytes32[] memory cluster_ids = new bytes32[](1);
        uint[] memory token_indexes = new uint[](1);

        TokensLib.Tokens storage all_tokens = _accounts[original_recipient].tokens[TOKEN_ID];
        for (uint clusterIdx = 0; clusterIdx < all_tokens.cluster_ids.length; clusterIdx += 1) {
            bytes32 clusterId = all_tokens.cluster_ids[clusterIdx];
            TokensLib.Token[] storage tokens = all_tokens.clusters[clusterId].tokens;

            for (uint tokenIdx = 0; tokenIdx < tokens.length; tokenIdx += 1) {
                if (tokens[tokenIdx].tx_id == selected_tx.id) {
                    cluster_ids[0] = clusterId;
                    token_indexes[0] = tokenIdx;
                    clusterIdx = all_tokens.cluster_ids.length;
                    break;
                }
            }
        }

        TokensLib.AdjustmentLookup memory lookup = TokensLib.AdjustmentLookup({
            cluster_ids: cluster_ids,
            token_indexes: token_indexes
        });

        if (adjusingtUp) {
            adjustUp(
                original_sender,
                original_recipient,
                amount,
                TOKEN_ID,
                selected_tx.id,
                lookup
            );
        } else {
            adjustDown(
                original_sender,
                original_recipient,
                amount,
                TOKEN_ID,
                selected_tx.id,
                lookup
            );
        }
    }

    function e_clean(uint8 accountIdx, uint8 clusterIdx, bool forVendor, bool check_validity) public {
        bytes32[] memory cluster_ids = new bytes32[](1);
        cluster_ids[0] = CLUSTER_IDS[clusterIdx % CLUSTER_IDS.length];
        address account = forVendor
            ? VENDORS[accountIdx % VENDORS.length]
            : BENEFS[accountIdx % BENEFS.length];

        uint tokens_len = countAccountTokens(account, TOKEN_ID, cluster_ids[0]);
        uint[] memory cluster_indexes = new uint[](tokens_len);

        for (uint i = 0; i < tokens_len; i += 1) {
            cluster_indexes[i] = i;
        }

        cleanClusters(
            account,
            0,
            TOKEN_ID,
            cluster_ids,
            cluster_indexes,
            check_validity
        );
    }

    function e_reset(uint8 accountIdx, uint8 clusterIdx, bool forVendor) public {
        bytes32[] memory cluster_ids = new bytes32[](1);
        cluster_ids[0] = CLUSTER_IDS[clusterIdx % CLUSTER_IDS.length];
        address account = forVendor
            ? VENDORS[accountIdx % VENDORS.length]
            : BENEFS[accountIdx % BENEFS.length];

        uint tokens_len = countAccountTokens(account, TOKEN_ID, cluster_ids[0]);
        uint[] memory cluster_indexes = new uint[](tokens_len);

        for (uint i = 0; i < tokens_len; i += 1) {
            cluster_indexes[i] = i;
        }

        resetClusters(
            account,
            0,
            TOKEN_ID,
            cluster_ids,
            cluster_indexes
        );
    }

    /// Ensures that accounting is matching
    function echidna_check_accounting() public view returns(bool) {
        uint total_back = _accounting[TOKEN_ID].total_reclaimed +
            _accounting[TOKEN_ID].total_cleaned +
            _accounting[TOKEN_ID].total_reset;

        uint balance = 0;
        for (uint i = 0; i < BENEFS.length; i += 1) {
            balance += getBalance(BENEFS[i], TOKEN_ID);
        }
        for (uint i = 0; i < VENDORS.length; i += 1) {
            balance += getBalance(VENDORS[i], TOKEN_ID);
        }

        return _accounting[TOKEN_ID].total_minted == total_back + balance;
    }

    /// Ensures that benef cannot have more than what has been toped-up
    function echidna_check_benef_balances() public view returns(bool) {
        uint totTopUp = 100 * CLUSTER_IDS.length * 2 * topUpCounts;
        for (uint i = 0; i < BENEFS.length; i += 1) {
            if (getBalance(BENEFS[i], TOKEN_ID) > totTopUp) {
                return false;
            }
        }
        return true;
    }

    /// Ensures that vendors cannot receive more than what has been minted
    function echidna_check_vendor_balances() public view returns(bool) {
        uint totMinted = _accounting[TOKEN_ID].total_minted;
        uint totBal = 0;
        for (uint i = 0; i < VENDORS.length; i += 1) {
            totBal += getBalance(VENDORS[i], TOKEN_ID);
        }
        // return totBal <= totMinted;
        return totBal < totMinted || totMinted == 0;
    }

    /// Ensures that only valid balance is spent
    function echidna_check_valid_spend() public view returns(bool) {
        return !spentNonValidBalance;
    }
}
