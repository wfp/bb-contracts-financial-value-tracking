import Web3 from "web3";
import { Account } from "web3-core/types";
import { HttpProviderBase } from "web3-core-helpers";
import { sleep } from "../utils";
import { NonceManager } from "./nonce-manager";

const NON_ZERO_DATA_GAS = 68;
const TARGET_GAS = 100_000;
const NON_ZERO_DATA_LEN = Math.ceil((TARGET_GAS - 21_000) / NON_ZERO_DATA_GAS);

// How many blocks to wait until a TX is marked as timed-out
const TX_TIMEOUT_IN_BLOCKS = 3;

interface PendingTx {
    resolve: () => void;
    reject: (error: Error) => void;
    sentAtDate: Date;
    sentAtBlock: number;
    txHash: string;
    txFrom: string;
    txNonce: number;
}

function trimHex(val: string) {
    return val.slice(0, 6) + "..." + val.slice(-4);
}

export class TxManager {
    private web3: Web3;
    private chainId: number;
    private curBlockNumber: number;

    private nonceManager = new NonceManager();
    private pendingTxs = new Map<string, PendingTx>();
    private checkBlockRunning = false;

    constructor(web3: Web3, chainId: number, blockNumber: number) {
        this.web3 = web3;
        this.chainId = chainId;
        this.curBlockNumber = blockNumber;

        setInterval(() => this.checkNewBlock(), 250);
    }

    static async new(web3: Web3) {
        const chainId = await web3.eth.getChainId();
        const blockNumber = await web3.eth.getBlockNumber();

        return new TxManager(web3, chainId, blockNumber);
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

        return pendings
            .map(({ from, nonce, hash, accountNonce }, i) =>`[#${i + 1}] From ${trimHex(from)}: nonce=${nonce} hash=${trimHex(hash)} ; acc_nonce=${accountNonce}`);
    }

    async signTransaction(account: Account) {
        const accountNonce = this.nonceManager.getNext(account.address);

        let rawSignedTx: string;
        let txHash: string;
        try {
            const signedTx = await this.web3.eth.accounts.signTransaction({
                from: account.address,
                to: "0x000000000000000000000000000000000000dEaD",
                data: "0x" + "aa".repeat(NON_ZERO_DATA_LEN),
                gas: TARGET_GAS * 1.05,
                gasPrice: 0,
                nonce: accountNonce,
                chainId: this.chainId,
                common: {
                    customChain: {
                        name: "wfp",
                        networkId: this.chainId,
                        chainId: this.chainId,
                    },
                    baseChain: "mainnet",
                    hardfork: "istanbul",
                },
            }, account.privateKey);

            rawSignedTx = signedTx.rawTransaction as string;
            txHash = signedTx.transactionHash as string;
        } catch (error) {
            error.message = `[sign-tx] ${error.message}`;
            throw error;
        }

        this.nonceManager.addTx(txHash, account.address, accountNonce);
        return { rawTx: rawSignedTx, txHash: txHash, nonce: accountNonce };
    }

    async cancelTransaction(account: Account, nonce: number) {
        const signedTx = await this.web3.eth.accounts.signTransaction({
            from: account.address,
            to: account.address,
            gas: 21_000,
            gasPrice: 0,
            nonce: nonce,
            chainId: this.chainId,
            common: {
                customChain: {
                    name: "wfp",
                    networkId: this.chainId,
                    chainId: this.chainId,
                },
                baseChain: "mainnet",
                hardfork: "istanbul",
            },
        }, account.privateKey);

        const rawSignedTx = signedTx.rawTransaction as string;
        const txHash = await this.sendRawTransaction(rawSignedTx);

        console.log(`> Sent cancel TX with hash ${trimHex(txHash)}`);
        this.nonceManager.addTx(txHash, account.address, nonce);
        return txHash;
    }

    async sendTransaction(rawSignedTx: string, txHash: string) {
        const tx = this.nonceManager.getTx(txHash);
        if (!tx) {
            throw new Error(`Failed to find TX ${txHash} in NonceManager`);
        }

        try {
            let retries = 3;
            while (retries > 0) {
                try {
                    await this.sendRawTransaction(rawSignedTx);
                    break;
                } catch (error) {
                    if (retries === 1) {
                        error.message = `[send-tx] ${error.message}`;
                        throw error;
                    }
                    console.error(`[${new Date().toLocaleTimeString()}] [ERROR] Failed to send-tx: ${error.message}`);
                }

                retries -= 1;
                await sleep(250);
            }
        } catch (error) {
            this.nonceManager.setFailed(tx.account, tx.nonce);
            throw error;
        }

        await new Promise((resolve, reject) => {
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

    /**
     * Inner check-blocks method, checking for new blocks, fetching new mined
     * transactions, and updating the current state accordingly
     */
    private async runBlockCheck() {
        const latestBlockNumber = await this.web3.eth.getBlockNumber();
        // @WARN doesn't handle re-orgs
        if (latestBlockNumber <= this.curBlockNumber) {
            return;
        }

        const txHashes = new Set<string>();
        for (let blockNumber = this.curBlockNumber + 1; blockNumber <= latestBlockNumber; blockNumber += 1) {
            const block = await this.web3.eth.getBlock(blockNumber, false);
            if (!block) {
                throw new Error(`Block not found`);
            }
            console.log(`[${new Date().toLocaleTimeString()}] > Received new block ${block.number} w/ ${block.transactions.length} transactions`);

            for (const _txHash of block.transactions) {
                const txHash = _txHash as unknown as string;
                txHashes.add(txHash);
            }

        }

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
        })
        // Check for timeouts for pending transactions
        for (const pendingTx of sortedPendingTxs) {
            const { sentAtBlock, txFrom, txNonce, txHash } = pendingTx;
            const accCurrentNonce = this.nonceManager.getCurrent(txFrom);

            // The tx wasn't mined, but the account nonce increased: it must have been replaced by another tx
            if (accCurrentNonce > txNonce) {
                console.warn(`[WARN] Transaction dropped: hash=${txHash} nonce=${txNonce} acc_nonce=${accCurrentNonce}`);
                pendingTx.reject(new Error("Transaction dropped"));
                this.pendingTxs.delete(txHash);
                continue;
            }

            // Another transaction with the same nonce was mined: it have been replaced
            if (minedAccountNonces.get(txFrom)?.has(txNonce)) {
                console.warn(`[WARN] Transaction replaced: hash=${txHash} nonce=${txNonce} acc_nonce=${accCurrentNonce}`);
                pendingTx.reject(new Error("Transaction replaced"));
                this.pendingTxs.delete(txHash);
                continue;
            }

            // The transaction was sent after the current block: there might have been a re-org
            if (this.curBlockNumber < sentAtBlock) {
                console.warn(`[WARN] Block number is bellow some recorded transactions block-sent`);
                continue;
            }
            // Check if transaction reached timeout
            if (this.curBlockNumber - sentAtBlock < TX_TIMEOUT_IN_BLOCKS) {
                continue;
            }
            // Mark transaction as timed-out iif it corresponds to the account's current nonce
            if (accCurrentNonce === txNonce) {
                console.warn(`[WARN] Transaction timed-out: hash=${txHash} nonce=${txNonce} acc_nonce=${accCurrentNonce}`);
                pendingTx.reject(new Error("Transaction timed-out"));
                this.pendingTxs.delete(txHash);
                this.nonceManager.setFailed(txFrom, txNonce);
                continue;
            }
        }

        console.log(`  Still ${this.pendingTxs.size} pending transactions...`);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    private async sendPayload<T>(method: string, params: any[]): Promise<T> {
        const id = `${Date.now()}-${Math.round(Math.random() * 10 ** 9)}`;
        const payload = {
            jsonrpc: "2.0",
            method: method,
            params: params,
            id,
        };

        return new Promise((resolve, reject) => {
            try {
                (this.web3.currentProvider as HttpProviderBase).send(payload, (error, response) => {
                    if (error) {
                        return reject(error);
                    }
                    if (response && response.result) {
                        return resolve(response.result as T);
                    }
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    if (response && response.error && (response.error as any).message) {
                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        return reject(new Error((response.error as any).message as string));
                    }
                    return reject("Unknown response: " + JSON.stringify(response));
                });
            } catch (error) {
                reject(error);
            }
        });
    }

    private async sendRawTransaction(rawTx: string) {
        return this.sendPayload<string>("eth_sendRawTransaction", [rawTx]);
    }
}
