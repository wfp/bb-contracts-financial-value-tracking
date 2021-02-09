export interface Token {
    amount: number;
    valid_from: number;
    valid_until: number;
    cluster_id: string;
    metadata: string;
}

export interface TokenCluster {
    id: string;
    valid_from: number;
    valid_until: number;
    metadata: string;
}

export type Tokens = { [key: string]: Token[] };

export interface AccountInfo {
    id: string;
    address: string;
}

export interface LedgerAccount {
    account: AccountInfo;
    balances: Tokens;
}

export interface LedgerCluster {
    id: string;
    valid_from: number;
    valid_until: number;
    metadata: string;
}

export interface LedgerAccounts {
    authorities: string[];
    vendors: LedgerAccount[];
    beneficiaries: LedgerAccount[];
}

export interface LedgerParameters {
    token_ids: string[];
    authorities: string[];
    beneficiaries: AccountInfo[];
    vendors: AccountInfo[];
}
