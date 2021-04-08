interface AccountNonces {
	mined: Set<number>;
	inflights: Set<number>;
	min: number;
}

export class NonceManager {
	private accounts = new Map<string, AccountNonces>();
	// Map from tx-hash to nonce
	private txHashes = new Map<string, { nonce: number; account: string }>();

	private getAccount(account: string) {
		return (
			this.accounts.get(account) || {
				mined: new Set<number>(),
				inflights: new Set<number>(),
				min: 0,
			}
		);
	}

	initAccount(account: string, nonce: number) {
		if (this.accounts.has(account)) {
			throw new Error(`(NonceManager) Account ${account} is already initialized`);
		}
		this.accounts.set(account, {
			mined: new Set<number>(),
			inflights: new Set<number>(),
			min: nonce,
		});
	}

	isAccountInitialized(account: string) {
		return this.accounts.has(account);
	}

	addTx(txHash: string, account: string, nonce: number) {
		this.txHashes.set(txHash, { account, nonce });
	}

	hasTx(txHash: string) {
		return this.txHashes.has(txHash);
	}

	getTx(txHash: string) {
		return this.txHashes.get(txHash);
	}

	getCurrent(account: string) {
		const nonces = this.getAccount(account);
		return nonces.min;
	}

	getNext(account: string) {
		const nonces = this.getAccount(account);
		let nextNonce = nonces.min;
		while (nonces.inflights.has(nextNonce) || nonces.mined.has(nextNonce)) {
			nextNonce += 1;
		}
		nonces.inflights.add(nextNonce);
		this.accounts.set(account, nonces);
		return nextNonce;
	}

	setMined(txHash: string) {
		const tx = this.txHashes.get(txHash);
		if (!tx) {
			throw new Error(`Failed to find tx ${txHash} in NonceManager`);
		}
		const { account, nonce } = tx;
		const nonces = this.getAccount(account);
		nonces.inflights.delete(nonce);
		nonces.mined.add(nonce);

		// Find the next nonces not mined, consecutive to current `min`
		let nextMin = nonces.min;
		while (nonces.mined.delete(nextMin)) {
			nextMin += 1;
		}
		nonces.min = nextMin;

		this.accounts.set(account, nonces);
		this.txHashes.delete(txHash);
	}

	setFailed(account: string, nonce: number) {
		const nonces = this.getAccount(account);
		nonces.inflights.delete(nonce);

		this.accounts.set(account, nonces);
	}
}
