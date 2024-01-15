const csv = require("csv-parser");
const createCsvWriter = require("csv-writer").createObjectCsvWriter;
const fs = require("fs");

// tokenId, tokenName, tokenSymbol, tokenDecimals, tokenMetadata, tokenValidFrom, tokenValidUntil
// id,symbol,validFrom,validUntil
// tokenId, tokenName, tokenSymbol, tokenDecimals, tokenMetadata, tokenValidFrom, tokenValidUntil

export const mergeTokens = () => {
	const combined: any = [];
	fs.createReadStream("pre_data/jor/tokens.csv")
		.pipe(csv())
		.on("data", (data: any) => {
			data.org = "WFP-JOR";
			combined.push(data);
		})
		.on("end", () => {
			fs.createReadStream("pre_data/bgd_dhaka/tokens.csv")
				.pipe(csv())
				.on("data", (data: any) => {
					data.org = "WFP-BGD-DHK";
					combined.push(data);
				})
				.on("end", () => {
					fs.createReadStream("pre_data/bgd_cox/tokens.csv")
						.pipe(csv())
						.on("data", (data: any) => {
							data.org = "WFP-BGD-COX";
							combined.push(data);
						})
						.on("end", () => {
							const csvWriter = createCsvWriter({
								path: "./data/tokens.csv",
								header: [
									{ id: "token_id", title: "id" },
									{ id: "token_id", title: "tokenId" },
									{ id: "token_name", title: "tokenName" },
									{ id: "token_symbol", title: "tokenSymbol" },
									{ id: "token_decimals", title: "tokenDecimals" },
									{ id: "token_metadata", title: "tokenMetadata" },
									{ id: "token_valid_from", title: "validFrom" },
									{ id: "token_valid_until", title: "validUntil" },
									{ id: "org", title: "org" },
								],
							});
							csvWriter
								.writeRecords(combined) // returns a promise
								.then(() => {
									console.log("...Done");
								});
						});
				});
		});
};
