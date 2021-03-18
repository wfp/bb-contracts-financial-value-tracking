export const getSigner = (ethers: any, provider: any): any => {
	return new ethers.Wallet("0x022bc1eb791dd409011340b6f2d7bef4d98b51d42160e4e985e0d299014ed768", provider);
}
