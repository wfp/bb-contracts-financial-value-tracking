const csv = require("csv-parser");
const createCsvWriter = require("csv-writer").createObjectCsvWriter;
const fs = require("fs");

export const prepAccounting = () => {
	const combined: any = [];
	fs.createReadStream(
		"pre_data/jor/token 0x64d20dab64c37d35c00aa38838ae18d53aea89e358eeb95268846520ab9399ab/accounting.csv",
	)
		.pipe(csv())
		.on("data", (data: any) => {
			combined.push(data);
		})
		.on("end", () => {
			fs.createReadStream(
				"pre_data/bgd_dhaka/token 0x84b5af832992681d583883cd21b931dec4ea465145dc2294b9b9825304488dc2/accounting.csv",
			)
				.pipe(csv())
				.on("data", (data: any) => {
					combined.push(data);
				})
				.on("end", () => {
					fs.createReadStream(
						"pre_data/bgd_cox/token 0x4f46ab8cabc31af7f4873d986393e911f774079620689f1fcb7e9c1203fa19bc /accounting.csv",
					)
						.pipe(csv())
						.on("data", (data: any) => {
							combined.push(data);
						})
						.on("end", () => {
							fs.createReadStream(
								"pre_data/bgd_cox/token 0x6ab3d53a91074072ac0852d1cfc61097aec34e43e5eabcd6ca3d3814b068d1c5 /accounting.csv",
							)
								.pipe(csv())
								.on("data", (data: any) => {
									combined.push(data);
								})
								.on("end", () => {
									fs.createReadStream(
										"pre_data/bgd_cox/token 0x6f498dafe6edf1efb8104906cca0fe14a3666b7184b6ea73f656bd2c14b6a17b/accounting.csv",
									)
										.pipe(csv())
										.on("data", (data: any) => {
											combined.push(data);
										})
										.on("end", () => {
											fs.createReadStream(
												"pre_data/bgd_cox/token 0x59ad8ec727cb8a095b49ab6f56462e7be36ffc9e3bd46811de9858f69109dceb /accounting.csv",
											)
												.pipe(csv())
												.on("data", (data: any) => {
													combined.push(data);
												})
												.on("end", () => {
													fs.createReadStream(
														"pre_data/bgd_cox/token 0x64f3376c5bb39d6b4fa1726b27828cc4707de079edbd244deacd52886d1db90d/accounting.csv",
													)
														.pipe(csv())
														.on("data", (data: any) => {
															combined.push(data);
														})
														.on("end", () => {
															fs.createReadStream(
																"pre_data/bgd_cox/token 0xb5de5e4f4206912fa64953f2a07a922c4e6fe108df636e1070159b4483f07ce8/accounting.csv",
															)
																.pipe(csv())
																.on("data", (data: any) => {
																	combined.push(data);
																})

																.on("end", () => {
																	const csvWriter = createCsvWriter({
																		path: "./data/accounting.csv",
																		header: [
																			{ id: "token", title: "tokenId" },
																			{ id: "role", title: "role" },
																			{ id: "minted", title: "minted" },
																			{ id: "burned", title: "burned" },
																			{ id: "spend_in", title: "spendIn" },
																			{ id: "spend_out", title: "spendOut" },
																			{ id: "adjust_in", title: "adjustIn" },
																			{ id: "adjust_out", title: "adjustOut" },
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
										});
								});
						});
				});
		});
};
