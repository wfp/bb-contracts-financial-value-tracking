export const checkAllBalances = async (assert: any, token: any, user: string, balances: Array<string>) => {
	const balanceOfUserAfter = await token.totalBalanceOf(user);
	const freeBalanceOfUserAfter = await token.freeBalanceOf(user);
	const lockedBalanceOfUserAfter = await token.lockedBalanceOf(user);


	assert.equal(balanceOfUserAfter.toString(), balances[0], "total balance");
	assert.equal(freeBalanceOfUserAfter.toString(), balances[1], "free balance");
	assert.equal(lockedBalanceOfUserAfter.toString(), balances[2], "locked balance");
}


export const checkStatusOfTx = async (assert: any, token: any, txid: string, results: Array<string | boolean>) => {
	const statusOfTx = await token.statusOf(txid);
	assert.equal(statusOfTx.exists, results[0]);
	assert.equal(statusOfTx.finalized, results[1]);
	assert.equal(statusOfTx.amount.toString(), results[2]);
}

interface Accounting {
	totalMinted: string,
	totalBurned: string,
	accountMinted: string,
	accountBurned: string,
	accountBalances: string
}
export const checkTotalAccounting = async(assert: any, token: any, accounting: Accounting) => {
	const accountType = await token.addressType();
    const account = await token.accounting()
	const totalMinted = await token.totalMintedForAccountType(accountType)
	const totalBurned = await token.totalBurnedForAccountType(accountType)
	const totalBalance = await token.totalBalanceForAccountType(accountType)

	assert.equal(account[0].toString(), accounting.totalMinted)
	assert.equal(account[1].toString(), accounting.totalBurned)
	assert.equal(totalMinted.toString(), accounting.accountMinted)
	assert.equal(totalBurned.toString(), accounting.accountBurned)
	assert.equal(totalBalance.toString(), accounting.accountBalances)

}
