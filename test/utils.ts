export const checkAllBalances = async (assert: any, token: any, user: string, balance: string) => {
	const balanceOfUserAfter = await token.balanceOf(user);
	assert.equal(balanceOfUserAfter.toString(), balance, "total balance");
}


interface Accounting {
	totalMinted: string,
	totalBurned: string,
	accountMinted: string,
	accountBurned: string,
	accountBalances: string
}
export const checkTotalAccounting = async(assert: any, token: any, org: any, address: any, accounting: Accounting) => {
	const accountType = await org.role(address);
    const account = await token.totalAccounting()
	const accountingFor = await token.accountingFor(accountType)

	assert.equal(account[0].toString(), accounting.totalMinted)
	assert.equal(account[1].toString(), accounting.totalBurned)
	assert.equal(accountingFor[0].toString(), accounting.accountMinted)
	assert.equal(accountingFor[1].toString(), accounting.accountBurned)
	assert.equal(accountingFor[2].toString(), accounting.accountBalances)

}

export const increaseTime = (ethers: any, time: number) => {
	ethers.provider.send("evm_increaseTime", [time])
	ethers.provider.send("evm_mine")
}
