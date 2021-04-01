import * as ethers from "ethers";
import sha3 from "js-sha3";

import { range } from "../utils";

export class V2SnapshotExporter {
	static getStorageKey(position: ethers.BigNumber, hexKey: string, padding: boolean) {
		let h = hexKey.replace("0x", "");
		if (padding) {
			h = h.padStart(64, "0");
		}
		const p = position.toHexString().replace("0x", "").padStart(64, "0");
		const pre = "0x" + h + p;
		return ethers.BigNumber.from(ethers.utils.keccak256(pre));
	}

	static getState(storage: Map<string, Buffer>, key: ethers.BigNumber): string {
		const hKey = Buffer.from(sha3.keccak256.arrayBuffer(ethers.utils.arrayify(key))).toString("binary");
		const value = storage.get(hKey);
		if (value) {
			storage.delete(hKey);
		}
		if (!value || value.length === 0) {
			return "0x00";
		}
		return "0x" + value.toString("hex");
	}

	/**
	 * The contract layout is as such:
			// At position 1
			mapping (address => Account) internal _accounts;

			struct Account {
				AccountKind kind;
				mapping (string => Tokens) tokens;
				[...]
			}

			struct Tokens {
				mapping (bytes32 => TokenCluster) clusters;
				bytes32[] cluster_ids;
				uint128 balance;
			}

			struct TokenCluster {
				Token[] tokens;
				uint128 balance;
				uint128 version;
			}

	* And we want to find each of the TokenCluster::balance values (+ account kind).
	* It should be noted that the contract was compiled with Solidity v.0.6.1 (some parts of the storage layout
	* changed a bit after v0.7.0 I believe)
	*/
	static fetchAccount(account: string, storage: Map<string, Buffer>, tokenIds: Set<string>) {
		const accKey = V2SnapshotExporter.getStorageKey(ethers.BigNumber.from(1), account, true);
		const accTokensKey = accKey.add(1);

		// Mapping from cluster ID to balance
		const accountLedger = new Map<string, number>();

		// await Promise.all(
		// 	tokenIds.map(async (tokId) => {
		for (const tokId of tokenIds.values()) {
			const tokenKey = V2SnapshotExporter.getStorageKey(
				accTokensKey,
				ethers.utils.hexlify(ethers.utils.toUtf8Bytes(tokId)),
				false,
			);
			const clustersKey = tokenKey;
			const clusterIdsKey = clustersKey.add(1);
			const clusterIdsBaseKey = ethers.BigNumber.from(ethers.utils.keccak256(clusterIdsKey.toHexString()));

			const clustersLen = parseInt(V2SnapshotExporter.getState(storage, clusterIdsKey), 16);
			const clusterIds = range(clustersLen).map((i) =>
				V2SnapshotExporter.getState(storage, clusterIdsBaseKey.add(i)),
			);

			const clusterKeys = clusterIds.map((clusterId) =>
				V2SnapshotExporter.getStorageKey(clustersKey, clusterId, true),
			);
			const clusterBalancesKeys = clusterKeys.map((k) => k.add(1));
			const clusterBalancesValues = clusterBalancesKeys.map((k) => V2SnapshotExporter.getState(storage, k));

			// The value is `uint128 balance; uint128 version;` (cf. struct TokenCluster)
			const clusterBalances = clusterBalancesValues.map((val) =>
				parseInt(val.replace("0x", "").padStart(64, "0").slice(32, 64), 16),
			);

			for (const [i, clusterId] of clusterIds.entries()) {
				if (clusterBalances[i] > 0) {
					accountLedger.set(clusterId, clusterBalances[i]);
				}
			}
		}

		return { wallet: account, ledger: accountLedger };
	}
}
