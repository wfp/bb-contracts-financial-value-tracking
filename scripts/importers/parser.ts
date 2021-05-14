import path from "path";
import fs from "fs-extra";
import parse from "csv-parse";

import { AccountInfo, AccountLedger, AccountRole, OrganizationData, TokenInfo } from "../data-types";

function parseRole(role: string): AccountRole {
	switch (role) {
		case AccountRole.Beneficiary:
			return AccountRole.Beneficiary;
		case AccountRole.Vendor:
			return AccountRole.Vendor;
		default:
			throw new Error(`Invalid role: ${role}`);
	}
}

async function parseOrganizationData(dataDirpath: string): Promise<OrganizationData> {
	const ledgersFilepath = path.resolve(dataDirpath, "ledgers.csv");
	const accountsFilepath = path.resolve(dataDirpath, "accounts.csv");
	const tokensFilepath = path.resolve(dataDirpath, "tokens.csv");

	console.warn(`> Reading tokens data from ${tokensFilepath}`);
	const tokens: TokenInfo[] = [];
	const organization: string[] = [];
	{
		const rs = fs.createReadStream(tokensFilepath);
		const parser = parse({ columns: true });
		rs.pipe(parser);
		let i = 0
		for await (const record of parser) {
			const data = record as { id: string; kind: string, symbol: string; validFrom: string; validUntil: string };
			const tokenInfo: TokenInfo = {
				id: data.id,
				symbol: data.kind,
				validity:
						{
								validFrom: parseInt(data.validFrom),
								validUntil: parseInt(data.validUntil),
						  }
						,
			};
			tokens.push(tokenInfo);
			//TODO verify org naming
			const orgName = `${data.kind.split('-')[0]}-${data.kind.split('-')[1]}`
			organization.indexOf(orgName) === -1 ? organization.push(orgName) : null;
		}
	}
	console.log(`  Found ${tokens.length} tokens\n`);

	console.warn(`> Reading ledgers data from ${ledgersFilepath}`);
	const ledgers: Map<string, AccountLedger> = new Map();
	{
		const rs = fs.createReadStream(ledgersFilepath);
		const parser = parse({ columns: true });
		rs.pipe(parser);

		// Count from 2 (skip headers)
		let lineCount = 2;
		for await (const record of parser) {
			const data = record as { accountAddress: string; id: string; tokenId: string; balance: string };
			if (!data.accountAddress) {
				throw new Error(`The account address is not set ; line ${lineCount}`);
			}
			if (!data.tokenId) {
				throw new Error(`The token ID is not set ; line ${lineCount}`);
			}

			const accLedger = ledgers.get(data.accountAddress);
			if (accLedger) {
				if (accLedger.has(data.tokenId)) {
					throw new Error(
						`The balance for the token ${data.tokenId} is already set for ${data.accountAddress} ; line ${lineCount}`,
					);
				}

				accLedger.set(data.tokenId, parseInt(data.balance));
			} else {
				ledgers.set(data.accountAddress, new Map([[data.tokenId, parseInt(data.balance)]]));
			}

			lineCount += 1;
		}
	}
	console.log(`  Found ${ledgers.size} ledger accounts\n`);

	console.warn(`> Reading accounts data from ${accountsFilepath}`);
	const accounts: AccountInfo[] = [];
	{
		const rs = fs.createReadStream(accountsFilepath);
		const parser = parse({ columns: true });
		rs.pipe(parser);

		// Count from 2 (skip headers)
		let lineCount = 2;
		for await (const record of parser) {
			const data = record as { address: string; id: string; role: string };
			if (!data.address) {
				throw new Error(`The account address is not set ; line ${lineCount}`);
			}
			if (!data.role) {
				throw new Error(`The roleis not set ; line ${lineCount}`);
			}

			let accLedger = ledgers.get(data.address);
			if (!accLedger) {
				// console.warn(`\tFailed to find ledger data for account ${data.address}`);
				accLedger = new Map();
			}
			ledgers.delete(data.address);

			const accInfo: AccountInfo = {
				address: data.address,
				id: data.id,
				role: parseRole(data.role),
				ledger: accLedger,
			};
			accounts.push(accInfo);

			lineCount += 1;
		}
	}
	console.log(`  Found ${accounts.length} accounts\n`);
	console.log(`  All done!`);
	return {
		accounts,
		tokens,
		organization
	};
}

export async function getOrgData(): Promise<OrganizationData> {
	return await parseOrganizationData(path.resolve(__dirname, "../../data"));
}

