// The AccountLedger maps a token ID to a balance
export type AccountLedger = Map<string, number>;

export interface OrgAddresses {
	name: string;
	label: string;
	address: string;
}

export interface TokenAddresses {
	id: string;
	address: string;
	name: string;
	symbol: string;
	decimals: string;
	organizationAddress: string;
	validity: {
		validFrom: number;
		validUntil: number;
	};
}

export interface AccountInfo {
	// Address of the account (address of public key or of the wallet contract)
	address: string;
	// Associated ID (could be not set for some accounts)
	id: string;
	newProxy?: string;
	// The role of the account
	role: AccountRole;
	// The actual ledger of the account
	ledger: AccountLedger;
	org: string;
}

export interface TokenInfo {
	// Required ID of the token
	id: string;
	// The token symbol
	symbol: string;
	tokenName: string;
	tokenMetadata: string;
	tokenDecmial: number;
	// Optionnal validity dates for expiring tokens
	validity: {
		validFrom: number;
		validUntil: number;
	};
	org: string;
}

export interface AccountingInfo {
	tokenId: string;
	role: string;
	minted: string;
	burned: string;
	spendIn: string;
	spendOut: string;
	adjustIn: string;
	adjustOut: string;
}

export interface OrganizationData {
	// List of all known tokens
	tokens: TokenInfo[];
	// List of all known accounts
	accounts: AccountInfo[];
	organization: string[];
	accounting: AccountingInfo[];
}
