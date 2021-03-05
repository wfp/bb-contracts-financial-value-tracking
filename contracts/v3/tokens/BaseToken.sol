pragma solidity >=0.6.0 <0.8.0;

import "./ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/math/SafeMath.sol";
import "hardhat/console.sol";
import "./IBaseToken.sol";

contract BaseToken is IBaseToken, ERC20, Ownable {

	using SafeMath for uint256;

	struct Transaction {
		address sender;
		address recipient;
		uint256 value;
		bool finalized;
	}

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
		return sender != address(0) && recipient != address(0);
	}

	function totalBalanceOf(address account) public view override returns (uint) {
		return _balances[account].add(tokensLocked[account]);
	}

	function freeBalanceOf(address account) public view returns (uint) {
		return _balances[account];
	}

	function lockedBalanceOf(address account) public view returns (uint) {
		return tokensLocked[account];
	}

	function _lock(address account, uint256 amount) internal {
		_balances[account] = _balances[account].sub(amount);
		tokensLocked[account] = tokensLocked[account].add(amount);
	}

	function _unlock(address account, uint256 amount) internal {
		_balances[account] = _balances[account].add(amount);
		tokensLocked[account] = tokensLocked[account].sub(amount);
	}

	function send(bytes32 txid, address sender, address recipient, uint256 value) external onlyOwner override returns (bool){
		Transaction memory transaction = transactions[txid];
		require(!txidExists(transaction.sender, transaction.recipient), "txid exists");
		transactions[txid] = Transaction (
			sender,
			recipient,
			value,
			false
		);
		_transfer(sender, recipient, value);
		_lock(recipient, value);
		emit Sent(sender, recipient, txid, value);
		return true;
	}


	function adjust(bytes32 txid, address from, address to, int256 adjustment) external onlyOwner override returns (bool) {
		Transaction storage transaction = transactions[txid];
		require(txidExists(transaction.sender, transaction.recipient), "txid doesn't exists");
		require(transaction.sender == from && transaction.recipient == to && !transaction.finalized, "incorrect tx assumption");
		if (adjustment >= 0) {
			uint256 castedAdjustmet = uint256(adjustment);
			_transfer(from, to, castedAdjustmet);
			_lock(to, castedAdjustmet);
			// should we call finalize?
			transaction.value = transaction.value.add(castedAdjustmet);
		} else {
			uint256 castedAdjustmet = uint256(adjustment * -1);
			_unlock(to, castedAdjustmet);
			_transfer(to, from, castedAdjustmet);
			// should we call finalize?
			transaction.value = transaction.value.sub(castedAdjustmet);
		}
		emit Adjusted(from, to, txid, adjustment);
		return true;
	}

	function finalize(bytes32 txid, address sender, address recipient) external onlyOwner override returns (uint256) {
		Transaction storage transaction = transactions[txid];
		require(txidExists(transaction.sender, transaction.recipient), "txid doesn't exists");
		require(sender == transaction.sender && recipient == transaction.recipient, "address mismatch");
		require(!transaction.finalized, "tx already finalized");
		transaction.finalized = true;
		_unlock(recipient, transaction.value);
		emit Finalized(txid, sender, recipient, transaction.value);
		return transaction.value;
	}

    function mint(address account, uint256 amount) external onlyOwner override returns (bool) {
		_mint(account, amount);
		emit Minted(account, amount);
		return true;
	}

	function burn(address account, uint256 amount) external onlyOwner override returns (bool) {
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
