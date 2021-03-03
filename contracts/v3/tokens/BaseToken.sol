pragma solidity >=0.6.0 <0.8.0;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/math/SafeMath.sol";
import "./IBaseToken.sol";

contract BaseToken is IBaseToken, ERC20, Ownable {

	using SafeMath for uint256;

	struct Transaction {
		address sender;
		address recipient;
		uint256 value;
		bool finalized;
	}

	mapping (address => uint256) public override totalBalanceOf;
	mapping (address => uint256) public override tokensLocked;
	mapping (bytes32 => Transaction) public transactions;

	constructor(string memory _name, string memory _symbol) ERC20(_name, _symbol) {

	}

	function organization() external override view returns (address) {
		return owner();
	}

	function statusOf(bytes32 txid) public override view returns (bool exists, bool finalized, uint256 amount)  {
		Transaction memory transaction = transactions[txid];
		exists = txidExists(transaction.sender, transaction.recipient);
		return (exists, transaction.finalized, transaction.value);
	}

	function txidExists(address sender, address recipient) internal pure returns(bool) {
		return sender == address(0) && recipient == address(0) ? false : true;
	}

	function checkLockedTokens(address sender, uint256 amount) internal view {
		require(balanceOf(sender).sub(tokensLocked[sender]) >= amount, "tokens locked");
	}

	function send(bytes32 txid, address sender, address recipient, uint256 value) external onlyOwner override returns (bool){
		checkLockedTokens(sender, value);
		Transaction memory transaction = transactions[txid];
		require(!txidExists(transaction.sender, transaction.recipient), "txid exists");
		transactions[txid] = Transaction (
			sender,
			recipient,
			value,
			false
		);
		_transfer(sender, recipient, value);
		tokensLocked[recipient] = tokensLocked[recipient].add(value);
		emit Sent(sender, recipient, txid, value);
		return true;
	}


	function adjust(bytes32 txid, address from, address to, int256 adjustment) external onlyOwner override returns (bool) {
		Transaction memory transaction = transactions[txid];
		require(txidExists(transaction.sender, transaction.recipient), "txid doesn't exists");
		if (adjustment >= 0) {
			uint256 castedAdjustmet = uint256(adjustment);
			_transfer(from, to, castedAdjustmet);
			checkLockedTokens(from, castedAdjustmet);
			transaction.value = transaction.value.add(castedAdjustmet);
			tokensLocked[from] = tokensLocked[from].add(castedAdjustmet);
		} else {
			uint256 castedAdjustmet = uint256(adjustment * -1);
			_transfer(to, from, castedAdjustmet);
			checkLockedTokens(to, castedAdjustmet);
			transaction.value = transaction.value.sub(castedAdjustmet);
			tokensLocked[to] = tokensLocked[to].sub(castedAdjustmet);
		}
		emit Adjusted(from, to, txid, adjustment);
		return true;
	}

	function finalize(bytes32 txid, address sender, address recipient) external onlyOwner override returns (uint256) {
		Transaction memory transaction = transactions[txid];
		require(txidExists(transaction.sender, transaction.recipient), "txid doesn't exists");
		require(sender == transaction.sender && recipient == transaction.recipient, "address mismatch");
		transaction.finalized = true;
		tokensLocked[recipient] = tokensLocked[recipient].sub(transaction.value);
		emit Finalized(txid, sender, recipient, transaction.value);
		return transaction.value;
	}

    function mint(address account, uint256 amount) external onlyOwner override returns (bool) {
		_mint(account, amount);
		emit Minted(account, amount);
		return true;
	}

	function burn(address account, uint256 amount) external onlyOwner override returns (bool) {
		checkLockedTokens(account, amount);
		_burn(account, amount);
		emit Burned(account, amount);
		return true;
	}
	function transfer(address _to, uint256 _value) public override(ERC20, IERC20) returns (bool success) {
		revert("disabled");
	}

	function transferFrom(address _from, address _to, uint256 _value) public override(ERC20, IERC20) returns (bool success) {
		revert("disabled");
	}

}
