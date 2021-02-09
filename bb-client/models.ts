import { DbType } from "./db";

export interface BuildingBlocksToken extends Record<string, DbType> {
    // Index of the token in its cluster
    cluster_index: number;
    // ID of the token's cluster
    cluster_id: string;
    // The transaction ID
    tx_id: string;
    // The current balance of the token
    balance: number;
}

export interface BuildingBlocksAccountCluster extends Record<string, DbType> {
    // Index of the account's cluster
    index: number;
    // ID of the cluster
    id: string;
    // Total balance of the cluster
    balance: number;
    // Current version of the account's cluster
    version: number;
}

export interface BuildingBlocksCluster extends Record<string, DbType> {
    // ID of the Cluster
    id: string;
    // Valid From date as UNIX timestamp
    valid_from: number;
    // Valid Until date as UNIX timestamp
    valid_until: number;
    // Cluster's metadata
    metadata: string;
}

export interface CachedValue<T extends DbType> extends Record<string, DbType> {
    created_at: number;
    updated_at: number;
    version: number;
    value: T;
}
