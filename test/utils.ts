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
