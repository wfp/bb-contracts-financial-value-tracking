const csv = require("csv-parser");
const createCsvWriter = require("csv-writer").createObjectCsvWriter;
const fs = require("fs");

export const mergeLedger = () => {
	const combined: any = [];
	fs.createReadStream(
		"pre_data/jor/token 0x0c21ed9d2e519cefee79b3ace91923922e2e11296beecf4268b68dbb3b701044/beneficiary_ledgers.csv",
	)
		.pipe(csv())
		.on("data", (data: any) => {
			data.address = data.proxy_contract_address;
			data.id = data.token_id;

			if (data.address) {
				combined.push(data);
			}
		})
		.on("end", () => {
			fs.createReadStream(
				"pre_data/jor/token 0x0c21ed9d2e519cefee79b3ace91923922e2e11296beecf4268b68dbb3b701044/vendors_ledgers.csv",
			)
				.pipe(csv())
				.on("data", (data: any) => {
					data.address = data.blockchain_address;
					data.id = data.token_id;
					if (data.address) {
						combined.push(data);
					}
				})

				.on("end", () => {
					fs.createReadStream(
						"pre_data/bgd_dhaka/token 0x68aff4779c294ab9ffd0ff223a55d1653023f0b0d74df6409321d1938da06dad/vendors_ledgers.csv",
					)
						.pipe(csv())
						.on("data", (data: any) => {
							data.address = data.blockchain_address;
							data.id = data.token_id;
							if (data.address) {
								combined.push(data);
							}
						})
						.on("end", () => {
							fs.createReadStream(
								"pre_data/bgd_cox/token 0xf632c5505d17a20fd8f80a0e7cc2d9667eb0c036c4f246a68754a38cdde5ab36/beneficiaries_ledgers.csv",
							)
								.pipe(csv())
								.on("data", (data: any) => {
									data.address = data.proxy_contract_address;
									data.id = data.token_id;
									if (data.address) {
										combined.push(data);
									}
								})
								.on("end", () => {
									fs.createReadStream(
										"pre_data/bgd_cox/token 0xf632c5505d17a20fd8f80a0e7cc2d9667eb0c036c4f246a68754a38cdde5ab36/vendors_ledgers.csv",
									)
										.pipe(csv())
										.on("data", (data: any) => {
											data.address = data.blockchain_address;
											data.id = data.token_id;
											if (data.address) {
												combined.push(data);
											}
										})
										.on("end", () => {
											fs.createReadStream(
												"pre_data/bgd_cox/token 0xf28a3c12fdedb894ede7cc8d92d4eecff92d7dffafb9b5c7855e9a46ce7673f0/vendors_ledgers.csv",
											)
												.pipe(csv())
												.on("data", (data: any) => {
													data.address = data.blockchain_address;
													data.id = data.token_id;
													if (data.address) {
														combined.push(data);
													}
												})
												.on("end", () => {
													fs.createReadStream(
														"pre_data/bgd_cox/token 0xcf4c6e3c94dab2172a41772b3ac1f8efec7f621ed9994e4996e4f4f2f9892bba/beneficiaries_ledgers.csv",
													)
														.pipe(csv())
														.on("data", (data: any) => {
															data.address = data.proxy_contract_address;
															data.id = data.token_id;
															if (data.address) {
																combined.push(data);
															}
														})
														.on("end", () => {
															fs.createReadStream(
																"pre_data/bgd_cox/token 0xcf4c6e3c94dab2172a41772b3ac1f8efec7f621ed9994e4996e4f4f2f9892bba/vendors_ledgers.csv",
															)
																.pipe(csv())
																.on("data", (data: any) => {
																	data.address = data.blockchain_address;
																	data.id = data.token_id;
																	if (data.address) {
																		combined.push(data);
																	}
																})
																.on("end", () => {
																	fs.createReadStream(
																		"pre_data/bgd_cox/token 0xaad901f0f97e4598c8a0f9a80587364fe2f613b5e3bf3040d326fc7e914eebe3/beneficiaries_ledgers.csv",
																	)
																		.pipe(csv())
																		.on("data", (data: any) => {
																			data.address = data.proxy_contract_address;
																			data.id = data.token_id;
																			if (data.address) {
																				combined.push(data);
																			}
																		})
																		.on("end", () => {
																			fs.createReadStream(
																				"pre_data/bgd_cox/token 0xaad901f0f97e4598c8a0f9a80587364fe2f613b5e3bf3040d326fc7e914eebe3/vendors_ledgers.csv",
																			)
																				.pipe(csv())
																				.on("data", (data: any) => {
																					data.address =
																						data.blockchain_address;
																					data.id = data.token_id;
																					if (data.address) {
																						combined.push(data);
																					}
																				})

																				.on("end", () => {
																					fs.createReadStream(
																						"pre_data/bgd_cox/token 0x6042712d7646e642d1de3db7b424c151bdb03391a4bdbb98a1c38f3c32fa000a/vendors_ledgers.csv",
																					)
																						.pipe(csv())
																						.on("data", (data: any) => {
																							data.address =
																								data.blockchain_address;
																							data.id = data.token_id;
																							if (data.address) {
																								combined.push(data);
																							}
																						})
																						.on("end", () => {
																							fs.createReadStream(
																								"pre_data/bgd_cox/token 0x6042712d7646e642d1de3db7b424c151bdb03391a4bdbb98a1c38f3c32fa000a/beneficiaries_ledgers.csv",
																							)
																								.pipe(csv())
																								.on(
																									"data",
																									(data: any) => {
																										data.address =
																											data.proxy_contract_address;
																										data.id =
																											data.token_id;

																										if (
																											data.address
																										) {
																											combined.push(
																												data,
																											);
																										}
																									},
																								)
																								.on("end", () => {
																									fs.createReadStream(
																										"pre_data/bgd_cox/token 0x6c61b53961f64273f8b346af26adc7711be6a6132faeccc4f321a0cf87d7a983/vendors_ledgers.csv",
																									)
																										.pipe(csv())
																										.on(
																											"data",
																											(
																												data: any,
																											) => {
																												data.address =
																													data.blockchain_address;
																												data.id =
																													data.token_id;

																												if (
																													data.address
																												) {
																													combined.push(
																														data,
																													);
																												}
																											},
																										)
																										.on(
																											"end",
																											() => {
																												fs.createReadStream(
																													"pre_data/bgd_cox/token 0x6c61b53961f64273f8b346af26adc7711be6a6132faeccc4f321a0cf87d7a983/beneficiaries_ledgers.csv",
																												)
																													.pipe(
																														csv(),
																													)
																													.on(
																														"data",
																														(
																															data: any,
																														) => {
																															data.address =
																																data.proxy_contract_address;
																															data.id =
																																data.token_id;

																															if (
																																data.address
																															) {
																																combined.push(
																																	data,
																																);
																															}
																														},
																													)
																													.on(
																														"end",
																														() => {
																															fs.createReadStream(
																																"pre_data/bgd_cox/token 0x3ddb37c3d90782f3df331e34fa400adef6288a5cf2a660f22b86b92a14bd029e/vendors_ledgers.csv",
																															)
																																.pipe(
																																	csv(),
																																)
																																.on(
																																	"data",
																																	(
																																		data: any,
																																	) => {
																																		data.address =
																																			data.blockchain_address;
																																		data.id =
																																			data.token_id;

																																		if (
																																			data.address
																																		) {
																																			combined.push(
																																				data,
																																			);
																																		}
																																	},
																																)
																																.on(
																																	"end",
																																	() => {
																																		const csvWriter =
																																			createCsvWriter(
																																				{
																																					path: "./data/ledgers.csv",
																																					header: [
																																						{
																																							id: "address",
																																							title: "address",
																																						},
																																						{
																																							id: "id",
																																							title: "id",
																																						},
																																						{
																																							id: "token_id",
																																							title: "tokenId",
																																						},
																																						{
																																							id: "balance",
																																							title: "balance",
																																						},
																																					],
																																				},
																																			);
																																		csvWriter
																																			.writeRecords(
																																				combined,
																																			) // returns a promise
																																			.then(
																																				() => {
																																					console.log(
																																						"...Done",
																																					);
																																				},
																																			);
																																	},
																																);
																														},
																													);
																											},
																										);
																								});
																						});
																				});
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
