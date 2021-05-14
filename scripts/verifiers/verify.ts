import { verifyBalances } from "./balances";
import { verifyOrgs } from "./organization";
import { verifyRoles } from "./roles";
import { verifyTokens } from "./token";

const verify = async () => {
	await verifyBalances();
	await verifyOrgs();
	await verifyRoles();
	await verifyTokens();
	console.log("all verifications ran no complaints")
};

verify()
