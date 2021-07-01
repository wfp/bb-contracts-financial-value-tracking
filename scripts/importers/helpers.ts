const proxyAddresses = require("./proxyMapping.json")

export const mapProxyToAddress = (proxyAddress: string): string => {
	console.log("mapped", proxyAddress, proxyAddresses[0][`${proxyAddress}`] ? proxyAddresses[0][`${proxyAddress}`] : proxyAddress)
	return proxyAddresses[0][`${proxyAddress}`] ? proxyAddresses[0][`${proxyAddress}`] : proxyAddress
}
