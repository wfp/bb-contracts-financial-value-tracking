const csv = require("csv-parser");
const fs = require("fs");
import { writeFileSync } from "fs";
const raw: any = [];

export const proxyAccount = () => {
	fs.createReadStream("pre_data/jor/beneficiaries.csv")
		.pipe(csv())
		.on("data", (data: any) => {
			raw.push(data);
		})
		.on("end", () => {
			fs.createReadStream("pre_data/bgd_dhaka/beneficiaries.csv")
				.pipe(csv())
				.on("data", (data: any) => {
					raw.push(data);
				})
				.on("end", () => {
					fs.createReadStream("pre_data/bgd_cox/beneficiaries.csv")
						.pipe(csv())
						.on("data", (data: any) => {
							raw.push(data);
						})
						.on("end", () => {
							const objData: any = [];
							const obj: any = {};
							raw.map((x: any) => {
								const proxy = x.proxy_contract_address;
								obj[`${proxy}`] = x.blockchain_address;
							});
							objData.push(obj);
							writeFileSync(`scripts/importers/proxyMapping.json`, JSON.stringify(Array.from(objData)));
						});
				});
		});
};
