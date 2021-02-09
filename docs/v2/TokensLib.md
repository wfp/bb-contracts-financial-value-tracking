## `TokensLib`






### `getBalance(struct TokensLib.Tokens self, struct TokensLib.TokenGroups token_groups, struct TokensLib.TokenCheck check) → uint256 o_balance` (internal)

Get the balance of the Token Clusters with the given check



### `update_cluster_version(struct TokensLib.Tokens self, bytes32 cluster_id)` (internal)

Increases the cluster version by 1



### `increase_by(struct TokensLib.Tokens self, bytes32 cluster_id, uint256 index, uint128 amount)` (internal)

Add the given amount to the account, at the given index



### `decrease_by(struct TokensLib.Tokens self, bytes32 cluster_id, uint256 index, uint128 amount)` (internal)

Remove the given amount from the account, at the given index



### `create(struct TokensLib.Tokens self, bytes32 cluster_id) → uint256` (internal)

Create a new empty token and returns its index



### `remove_cluster(struct TokensLib.Tokens self, uint256 cluster_idx) → uint256` (internal)

Removes the cluster at the given index, and returns how much have
been removed



### `remove_token(struct TokensLib.Token[] tokens, uint256 token_idx)` (internal)

Remove the token at the given index



### `core_transfer(struct TokensLib.Tokens sender, struct TokensLib.Tokens recipient, struct TokensLib.TransferOptions transfer_options, bytes32 cluster_id, uint128 amount, uint256 sender_cluster_idx, uint256 recipient_cluster_idx)` (internal)

Transfer the specified amount from the sender
to the recipient, at the specific index



### `cluster_transfer(struct TokensLib.Tokens sender, struct TokensLib.Tokens recipient, struct TokensLib.TransferOptions transfer_options, bytes32 cluster_id)` (internal)

Transfer the required amount from the sender to the recipient, from the
given cluster ID



### `append(struct TokensLib.Tokens self, bytes32 cluster_id, struct TokensLib.Token token)` (internal)

Append a Token Cluster to the list
The list should be ordered by increasing expiry end date



### `clean_cluster_at(struct TokensLib.Tokens self, struct TokensLib.TokenGroups token_groups, struct TokensLib.TokenCheck check, uint256 cluster_idx) → uint256` (internal)

Clean the token cluster at the given index and returns how much
have been cleaned



### `merge_tokens(struct TokensLib.Tokens self, bytes32 cluster_id, bytes32 next_tx_id, uint256[] tokens_indexes, bytes32[] tokens_tx_id) → uint128 total` (internal)

Merges all the tokens of the given cluster, setting the tx_id as asked
The token indexes list *must be* sorted!



### `partial_transfer_from(struct TokensLib.Tokens self, struct TokensLib.Tokens recipient, struct TokensLib.TokenGroups token_groups, struct TokensLib.TransferOptions transfer_options, bytes32[] cluster_ids)` (internal)

Transfer some tokens to a recipient, eventually checking for the validity
at the given time, based on the given array of ID for order



### `adjust_down(struct TokensLib.Tokens sender, struct TokensLib.Tokens recipient, struct TokensLib.TransferOptions transfer_options, struct TokensLib.AdjustmentLookup lookup)` (internal)

Reverse, if any, part of a transaction that have been
received from the given sender



### `adjust_up(struct TokensLib.Tokens sender, struct TokensLib.Tokens recipient, struct TokensLib.TokenGroups token_groups, struct TokensLib.TransferOptions transfer_options, struct TokensLib.AdjustmentLookup lookup)` (internal)

Transfer some tokens to a recipient, given that the recipient already
has a Token Cluster with the given transaction ID and that the sender
has enough funds



### `update_validity(struct TokensLib.TokenGroups self, bytes32 cluster_id, uint128 valid_from, uint128 valid_until)` (internal)

**************************************



### `is_valid(struct TokensLib.TokenGroups token_groups, struct TokensLib.TokenCheck check, bytes32 cluster_id) → bool` (internal)

Return whether a Token Cluster is valid, regarding
the given check type



### `is_expired(struct TokensLib.TokenGroups token_groups, struct TokensLib.TokenCheck check, bytes32 cluster_id) → bool` (internal)

Return whether a Token Cluster is expired




