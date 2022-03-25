const csv = require("csv-parser");
const createCsvWriter = require("csv-writer").createObjectCsvWriter;
const fs = require("fs");

export const mergeAccounts = () => {
	const combined: any = [];
	fs.createReadStream("pre_data/jor/beneficiaries.csv")
		.pipe(csv())
		.on("data", (data: any) => {
			data.address = data.proxy_contract_address;
			data.role = data.beneficiary_role_hash;
			data.id = data.beneficiary_role_hash;
			data.org = "WFP-JOR";
			combined.push(data);
		})
		.on("end", () => {
			fs.createReadStream("pre_data/jor/vendors.csv")
				.pipe(csv())
				.on("data", (data: any) => {
					data.address = data.blockchain_address;
					data.role = data.vendor_role_hash;
					data.id = data.vendor_role_hash;
					data.org = "WFP-JOR";

					combined.push(data);
				})
				.on("end", () => {
					fs.createReadStream("pre_data/bgd_dhaka/vendors.csv")
						.pipe(csv())
						.on("data", (data: any) => {
							data.address = data.blockchain_address;
							data.role = data.vendor_role_hash;
							data.id = data.vendor_role_hash;
							data.org = "WFP-BGD-DHK";

							combined.push(data);
						})
						.on("end", () => {
							fs.createReadStream("pre_data/bgd_dhaka/beneficiaries.csv")
								.pipe(csv())
								.on("data", (data: any) => {
									data.address = data.proxy_contract_address;
									data.role = data.beneficiary_role_hash;
									data.id = data.beneficiary_role_hash;
									data.org = "WFP-BGD-DHK";

									combined.push(data);
								})

								.on("end", () => {
									fs.createReadStream("pre_data/bgd_cox/vendors.csv")
										.pipe(csv())
										.on("data", (data: any) => {
											data.address = data.blockchain_address;
											data.role = data.vendor_role_hash;
											data.id = data.vendor_role_hash;
											data.org = "WFP-BGD-COX";

											combined.push(data);
										})
										.on("end", () => {
											fs.createReadStream("pre_data/bgd_cox/beneficiaries.csv")
												.pipe(csv())
												.on("data", (data: any) => {
													data.address = data.proxy_contract_address;
													data.role = data.beneficiary_role_hash;
													data.id = data.beneficiary_role_hash;
													data.org = "WFP-BGD-COX";

													combined.push(data);
												})

												.on("end", () => {
													const csvWriter = createCsvWriter({
														path: "./data/accounts.csv",
														header: [
															{ id: "address", title: "address" },
															{ id: "role", title: "id" },
															{ id: "role", title: "role" },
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
						});
				});
		});
};
