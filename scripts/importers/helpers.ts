const proxyAddresses = require("./proxyMapping.json");
export const mapProxyToAddress = (proxyAddress: string): string => {
	console.log(
		"mapped",
		proxyAddress,
		proxyAddresses[0][`${proxyAddress}`] ? proxyAddresses[0][`${proxyAddress}`] : proxyAddress,
	);
	return proxyAddresses[0][`${proxyAddress}`] ? proxyAddresses[0][`${proxyAddress}`] : proxyAddress;
};

export const mapNewProxyToAddress = (userAddress: string, userAddressesToProxy: any): string => {
	console.log({ mappedAgain: userAddressesToProxy[`${userAddress}`], userAddress });
	return userAddressesToProxy[`${userAddress}`] ? userAddressesToProxy[`${userAddress}`] : userAddress;
};

export function sleepIf(delay: any, nonce: any) {
	if (nonce % 10_000 == 0) {
		const start = new Date().getTime();
		while (new Date().getTime() < start + 60000);
	}

	if (nonce % 100_000 == 0) {
		const start = new Date().getTime();
		while (new Date().getTime() < start + 1800000);
	}
}
