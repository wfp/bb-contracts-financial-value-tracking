import * as ethers from "ethers";

import { retry, wrap } from "../utils";
import { NonceManager } from "./nonce-manager";

const NON_ZERO_DATA_GAS = 68;
const TARGET_GAS = 100_000;
const NON_ZERO_DATA_LEN = Math.ceil((TARGET_GAS - 21_000) / NON_ZERO_DATA_GAS);

// How many blocks to wait until a TX is marked as timed-out
// const TX_TIMEOUT_IN_BLOCKS = 10;
const TX_TIMEOUT_IN_MS = 60_000;

interface PendingTx {
	resolve: () => void;
	reject: (error: Error) => void;
	sentAtDate: Date;
	sentAtBlock: number;
	txHash: string;
	txFrom: string;
	txNonce: number;
}

export interface PartialTxParams {
	to: string;
	data: string;
	gas: number;
}

function trimHex(val: string) {
	return val.slice(0, 6) + "..." + val.slice(-4);
}

export class TxManager {
	private provider: ethers.providers.WebSocketProvider;
	private chainId: number;
	private curBlockNumber: number;

	private nonceManager = new NonceManager();
	private pendingTxs = new Map<string, PendingTx>();
	private checkBlockRunning = false;

	private pendingAccountInits = new Map<string, Promise<void>>();
	private debug: boolean;

	constructor(provider: ethers.providers.WebSocketProvider, chainId: number, blockNumber: number, debug?: boolean) {
		this.provider = provider;
		this.chainId = chainId;
		this.curBlockNumber = blockNumber;
		this.debug = debug || false;

		setInterval(() => this.checkNewBlock(), 500);
	}

	static async new(provider: ethers.providers.WebSocketProvider, debug?: boolean) {
		const { chainId } = await provider.getNetwork();
		const blockNumber = await provider.getBlockNumber();

		return new TxManager(provider, chainId, blockNumber, debug);
	}

	private async initAccount(account: ethers.Wallet): Promise<void> {
		const pendingInit = this.pendingAccountInits.get(account.address);
		if (pendingInit) {
			await pendingInit;
			return;
		}

		const p = (async () => {
			const txCount = await retry(() =>
				wrap("web3::getTransactionCount", this.provider.getTransactionCount(account.address)),
			);
			this.nonceManager.initAccount(account.address, txCount);
		})();
		try {
			this.pendingAccountInits.set(account.address, p);
			await p;
		} finally {
			this.pendingAccountInits.delete(account.address);
		}
	}

	logPendings() {
		let pendings = [] as {
			from: string;
			hash: string;
			nonce: number;
			accountNonce: number;
		}[];
		for (const pendingTx of this.pendingTxs.values()) {
			const { txFrom, txNonce, txHash } = pendingTx;
			const accCurrNonce = this.nonceManager.getCurrent(txFrom);
			pendings.push({ from: txFrom, hash: txHash, nonce: txNonce, accountNonce: accCurrNonce });
		}
		pendings = pendings.sort((a, b) => {
			const accSort = a.from.localeCompare(b.from);
			if (accSort !== 0) {
				return accSort;
			}
			return a.nonce - b.nonce;
		});

		return pendings.map(
			({ from, nonce, hash, accountNonce }, i) =>
				`[#${i + 1}] From ${trimHex(from)}: nonce=${nonce} hash=${trimHex(hash)} ; acc_nonce=${accountNonce}`,
		);
	}

	async signTransaction(account: ethers.Wallet, txParams?: PartialTxParams) {
		if (!this.nonceManager.isAccountInitialized(account.address)) {
			await this.initAccount(account);
		}

		const accountNonce = this.nonceManager.getNext(account.address);

		let rawSignedTx: string;
		let txHash: string;
		try {
			const signedTx = await wrap(
				"web3::signTransaction",
				account.signTransaction({
					from: account.address,
					to: txParams?.to || "0x000000000000000000000000000000000000dEaD",
					data: txParams?.data || "0x" + "aa".repeat(NON_ZERO_DATA_LEN),
					gasLimit: txParams?.gas || TARGET_GAS * 1.05,
					gasPrice: 0,
					nonce: accountNonce,
					chainId: this.chainId,
				}),
			);

			rawSignedTx = signedTx;
			txHash = ethers.utils.keccak256(signedTx);
		} catch (error) {
			error.message = `[sign-tx] ${error.message}`;
			throw error;
		}

		this.nonceManager.addTx(txHash, account.address, accountNonce);
		return { rawTx: rawSignedTx, txHash: txHash, nonce: accountNonce };
	}

	async cancelTransaction(account: ethers.Wallet, nonce: number) {
		const signedTx = await wrap(
			"web3::signTransaction",
			account.signTransaction({
				from: account.address,
				to: account.address,
				gasLimit: 21_000,
				gasPrice: 0,
				nonce: nonce,
				chainId: this.chainId,
			}),
		);

		const rawSignedTx = signedTx;
		const txHash = ethers.utils.keccak256(signedTx);
		await this.sendRawTransaction(rawSignedTx);

		if (this.debug) {
			console.log(`> Sent cancel TX with hash ${trimHex(txHash)}`);
		}
		this.nonceManager.addTx(txHash, account.address, nonce);
		return txHash;
	}

	async sendTransaction(rawSignedTx: string, txHash: string) {
		const tx = this.nonceManager.getTx(txHash);
		if (!tx) {
			throw new Error(`Failed to find TX ${txHash} in NonceManager`);
		}

		try {
			await retry(() => this.sendRawTransaction(rawSignedTx));
		} catch (error) {
			this.nonceManager.setFailed(tx.account, tx.nonce);
			throw error;
		}

		await new Promise<void>((resolve, reject) => {
			this.pendingTxs.set(txHash, {
				resolve,
				reject,
				sentAtDate: new Date(),
				sentAtBlock: this.curBlockNumber,
				txHash: txHash,
				txFrom: tx.account,
				txNonce: tx.nonce,
			});
		});
	}

	/**
	 * Function called by a timer ; checking for new blocks, with a timeout logger
	 */
	private async checkNewBlock() {
		if (this.checkBlockRunning) {
			return;
		}
		this.checkBlockRunning = true;
		const startedAt = Date.now();

		let intervalId: NodeJS.Timeout | null = null;
		const timeoutId = setTimeout(() => {
			console.warn(`[WARN] CheckNewBlock took more than 4s`);
			intervalId = setInterval(() => {
				const elapsed = Date.now() - startedAt;
				console.log(`[WARN] CheckNewBlock taking ${elapsed.toLocaleString()}ms`);
			}, 1_000);
		}, 4_000);

		try {
			await this.runBlockCheck();
		} catch (error) {
			console.error(`[${new Date().toLocaleTimeString()}] Error in block subscription: ${error.message}`);
		}

		clearTimeout(timeoutId);
		if (intervalId) {
			clearInterval(intervalId);
		}

		this.checkBlockRunning = false;
	}

	private async getNewTxs() {
		const latestBlockNumber = await wrap("web3::getBlockNumber", this.provider.getBlockNumber());
		// @WARN doesn't handle re-orgs
		if (latestBlockNumber <= this.curBlockNumber) {
			return null;
		}

		const txHashes = new Set<string>();
		for (let blockNumber = this.curBlockNumber + 1; blockNumber <= latestBlockNumber; blockNumber += 1) {
			const block = await wrap("web3::getBlock", this.provider.getBlock(blockNumber));
			if (!block) {
				throw new Error(`Block not found`);
			}
			if (this.debug) {
				console.log(
					`[${new Date().toLocaleTimeString()}] > Received new block ${block.number} w/ ${
						block.transactions.length
					} transactions`,
				);
			}

			for (const _txHash of block.transactions) {
				const txHash = (_txHash as unknown) as string;
				txHashes.add(txHash);
			}
		}

		return { latestBlockNumber, txHashes };
	}

	/**
	 * Inner check-blocks method, checking for new blocks, fetching new mined
	 * transactions, and updating the current state accordingly
	 */
	private async runBlockCheck() {
		const newTxs = await retry(() => this.getNewTxs());
		if (newTxs === null) {
			return;
		}

		const { latestBlockNumber, txHashes } = newTxs;
		this.curBlockNumber = latestBlockNumber;

		// Map from account address to nonces
		const minedAccountNonces = new Map<string, Set<number>>();
		// Handle mined transactions
		for (const txHash of txHashes.values()) {
			// Update the nonces
			const nonceTx = this.nonceManager.getTx(txHash);
			if (nonceTx) {
				const minedAccSet = minedAccountNonces.get(nonceTx.account) || new Set<number>();
				minedAccSet.add(nonceTx.nonce);
				minedAccountNonces.set(nonceTx.account, minedAccSet);
				this.nonceManager.setMined(txHash);
			} else {
				console.warn(`[WARN] Unknown transaction: ${txHash}`);
			}

			// Resolve the pending transactions
			const pendingTx = this.pendingTxs.get(txHash);
			if (pendingTx) {
				pendingTx.resolve();
				this.pendingTxs.delete(txHash);
			}
		}

		// Sort pending transactions by `from` address and `nonce` (INC)
		const sortedPendingTxs = [...this.pendingTxs.values()].sort((txA, txB) => {
			const accCompare = txA.txFrom.localeCompare(txB.txFrom);
			if (accCompare !== 0) {
				return accCompare;
			}
			return txA.txNonce - txB.txNonce;
		});
		// Check for timeouts for pending transactions
		for (const pendingTx of sortedPendingTxs) {
			const { sentAtBlock, sentAtDate, txFrom, txNonce, txHash } = pendingTx;
			const accCurrentNonce = this.nonceManager.getCurrent(txFrom);

			// The tx wasn't mined, but the account nonce increased: it must have been replaced by another tx
			if (accCurrentNonce > txNonce) {
				console.warn(
					`[WARN] Transaction dropped: hash=${txHash} nonce=${txNonce} acc_nonce=${accCurrentNonce}`,
				);
				pendingTx.reject(new Error("Transaction dropped"));
				this.pendingTxs.delete(txHash);
				continue;
			}

			// Another transaction with the same nonce was mined: it have been replaced
			if (minedAccountNonces.get(txFrom)?.has(txNonce)) {
				console.warn(
					`[WARN] Transaction replaced: hash=${txHash} nonce=${txNonce} acc_nonce=${accCurrentNonce}`,
				);
				pendingTx.reject(new Error("Transaction replaced"));
				this.pendingTxs.delete(txHash);
				continue;
			}

			// // The transaction was sent after the current block: there might have been a re-org
			// if (this.curBlockNumber < sentAtBlock) {
			//     console.warn(`[WARN] Block number is bellow some recorded transactions block-sent`);
			//     continue;
			// }
			// // Check if transaction reached timeout
			// if (this.curBlockNumber - sentAtBlock < TX_TIMEOUT_IN_BLOCKS) {
			//     continue;
			// }
			// Check if transaction reached timeout
			if (Date.now() - sentAtDate.getTime() < TX_TIMEOUT_IN_MS) {
				continue;
			}

			// Mark transaction as timed-out iif it corresponds to the account's current nonce
			if (accCurrentNonce === txNonce) {
				console.warn(
					`[${new Date()
						.toISOString()
						.slice(
							11,
						)}][WARN] Transaction timed-out: hash=${txHash} nonce=${txNonce} acc_nonce=${accCurrentNonce} block=${sentAtBlock} curr_block=${
						this.curBlockNumber
					}`,
				);
				pendingTx.reject(new Error("Transaction timed-out"));
				this.pendingTxs.delete(txHash);
				this.nonceManager.setFailed(txFrom, txNonce);
				continue;
			}
		}

		if (this.debug) {
			console.log(`  Still ${this.pendingTxs.size} pending transactions...`);
		}
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	private async sendPayload<T>(method: string, params: any[]): Promise<T> {
		const result = await wrap(`web3::${method}`, this.provider.send(method, params));
		return result as T;
	}

	private async sendRawTransaction(rawTx: string) {
		try {
			const txHash = await this.sendPayload<string>("eth_sendRawTransaction", [rawTx]);
			return txHash;
		} catch (error) {
			if (!/transaction with the same hash/i.test(error.message)) {
				throw error;
			}
		}
	}
}
