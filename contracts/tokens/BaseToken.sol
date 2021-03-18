// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

import "@openzeppelin/contracts/math/SafeMath.sol";
import "@openzeppelin/contracts/math/SignedSafeMath.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

import "../interfaces/IBaseToken.sol";
import "../interfaces/IOrganization.sol";


contract BaseToken is IBaseToken, ERC20 {
	using SafeMath for uint256;
	using SignedSafeMath for int256;

	struct Accounting {
		mapping(bytes32 => uint256) minted;
  		mapping(bytes32 => uint256) burned;
  		mapping(bytes32 => int256) balances;
  		uint256 totalMinted;
  		uint256 totalBurned;
  		uint256 totalLocked;
	}

	Accounting private _accounting;

    mapping (address => uint256) private _lockedBalances;

	IOrganization private immutable _organization;

    /**
     * @dev Throws if called by any account other than the organization.
     */
    modifier onlyOrganization() {
        require(organization() == _msgSender(), "ERC20: caller is not the organization");
        _;
    }

    /**
     * @dev Throws if called by any account that is not an admin in the organization
     */
    modifier onlyOrgAdmin() {
        require(_organization.isAdmin(_msgSender()), "ERC20: caller is not an organization admin");
        _;
    }

	constructor(string memory _name, string memory _symbol, address _org) ERC20(_name, _symbol) {
		_setupDecimals(2);
		_organization = IOrganization(_org);
	}

    /**
     * @dev See {IBaseToken-organization}.
     */
	function organization() public view override returns (address) {
		return address(_organization);
	}

    /**
     * @dev See {IBaseToken-freeBalanceOf}.
     */
	function freeBalanceOf(address account) public view override returns (uint256) {
		return balanceOf(account).sub(lockedBalanceOf(account));
	}

    /**
     * @dev See {IBaseToken-lockedBalanceOf}.
     */
	function lockedBalanceOf(address account) public view override returns (uint256) {
		return _lockedBalances[account];
	}

    /**
     * @dev See {IBaseToken-totalAccounting}.
     */
	function totalAccounting() public view override returns(uint256 minted, uint256 burned, uint256 locked) {
		return (_accounting.totalMinted, _accounting.totalBurned, _accounting.totalLocked);
	}

    /**
     * @dev See {IBaseToken-totalAccounting}.
     */
	function accountingFor(bytes32 role) public view override returns(uint256 minted, uint256 burned, int256 balances) {
		return (_accounting.minted[role], _accounting.burned[role], _accounting.balances[role]);
	}

    /**
     * @dev `transfer`s are disabled ; they should come from the `organization` contract
     */
	function transfer(address _to, uint256 _value) public pure override(ERC20, IERC20) returns (bool) {
		_to;
		_value;
		revert("disabled");
	}

    /**
     * @dev `transfer`s are disabled ; they should come from the `organization` contract
     */
	function transferFrom(address _from, address _to, uint256 _value) public pure override(ERC20, IERC20) returns (bool) {
		_from;
		_to;
		_value;
		revert("disabled");
	}

    /**
     * @dev See {IBaseToken-send}.
     */
	function send(address sender, address recipient, uint256 value) external onlyOrganization override returns (bool){
		_transfer(sender, recipient, value);
		return true;
	}

    /**
     * @dev See {IBaseToken-lock}.
     */
    function lock(address account, uint256 amount) external onlyOrganization override returns (bool) {
		_lock(account, amount);
		return true;
	}

    /**
     * @dev See {IBaseToken-unlock}.
     */
    function unlock(address account, uint256 amount) external onlyOrganization override returns (bool) {
		_unlock(account, amount);
		return true;
	}

    /**
     * @dev See {IBaseToken-mint}.
     */
    function mint(address account, uint256 amount) external onlyOrganization override returns (bool) {
		_mint(account, amount);
		emit Minted(account, amount);
		return true;
	}

    /**
     * @dev See {IBaseToken-burn}.
     */
	function burn(address account, uint256 amount) external onlyOrganization override returns (bool) {
		_burn(account, amount);
		emit Burned(account, amount);
		return true;
	}

	function _role(address _account) internal view returns (bytes32) {
		if (_account == address(0x0)) {
			return bytes32(0x0);
		}
		return _organization.role(_account);
	}

	/**
	 * @dev Using the _beforeTokenTransfer hook to update the accounting data:
	 *   - Token transfers **cannot** be from or to the `0x0` address
	 *   - This means that any transfer from `0x0` is a mint, and to `0x0` is a burn
	 */
    function _beforeTokenTransfer(address from, address to, uint256 amount) internal virtual override {
		// If it's not minting tokens, check the free-balance first
		if (from != address(0x0)) {
			require(amount <= freeBalanceOf(from), "ERC20: transfer amount exceeds free balance");
		}

		bytes32 fromRole = _role(from);
		bytes32 toRole = _role(to);

		// Ensure that the transfer is authorized for standard transfers (ie. not mint or burn)
		if (from != address(0x0) && to != address(0x0)) {
			require(_organization.isTransferAuthorized(fromRole, toRole), "ERC20: transfer is not authorized");
		}

		if (from == address(0x0)) {
			// Minting new tokens
			_accounting.totalMinted = _accounting.totalMinted.add(amount);
			_accounting.minted[toRole] = _accounting.minted[toRole].add(amount);

		} else {
			_accounting.balances[fromRole] = _accounting.balances[fromRole].sub(int256(amount));
		}

		if (to == address(0x0)) {
			// Burning tokens
			_accounting.totalBurned = _accounting.totalBurned.add(amount);
			_accounting.burned[fromRole] = _accounting.burned[fromRole].add(amount);
		} else {
			_accounting.balances[toRole] = _accounting.balances[toRole].add(int256(amount));
		}
	}

	function _lock(address account, uint256 amount) internal {
        require(account != address(0), "ERC20: lock from the zero address");
		require(amount <= freeBalanceOf(account), "ERC20: lock amount exceeds free balance");

		_lockedBalances[account] = _lockedBalances[account].add(amount);
		_accounting.totalLocked = _accounting.totalLocked.add(amount);

		emit Locked(account, amount);
	}

	function _unlock(address account, uint256 amount) internal {
        require(account != address(0), "ERC20: unlock from the zero address");

		_lockedBalances[account] = _lockedBalances[account].sub(amount, "ERC20: unlock amount exceeds locked balance");
		_accounting.totalLocked = _accounting.totalLocked.sub(amount);

		emit Unlocked(account, amount);
	}
}
