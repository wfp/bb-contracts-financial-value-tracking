import { AccountRole } from "../data-types";

export interface V2TokenInfo {
	clusterId: string;
	tokenId: string;
	metadata: string;
}

export interface V2BeneficiaryInfo {
	address: string;
	tokenIds: Set<string>;
}

export interface V2AccountInfo {
	address: string;
	tokenIds: Set<string>;
	role: AccountRole;
}
