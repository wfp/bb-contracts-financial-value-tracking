import { BuildingBlocksV2 } from "../../types/web3-v1-contracts/BuildingBlocksV2";

export async function get_account_version(contract: BuildingBlocksV2, account: string): Promise<number> {
    const version = await contract.methods.getAccountVersion(account).call();
    return parseInt(version);
}
