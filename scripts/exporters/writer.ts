import path from "path";
import stringify from "csv-stringify";
import { createWriteStream } from "fs-extra";

import { OrganizationData } from "../data-types";

export async function writeOrganizationData(dataDirpath: string, data: OrganizationData) {
	const ledgersFilepath = path.resolve(dataDirpath, "ledgers.csv");
	const accountsFilepath = path.resolve(dataDirpath, "accounts.csv");
	const tokensFilepath = path.resolve(dataDirpath, "tokens.csv");

	console.warn(`> Writting ledgers data to ${ledgersFilepath}`);
	console.warn(`> Writting ${data.accounts.length} accounts data to ${accountsFilepath}`);

	// Set of the token IDs for which there is at least one account with balance
	const tokensUsed = new Set<string>();
	{
		const ledgersWs = createWriteStream(ledgersFilepath);
		const accountssWs = createWriteStream(accountsFilepath);

		const ledgersStringifier = stringify({
			columns: ["address", "id", "tokenId", "balance"],
			header: true,
		});
		ledgersStringifier.pipe(ledgersWs);

		const accountsStringifier = stringify({ columns: ["address", "id", "role"], header: true });
		accountsStringifier.pipe(accountssWs);

		for (const accInfo of data.accounts) {
			accountsStringifier.write({
				address: accInfo.address,
				id: accInfo.id,
				role: accInfo.role,
			});

			for (const [tokenId, balance] of accInfo.ledger.entries()) {
				tokensUsed.add(tokenId);
				ledgersStringifier.write({
					address: accInfo.address,
					id: accInfo.id,
					tokenId: tokenId,
					balance: balance,
				});
			}
		}

		ledgersStringifier.end();
		await new Promise<void>((resolve) => ledgersWs.on("close", () => resolve()));
		accountsStringifier.end();
		await new Promise<void>((resolve) => accountssWs.on("close", () => resolve()));
	}

	const tokens = data.tokens.filter((t) => tokensUsed.has(t.id));
	console.warn(
		`> Writting ${tokens.length} tokens data to ${tokensFilepath} (removed ${
			data.tokens.length - tokens.length
		} removed)`,
	);

	{
		const ws = createWriteStream(tokensFilepath);
		const stringifier = stringify({ columns: ["id", "symbol", "validFrom", "validUntil"], header: true });
		stringifier.pipe(ws);
		for (const tokenInfo of tokens) {
			stringifier.write({
				id: tokenInfo.id,
				symbol: tokenInfo.symbol,
				validFrom: tokenInfo.validity?.validFrom,
				validUntil: tokenInfo.validity?.validUntil,
			});
		}
		stringifier.end();
		await new Promise<void>((resolve) => ws.on("close", () => resolve()));
	}

	console.log(`  All done!`);
}

// async function main() {
// 	await writeOrganizationData(path.resolve(__dirname, "../../data"), {
// 		tokens: [{ id: "TOTO" }],
// 		accounts: [],
// 	});
// }

// main().catch((error) => {
// 	console.error(`[ERROR] ${error.message}`);
// 	process.exit(1);
// });
