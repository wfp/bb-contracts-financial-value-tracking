import { mergeAccounts } from "./prepAccounts";
import { mergeLedger } from "./prepLedger";
import { mergeTokens } from "./prepTokens";
import { proxyAccount } from "./proxyAccounts";
import { prepAccounting } from "./prepAccounting";

const main = () => {
	mergeAccounts();
	mergeLedger();
	mergeTokens();
	proxyAccount();
	prepAccounting();
};
main();
