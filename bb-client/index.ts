import Web3 from "web3";
import { AbiItem } from "web3-utils/types";

import { BuildingBlocksV2 } from "../types/web3-v1-contracts/BuildingBlocksV2";
import { async_batch } from "./utils";
import { DbType, IBuildingBlocksDb, MemoryDb } from "./db";
import { BuildingBlocksToken, BuildingBlocksAccountCluster, BuildingBlocksCluster, CachedValue } from "./models";
import { BeneficiaryProxy } from "../types/web3-v1-contracts/BeneficiaryProxy";
import { World } from "../types/web3-v1-contracts/World";

import { abi as BB_CONTRACT_ABI } from "../build/contracts/BuildingBlocksV2.json";
import { abi as BENEF_PROXY_CONTRACT_ABI } from "../build/contracts/BeneficiaryProxy.json";
import { abi as WORLD_CONTRACT_ABI } from "../build/contracts/World.json";

const BATCH_SIZE = 15;
const DB_CACHE_VERSION = 1;

export * from "./utils";

export interface BuildingBlocksClientConfig {
    building_blocks_address: string;
    world_contract_address: string;
    web3: Web3;
}

export interface VersionedValue<T> {
    value: T;
    version: number;
}

export class BuildingBlocksClient {
    private bb_contract: BuildingBlocksV2;
    private world_contract: World;

    private db: IBuildingBlocksDb;
    private web3: Web3;

    constructor(config: BuildingBlocksClientConfig, db: IBuildingBlocksDb) {
        this.bb_contract = new config.web3.eth.Contract(
            BB_CONTRACT_ABI as AbiItem[],
            config.building_blocks_address,
        ) as unknown as BuildingBlocksV2;
        this.world_contract = new config.web3.eth.Contract(
            WORLD_CONTRACT_ABI as AbiItem[],
            config.world_contract_address,
        ) as unknown as World;

        this.db = db;
        this.web3 = config.web3;
    }

    static new_with_memorydb(config: BuildingBlocksClientConfig) {
        const db = new MemoryDb();
        return new BuildingBlocksClient(config, db);
    }

    private get base_key() {
        return `bb-cache/v${DB_CACHE_VERSION}/contract/${this.bb_contract.options.address}`;
    }

    public get_db() {
        return this.db;
    }

    /**
     * Try to get the data from cache, matching the version returned by the
     * `fetch_version` function.
     */
    private async maybe_from_cache<T extends DbType>(
        db_key: string,
        fetch_data: () => Promise<T>,
        fetch_version: () => Promise<number>
    ): Promise<VersionedValue<T>> {
        type CachedType = CachedValue<T>;

        const init_version = await fetch_version();
        {
            const cached_value = await this.db.get<CachedType>(db_key);

            if (cached_value && (cached_value.version === init_version)) {
                cached_value.updated_at = Date.now();
                await this.db.set<CachedType>(db_key, cached_value);
                return {
                    value: cached_value.value,
                    version: cached_value.version,
                };
            }
        }

        const data = await fetch_data();
        const curr_version = await fetch_version();

        // If it has been updated, fetch again
        if (curr_version !== init_version) {
            // console.warn("Version updated while fetching");
            return this.maybe_from_cache(db_key, fetch_data, fetch_version);
        }

        const cached_value = {
            created_at: Date.now(),
            updated_at: Date.now(),
            version: curr_version,
            value: data,
        };

        await this.db.set<CachedType>(db_key, cached_value);
        return {
            value: data,
            version: curr_version,
        };
    }

    /**
     * Fetch the clusters with the given IDs
     */
    public async get_clusters(raw_cluster_ids: string[]): Promise<Map<string, BuildingBlocksCluster>> {
        type CachedCluster = CachedValue<BuildingBlocksCluster>;
        // Make the `cluster_ids` array unique
        const cluster_ids = [...new Set(raw_cluster_ids).values()];

        const get_db_key = (cluster_id: string) => `${this.base_key}/clusters/${cluster_id}`;
        const clusters_map: Map<string, BuildingBlocksCluster> = new Map();
        const miss_cluster_ids: string[] = [];

        // Try to first find cluster in DB
        for (const cluster_id of cluster_ids) {
            const data = await this.db.get<CachedCluster>(get_db_key(cluster_id));
            if (data) {
                clusters_map.set(cluster_id, data.value);
            } else {
                miss_cluster_ids.push(cluster_id);
            }
        }

        // Fetch the missing clusters, and save them to DB
        if (miss_cluster_ids.length > 0) {
            const batches_count = Math.ceil(miss_cluster_ids.length / BATCH_SIZE);
            const batches = [...Array(batches_count)].map((_, i) => {
                return miss_cluster_ids.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE);
            });

            const clusters = (await async_batch(batches, async (batch_cluster_ids) => {
                const clusters = await this.bb_contract.methods.getTokenClusters(batch_cluster_ids).call();
                return batch_cluster_ids.map((cluster_id, idx): BuildingBlocksCluster => {
                    return {
                        id: cluster_id,
                        valid_from: parseInt(clusters.valid_from[idx]),
                        valid_until: parseInt(clusters.valid_until[idx]),
                        metadata: clusters.metadata[idx],
                    };
                });
            })).reduce((arr, values) => arr.concat(values), []);

            for (const cluster of clusters) {
                const cached_value = {
                    created_at: Date.now(),
                    updated_at: Date.now(),
                    version: 1,
                    value: cluster,
                };
                await this.db.set<CachedCluster>(get_db_key(cluster.id), cached_value);
                clusters_map.set(cluster.id, cluster);
            }
        }

        return clusters_map;
    }

    /**
     * Returns a sorted list of the account's clusters, sorted by `valid_until` ascending
     */
    public async get_sorted_account_clusters(account: string, token_id: string): Promise<VersionedValue<BuildingBlocksAccountCluster[]>> {
        const { value: account_clusters, version: account_version } = await this.get_account_clusters(account, token_id);
        // Get the uniq cluster ids
        const account_cluster_ids = [ ...account_clusters.keys() ];
        const clusters = await this.get_clusters(account_cluster_ids);
        const sorted_account_clusters = [ ...account_clusters.values() ].sort((a, b) => {
            const a_valid_until = clusters.get(a.id)?.valid_until || 0;
            const b_valid_until = clusters.get(b.id)?.valid_until || 0;
            return a_valid_until - b_valid_until;
        });

        return {
            value: sorted_account_clusters,
            version: account_version,
        };
    }

    /**
     * Fetch all the tokens with the given `token_id` of the given `account`
     */
    public async get_account_tokens(account: string, token_id: string): Promise<VersionedValue<BuildingBlocksToken[]>> {
        return this.maybe_from_cache(
            `${this.base_key}/accounts/${account}/tokens/${token_id}/tokens`,
            async () => {
                const { value: clusters } = await this.get_account_clusters(account, token_id);
                const tokens = [];

                for (const cluster of clusters.values()) {
                    const { value: cluster_tokens } = await this.get_account_cluster_tokens(account, token_id, cluster.id);
                    tokens.push(...cluster_tokens);
                }

                return tokens;
            },
            async () => parseInt(await this.bb_contract.methods.getAccountVersion(account).call()),
        );
    }

    /**
     * Fetch all the clusters with the given `token_id` of the given `account`
     */
    public async get_account_clusters(account: string, token_id: string): Promise<VersionedValue<Map<string, BuildingBlocksAccountCluster>>> {
        const versioned_clusters = await this.maybe_from_cache(
            `${this.base_key}/accounts/${account}/tokens/${token_id}/clusters`,
            async () => {
                const clusters_count = parseInt(await this.bb_contract.methods.countAccountClusters(account, token_id).call());
                const clusters_indexes = [...Array(clusters_count)].map((_, i) => i);
                const batches_count = Math.ceil(clusters_count / BATCH_SIZE);
                const batches = [...Array(batches_count)].map((_, i) => {
                    return clusters_indexes.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE);
                });

                const clusters = (await async_batch(batches, async (indexes) => {
                    const clusters = await this.bb_contract.methods
                        .getAccountClusters(account, token_id, indexes[0], indexes.length).call();
                    return clusters.cluster_ids.map((_, i): BuildingBlocksAccountCluster => {
                        return {
                            index: indexes[i],
                            id: clusters.cluster_ids[i],
                            balance: parseInt(clusters.cluster_balances[i]),
                            version: parseInt(clusters.cluster_versions[i]),
                        };
                    })
                })).reduce((results, values) => results.concat(values), []);

                return clusters;
            },
            async () => parseInt(await this.bb_contract.methods.getAccountVersion(account).call()),
        );
        const value = versioned_clusters.value.reduce((map, cluster) => {
            map.set(cluster.id, cluster);
            return map;
        }, new Map());

        return {
            value,
            version: versioned_clusters.version,
        }
    }

    /**
     * Fetch all the tokens of the cluster `cluster_id` with the given `token_id` of the given `account`
     */
    public async get_account_cluster_tokens(account: string, token_id: string, cluster_id: string): Promise<VersionedValue<BuildingBlocksToken[]>> {
        return this.maybe_from_cache(
            `${this.base_key}/accounts/${account}/tokens/${token_id}/clusters/${cluster_id}`,
            async () => {
                const tokens_count = parseInt(await this.bb_contract.methods.countAccountTokens(account, token_id, cluster_id).call());
                const tokens_indexes = [...Array(tokens_count)].map((_, i) => i);
                const batches_count = Math.ceil(tokens_count / BATCH_SIZE);
                const batches = [...Array(batches_count)].map((_, i) => {
                    return tokens_indexes.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE);
                });

                const tokens = (await async_batch(batches, async (indexes) => {
                    const tokens = await this.bb_contract.methods
                        .getAccountTokens(account, token_id, cluster_id, indexes[0], indexes.length).call();
                    return tokens.tx_ids.map((_, i): BuildingBlocksToken => {
                        return {
                            cluster_id: cluster_id,
                            cluster_index: indexes[i],
                            tx_id: tokens.tx_ids[i],
                            balance: parseInt(tokens.balances[i]),
                        };
                    })
                })).reduce((results, values) => results.concat(values), []);

                return tokens;
            },
            async () => parseInt((await this.bb_contract.methods.getAccountCluster(account, token_id, cluster_id).call()).version),
        );
    }

    /**
     * Returns the BeneficiaryProxy contract linked to the given account ID, if
     * it has already been set
     */
    public async get_proxy_contract(account_id: string): Promise<BeneficiaryProxy | null> {
        const registered_proxy = await this.world_contract.methods.beneficiaryGet(account_id).call();
        if (!registered_proxy || /^(0x)?0*$/.test(registered_proxy)) {
            return null;
        }
        return new this.web3.eth.Contract(
            BENEF_PROXY_CONTRACT_ABI as AbiItem[],
            registered_proxy,
        ) as unknown as BeneficiaryProxy;
    }
}
