pragma solidity ^0.6.1;
pragma experimental ABIEncoderV2;

import "../SafeMath.sol";
import "./Errors.sol";


contract TokensLib is CustomErrors {
    using SafeMath for uint;
    using SafeMath for uint128;

    /// Argument for adjustment lookup
    struct AdjustmentLookup {
        /// A list of the cluster IDs
        bytes32[] cluster_ids;
        /// A list of the indexes in the cluster
        uint[] token_indexes;
    }

    /// What should be check by interacting with the tokens
    enum TokenCheckValue {
        /// No checks will be done
        None,
        /// Validity of the tokens will be checked
        Validity
    }

    /// Represents the check with the value and current time
    struct TokenCheck {
        /// Actual value of the check (what should be checked)
        TokenCheckValue value;
        /// Current time (used mainly for testing)
        uint time;
    }

    struct TransferOptions {
        /// Value of the transfer
        uint128 value;
        /// Transaction ID
        bytes32 tx_id;
        /// Which check to perform
        TokenCheck check;
    }

    /// A TokenGroup represents a group of token clusters created
    /// via the `topupBatch` request, which share the same validity
    /// dates, as well as metadata
    struct TokenGroup {
        /// Start date of the token-group validity
        uint128 valid_from;
        /// End date of the token-group validity
        uint128 valid_until;
        /// Should be set to true when the token group
        /// is created
        bool is_valid;
        /// Optional metadata
        bytes metadata;
    }

    /// A list of all the available Token Groups
    struct TokenGroups {
        mapping (bytes32 => TokenGroup) list;
    }

    /// This represents an entry in the Tokens
    /// linked-list
    struct Token {
        bytes32 tx_id;
        uint128 balance;
    }

    struct TokenCluster {
        Token[] tokens;
        uint128 balance;
        uint128 version;
    }

    /// Tokens represent a linked-list of Token Bundle
    struct Tokens {
        mapping (bytes32 => TokenCluster) clusters;
        bytes32[] cluster_ids;
        uint128 balance;
    }

    /********************************/
    /********* VIEW METHODS *********/
    /********************************/

    /// Get the balance of the Token Clusters with the given check
    function getBalance(Tokens storage self, TokenGroups storage token_groups, TokenCheck memory check)
        internal
        view
        returns (uint o_balance)
    {
        if (check.value == TokenCheckValue.None) {
            return self.balance;
        }

        uint cluster_ids_len = self.cluster_ids.length;
        for (uint i = 0; i < cluster_ids_len; i += 1) {
            bytes32 cluster_id = self.cluster_ids[i];
            if (!is_valid(token_groups, check, cluster_id)) {
                continue;
            }
            o_balance = o_balance.add(self.clusters[cluster_id].balance);
        }
        return o_balance;
    }

    /***********************************/
    /********* PRIVATE METHODS *********/
    /***********************************/

    /// Increases the cluster version by 1
    function update_cluster_version(Tokens storage self, bytes32 cluster_id)
        internal
    {
        self.clusters[cluster_id].version = self.clusters[cluster_id].version.add128(1);
    }

    /// Add the given amount to the account, at the given index
    function increase_by(Tokens storage self, bytes32 cluster_id, uint index, uint128 amount)
        internal
    {
        TokenCluster storage cluster = self.clusters[cluster_id];
        self.balance = self.balance.add128(amount);
        cluster.balance = cluster.balance.add128(amount);
        cluster.tokens[index].balance = cluster.tokens[index].balance.add128(amount);
    }

    /// Remove the given amount from the account, at the given index
    function decrease_by(Tokens storage self, bytes32 cluster_id, uint index, uint128 amount)
        internal
    {
        TokenCluster storage cluster = self.clusters[cluster_id];
        self.balance = self.balance.sub128(amount);
        cluster.balance = cluster.balance.sub128(amount);
        cluster.tokens[index].balance = cluster.tokens[index].balance.sub128(amount);
    }

    /// Create a new empty token and returns its index
    function create(Tokens storage self, bytes32 cluster_id)
        internal
        returns (uint)
    {
        TokenCluster storage cluster = self.clusters[cluster_id];
        if (cluster.tokens.length == 0) {
            self.cluster_ids.push(cluster_id);
        }
        uint index = cluster.tokens.length;
        cluster.tokens.push(Token({
            tx_id: 0x0,
            balance: 0
        }));
        return index;
    }

    /// Removes the cluster at the given index, and returns how much have
    /// been removed
    function remove_cluster(Tokens storage self, uint cluster_idx)
        internal
        returns (uint)
    {
        bytes32 cluster_id = self.cluster_ids[cluster_idx];
        uint128 amount = self.clusters[cluster_id].balance;
        uint next_cluster_ids_len = self.cluster_ids.length.sub(1);

        // Delete the actual cluster
        delete self.clusters[cluster_id];
        // Remove the ID from the list by putting the last element at the given index
        // and deleting the last element
        self.cluster_ids[cluster_idx] = self.cluster_ids[next_cluster_ids_len];
        // Removes the last element
        self.cluster_ids.pop();
        // Update the overall balance
        self.balance = self.balance.sub128(amount);
        return amount;
    }

    /// Remove the token at the given index
    function remove_token(Token[] storage tokens, uint token_idx)
        internal
    {
        // Delete token by swapping with the last
        // token and deleting it
        tokens[token_idx] = tokens[tokens.length.sub(1)];
        // Remove the last element
        tokens.pop();
    }

    /// Transfer the specified amount from the sender
    /// to the recipient, at the specific index
    function core_transfer(
        Tokens storage sender,
        Tokens storage recipient,
        TransferOptions memory transfer_options,
        bytes32 cluster_id,
        uint128 amount,
        uint sender_cluster_idx,
        uint recipient_cluster_idx
    )
        internal
    {
        // Remove value from sender
        decrease_by(sender, cluster_id, sender_cluster_idx, amount);
        // Insert value in recipient
        increase_by(recipient, cluster_id, recipient_cluster_idx, amount);

        Token storage recipient_token = recipient.clusters[cluster_id].tokens[recipient_cluster_idx];
        if (recipient_token.tx_id != transfer_options.tx_id) {
            recipient_token.tx_id = transfer_options.tx_id;
        }

        transfer_options.value = transfer_options.value.sub128(amount);
    }

    /// Transfer the required amount from the sender to the recipient, from the
    /// given cluster ID
    function cluster_transfer(
        Tokens storage sender,
        Tokens storage recipient,
        TransferOptions memory transfer_options,
        bytes32 cluster_id
    )
        internal
    {
        Token[] storage tokens = sender.clusters[cluster_id].tokens;
        // Lazy create the recipient cluster token
        uint recipient_idx = 0;
        bool recipient_created = false;
        for (uint sender_idx = 0; sender_idx < tokens.length; sender_idx += 1) {
            uint128 to_transfer = tokens[sender_idx].balance.min128(transfer_options.value);
            if (to_transfer == 0) {
                continue;
            }
            if (!recipient_created) {
                recipient_idx = create(recipient, cluster_id);
                recipient_created = true;
            }
            core_transfer(sender, recipient, transfer_options, cluster_id, to_transfer, sender_idx, recipient_idx);

            if (transfer_options.value == 0) {
                break;
            }
        }
    }

    /**********************************/
    /********* TOKENS METHODS *********/
    /**********************************/

    /** These methods are called from the `BuildingBlocksV2` contract,
     *  and thus they should call the `update_cluster_version` method */

    /// Append a Token Cluster to the list
    /// The list should be ordered by increasing expiry end date
    function append(Tokens storage self, bytes32 cluster_id, Token memory token)
        internal
    {
        uint index = create(self, cluster_id);
        increase_by(self, cluster_id, index, token.balance);
        if (token.tx_id != 0x0) {
            self.clusters[cluster_id].tokens[index].tx_id = token.tx_id;
        }

        update_cluster_version(self, cluster_id);
    }

    /// Clean the token cluster at the given index and returns how much
    /// have been cleaned
    function clean_cluster_at(
        Tokens storage self,
        TokenGroups storage token_groups,
        TokenCheck memory check,
        uint cluster_idx
    )
        internal
        returns (uint)
    {
        bytes32 cluster_id = self.cluster_ids[cluster_idx];
        TokenCluster storage cluster = self.clusters[cluster_id];

        // Delete all the tokens if the cluster is expired,
        if (cluster.balance == 0 || is_expired(token_groups, check, cluster_id)) {
            return remove_cluster(self, cluster_idx);
        }
        // or delete all the 0-value ones
        Token[] storage tokens = cluster.tokens;
        bool removed_tokens = false;
        // Always go in reverse-order
        for (uint j = tokens.length; j > 0; j -= 1) {
            uint token_idx = j - 1;
            if (tokens[token_idx].balance == 0) {
                remove_token(tokens, token_idx);
                removed_tokens = true;
            }
        }
        if (removed_tokens) {
            update_cluster_version(self, cluster_id);
        }
        // All the deleted tokens had 0 value
        return 0;
    }

    /// Merges all the tokens of the given cluster, setting the tx_id as asked
    /// The token indexes list *must be* sorted!
    function merge_tokens(
        Tokens storage self,
        bytes32 cluster_id,
        bytes32 next_tx_id,
        uint[] memory tokens_indexes,
        bytes32[] memory tokens_tx_id
    )
        internal
        returns (uint128 total)
    {
        TokenCluster storage cluster = self.clusters[cluster_id];
        // Merge requires at least 2 tokens
        require(tokens_indexes.length > 1, CustomErrors.ERROR_INVALID_ARRAY_LENGTH);
        // The length of indexes and tx IDs should be the same
        require(tokens_indexes.length == tokens_tx_id.length, CustomErrors.ERROR_MIXED_ARRAY_LENGTHS);

        uint tokens_len = cluster.tokens.length;
        /// Start at the end to remove the tokens while iterating
        for (uint r_i = tokens_indexes.length; r_i > 0; r_i -= 1) {
            uint i = r_i - 1;
            uint token_idx = tokens_indexes[i];
            bytes32 token_tx_id = tokens_tx_id[i];
            // Verify that the given token index is valid
            require(token_idx < tokens_len, CustomErrors.ERROR_INVALID_ARRAY_INDEX);
            Token storage token = cluster.tokens[token_idx];
            // Make sure the tx_ids matches
            require(token.tx_id == token_tx_id, CustomErrors.ERROR_INVALID_TX_ID);
            total = total.add128(token.balance);
            // Remove all the tokens except the first one
            if (i > 0) {
                // Ensure that the indexes are sorted
                require(token_idx > tokens_indexes[i - 1], CustomErrors.ERROR_UNSORTED_ARRAY);
                remove_token(cluster.tokens, token_idx);
            }
        }
        // Update the first token's balance to the total
        cluster.tokens[tokens_indexes[0]].balance = total;
        cluster.tokens[tokens_indexes[0]].tx_id = next_tx_id;
        update_cluster_version(self, cluster_id);
    }

    /// Transfer some tokens to a recipient, eventually checking for the validity
    /// at the given time, based on the given array of ID for order
    function partial_transfer_from(
        Tokens storage self,
        Tokens storage recipient,
        TokenGroups storage token_groups,
        TransferOptions memory transfer_options,
        bytes32[] memory cluster_ids
    )
        internal
    {
        for (uint i = 0; i < cluster_ids.length; i += 1) {
            bytes32 cluster_id = cluster_ids[i];
            if (!is_valid(token_groups, transfer_options.check, cluster_id)) {
                continue;
            }
            cluster_transfer(
                self,
                recipient,
                transfer_options,
                cluster_id
            );
            update_cluster_version(self, cluster_id);
            update_cluster_version(recipient, cluster_id);
            if (transfer_options.value == 0) {
                break;
            }
        }
    }

    /// Reverse, if any, part of a transaction that have been
    /// received from the given sender
    function adjust_down(
        Tokens storage sender,
        Tokens storage recipient,
        TransferOptions memory transfer_options,
        AdjustmentLookup memory lookup
    )
        internal
    {
        require(lookup.cluster_ids.length == lookup.token_indexes.length, CustomErrors.ERROR_MIXED_ARRAY_LENGTHS);

        bytes32 tx_id = transfer_options.tx_id;
        for (uint i = 0; i < lookup.cluster_ids.length; i += 1) {
            bytes32 cluster_id = lookup.cluster_ids[i];
            uint token_idx = lookup.token_indexes[i];
            Token[] storage tokens = recipient.clusters[cluster_id].tokens;

            require(
                tokens[token_idx].tx_id == tx_id,
                CustomErrors.ERROR_INVALID_CLUSTER
            );

            // Take `min(sender_token.balance, transfer.value)`
            uint128 to_transfer = tokens[token_idx].balance.min128(transfer_options.value);
            if (to_transfer == 0) {
                continue;
            }

            uint sender_cluster_idx = create(sender, cluster_id);
            core_transfer(
                recipient,
                sender,
                transfer_options,
                cluster_id,
                to_transfer,
                token_idx,
                sender_cluster_idx
            );
            update_cluster_version(recipient, cluster_id);
            update_cluster_version(sender, cluster_id);

            if (transfer_options.value == 0) {
                break;
            }
        }
    }

    /// Transfer some tokens to a recipient, given that the recipient already
    /// has a Token Cluster with the given transaction ID and that the sender
    /// has enough funds
    function adjust_up(
        Tokens storage sender,
        Tokens storage recipient,
        TokenGroups storage token_groups,
        TransferOptions memory transfer_options,
        AdjustmentLookup memory lookup
    )
        internal
    {
        require(lookup.cluster_ids.length == lookup.token_indexes.length, CustomErrors.ERROR_MIXED_ARRAY_LENGTHS);

        bytes32 tx_id = transfer_options.tx_id;
        for (uint i = 0; i < lookup.cluster_ids.length; i += 1) {
            bytes32 cluster_id = lookup.cluster_ids[i];
            uint recipient_idx = lookup.token_indexes[i];
            Token[] storage recipient_tokens = recipient.clusters[cluster_id].tokens;

            // Ensure that the given Token location matches the transaction ID
            require(
                recipient_tokens[recipient_idx].tx_id == tx_id,
                CustomErrors.ERROR_INVALID_CLUSTER
            );

            // Skip this cluster if it's empty
            if (sender.clusters[cluster_id].balance == 0) {
                continue;
            }

            Token[] storage sender_tokens = sender.clusters[cluster_id].tokens;
            for (uint sender_idx = 0; sender_idx < sender_tokens.length; sender_idx += 1) {
                uint128 to_transfer = sender_tokens[sender_idx].balance.min128(transfer_options.value);
                if (to_transfer == 0) {
                    continue;
                }

                core_transfer(
                    sender,
                    recipient,
                    transfer_options,
                    cluster_id,
                    to_transfer,
                    sender_idx,
                    recipient_idx
                );

                update_cluster_version(sender, cluster_id);
                update_cluster_version(recipient, cluster_id);

                if (transfer_options.value == 0) {
                    return;
                }
            }
        }

        if (transfer_options.value > 0) {
            partial_transfer_from(
                sender,
                recipient,
                token_groups,
                transfer_options,
                sender.cluster_ids
            );
        }
    }

    /*****************************************/
    /********* TOKEN_CLUSTER METHODS *********/
    /*****************************************/

    function update_validity(
        TokenGroups storage self,
        bytes32 cluster_id,
        uint128 valid_from,
        uint128 valid_until
    )
        internal
    {
        // Check the token group validity
        require(self.list[cluster_id].is_valid, CustomErrors.ERROR_INVALID_CLUSTER);

        self.list[cluster_id].valid_from = valid_from;
        self.list[cluster_id].valid_until = valid_until;
    }

    /// Return whether a Token Cluster is valid, regarding
    /// the given check type
    function is_valid(
        TokenGroups storage token_groups,
        TokenCheck memory check,
        bytes32 cluster_id
    )
        internal
        view
        returns (bool)
    {
        /// Validity should not be taken into account
        if (check.value == TokenCheckValue.None) return true;

        uint time = check.time;
        TokenGroup storage token_group = token_groups.list[cluster_id];

        bool tg_is_valid = token_group.is_valid;
        uint tg_valid_until = token_group.valid_until;
        uint tg_valid_from = token_group.valid_from;

        return tg_is_valid && tg_valid_from <= time && time <= tg_valid_until;
    }

    /// Return whether a Token Cluster is expired
    function is_expired(
        TokenGroups storage token_groups,
        TokenCheck memory check,
        bytes32 cluster_id
    )
        internal
        view
        returns (bool)
    {
        /// Validity should not be taken into account
        if (check.value == TokenCheckValue.None) return false;

        uint time = check.time;
        TokenGroup storage token_group = token_groups.list[cluster_id];

        bool tg_is_valid = token_group.is_valid;
        uint tg_valid_until = token_group.valid_until;

        return !tg_is_valid || time > tg_valid_until;
    }
}
