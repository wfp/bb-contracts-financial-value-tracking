const TOKEN = require("../build/contracts/BaseToken.json");


contract("AgencyRegistry", (accounts) => {
	const [bob, alice, charlie, dave] = accounts;
	let token

	beforeEach(async () => {
		token = await TOKEN.new("test", "test")
	});
})
