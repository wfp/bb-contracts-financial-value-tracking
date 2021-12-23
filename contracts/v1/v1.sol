pragma solidity ^0.4.18;

contract BuildingBlocksV1{

	address public dest; //An address that is used to store the dest contract in dispatcher.sol

	//Address of Owner
	address owner;
	//Accounts and their authorisations
	mapping(address=>bool) authorised;
	//Beneficiary Accounts
	mapping(address=>account) beneficiaries;
	//Vendor Accounts
	mapping(address=>account) vendors;

	//All data structures
	struct subAccount{
		uint amount; //amount of tokens in this subaccount
		mapping(uint=>bytes32) meta;
	}
	struct account{
		string identifier; //optional identifier
		uint openTime; //time before which account cannot be spent from
		uint closeTime; //time after which account cannot be spent from
		mapping(uint=>bytes32) meta;
		mapping(string=>subAccount) balances; //Key is a string denoting the name of the sub account 'cash', 'food' etc..
	}

	//modifier that only_owner can call this function
	modifier only_owner(){
		if(msg.sender == owner){
			_;
		} else {
			ErrNotOwner(msg.sender);
		}
	}
	//modifier checks on authorisation to top up.
	modifier only_authorised(){
		if(authorised[msg.sender] == true) {
			_;
		} else {
			ErrNotAuthorised(msg.sender);
		}
	}

	//can only be called by vendor accounts.
	modifier only_vendor(){
		if(vendors[msg.sender].meta[0] == 1) {
			_;
		} else {
			ErrorNotVendor(msg.sender);
		}
	}

	//Works similar to a constructor and is called by dispatcher.sol
	function initialize() public{
		//authorised[msg.sender] = true;
	}


	//Adds an address to the list of authorised addresses
	function addAuthorised(address _authorised)
	public
	only_owner
	returns(bool o_success){
		authorised[_authorised] = true;
		return true;
	}

	function removeAuthorised(address _authorised)
	only_owner
	returns(bool o_success)
	{
		authorised[_authorised] = false;
		RemovedAuthorised(_authorised);
		return true;
	}

	function topUpBatch(address[] _beneficiaries,uint[] _amounts,string _type, uint _newStart, uint _newExpire)
	public
	only_authorised
	returns(bool o_success)
	{
		for(uint i=0;i<_beneficiaries.length;i++){
			var beneficiary = beneficiaries[_beneficiaries[i]];
			beneficiary.openTime = _newStart;
			beneficiary.closeTime = _newExpire;
			beneficiary.balances[_type].amount += _amounts[i];
		}
		TopUpBatch(_beneficiaries[0]);
		return true;
	}

	//This initialises a new account or re-activates an old account with a new start time
	//and a new expiry time for the balances. This should be done every time a new cycle begins.
	//balances which expired in previous cycles will be rolled into the new balance.
	function topUpCycle(address _beneficiary,uint _amount,string _type, uint _newStart, uint _newExpire)
	public
	only_authorised
	returns(bool o_success)
	{
		var beneficiary = beneficiaries[_beneficiary];
		beneficiary.openTime = _newStart;
		beneficiary.closeTime = _newExpire;
		beneficiary.balances[_type].amount += _amount;
		TopUp(_beneficiary,msg.sender,_amount,_type);
		return true;
	}
	//A 'super' function which allows you to set the beneficiary account balances, start date, and expiry to
	//any value.
	function admin(address _beneficiary,uint _newAmount,string _type, uint _newStart, uint _newExpire)
	public
	only_authorised
	returns(bool o_success)
	{
		var beneficiary = beneficiaries[_beneficiary];
		beneficiary.openTime = _newStart;
		beneficiary.closeTime = _newExpire;
		beneficiary.balances[_type].amount = _newAmount;
		AdminAccess(_beneficiary,msg.sender,_newAmount,_type);
		return true;
	}

	//Spends the beneficiarys balance if they have entitlements that are currently spendable
	function spendBalance(address _vendor, uint _amount, string _type)
	public
	returns(bool o_success)
	{
		var beneficiary = beneficiaries[msg.sender];
		if (beneficiary.openTime > now) {
			ErrNotOpen(msg.sender,_vendor,_amount,_type);
			return false;
		}
		if (beneficiary.closeTime <= now) {
			ErrClosed(msg.sender,_vendor,_amount,_type);
			return false;
		}
		if (beneficiary.balances[_type].amount < _amount) {
			ErrInsufficient(msg.sender,_vendor,_amount,_type);
			return false;
		}
		beneficiary.balances[_type].amount -= _amount;
		vendors[_vendor].balances[_type].amount += _amount;
		Transfer(msg.sender,_vendor,_amount,_type);
		return true;
	}
	//useful function returns the current time according to the node.
	function getTime()
	public
	constant
	returns(uint o_time)
	{
		return now;
	}

	//Returns a balance of the beneficiary given an address and a _type (food/cash etc..)
	function getBalance(address _beneficiary, string _type)
	public
	constant
	returns(uint o_balance)
	{
		return beneficiaries[_beneficiary].balances[_type].amount;
	}

	//Returns the current expiry time of the beneficiaries balance
	function getExpiry(address _beneficiary)
	public
	constant
	returns(uint o_closeTime)
	{
		return beneficiaries[_beneficiary].closeTime;
	}

	//Returns the open time of beneficiaries balance
	function getOpenTime(address _beneficiary)
	public
	constant
	returns(uint o_openTime)
	{
		return beneficiaries[_beneficiary].openTime;
	}

	//returns vendor balances when passed an address and a purchase type.
	function getVendorAccountBalances(address _vendor,string _type)
	public
	constant
	returns(uint o_amount)
	{
		return vendors[_vendor].balances[_type].amount;
	}

	//Reversal Functions
	//Adds an address to a pre-approved list which makes available certain functions.
	function addVendor(address _vendor)
	public
	only_authorised
	returns(bool o_success)
	{
		vendors[_vendor].meta[0] = bytes32(1);
		AddedVendor(_vendor);
		return true;
	}

	//Removes an address from a list
	function removeVendor(address _vendor)
	public
	only_authorised
	returns(bool o_success)
	{
		vendors[_vendor].meta[0] = bytes32(0);
		RemovedVendor(_vendor);
		return true;
	}

	//used by vendor to reclaim his balance
	function reclaimVendorBalance(uint _amount, string _type)
	public
	only_vendor
	returns (bool o_succcess)
	{
		if(vendors[msg.sender].balances[_type].amount >= _amount){
			vendors[msg.sender].balances[_type].amount -= _amount;
			ReclaimedVendorBalance(msg.sender, _amount, _type);
			return true;
		}
		else {
			NotEnoughResources(msg.sender, _amount, _type);
		}
	}

	//add a balance to vendor by WFP
	function addVendorBalance(address _vendor, uint _amount, string _type)
	public
	only_authorised
	returns (bool o_succcess)
	{
		vendors[_vendor].balances[_type].amount += _amount;
		AddedVendorBalance(_vendor, _amount, _type);
		return true;
	}

	//send money from vendor to beneficiary
	function reverse(address _beneficiary, uint _amount, string _type)
	public
	only_vendor
	returns (bool o_succcess)
	{
		if(vendors[msg.sender].balances[_type].amount >= _amount){
			vendors[msg.sender].balances[_type].amount -= _amount;
			beneficiaries[_beneficiary].balances[_type].amount += _amount;
			Reversed(_beneficiary, msg.sender, _amount, _type);
			return true;
		}
		else{
			NotEnoughResources(msg.sender, _amount, _type);
		}
	}
	// used by beneficiary to unload money from his account
	function unload(uint _amount, string _type)
	public
	returns (bool o_succcess)
	{
		if(beneficiaries[msg.sender].balances[_type].amount >= _amount){
			beneficiaries[msg.sender].balances[_type].amount -= _amount;
			Unloaded(msg.sender, _amount, _type);
			return true;
		}
		else{
			NotEnoughResources(msg.sender, _amount, _type);
		}

	}
	//returns true if address _query is vendor
	function getVendor(address _query)
	public
	constant
	returns(bool _isVendor)
	{
		if(vendors[_query].meta[0] == 1){
			return true;
		}
	}
	//returns the owner of the contract
	function getOwner()
	public
	constant
	returns(address o_owner)
	{
		return owner;
	}
	//returns true if address is on the authorised list
	function getAuthorised(address _account)
	public
	constant
	returns(bool o_isAuthorised)
	{
		var auth = authorised[_account];
		return auth;
	}

	//Events
	event TopUpBatch(address _beneficiary1);
	event NotEnoughResources(address _sender, uint _amount, string _type);
	event AddedVendorBalance(address indexed _vendor, uint256 _value, string _type);
	event RemovedVendor(address _vendor);
	event RemovedAuthorised(address _authorized);
	event Reversed(address indexed _beneficiary, address indexed _author, uint256 _value, string _type);
	event Unloaded(address indexed _beneficiary, uint256 _value, string _type);
	event ReclaimedVendorBalance(address indexed _vendor, uint256 _value, string _type);
	event ErrorNotVendor(address indexed _sender);
	event AddedVendor(address _vendor);
	event Transfer(address indexed _from, address indexed _to, uint256 _value, string _type);
	event TopUp(address indexed _recipient, address indexed _author, uint256 _value, string _type);
	event AdminAccess(address indexed _recipient, address indexed _author, uint256 _value, string _type);
	event ErrNotOwner(address indexed _sender);
	event ErrNotAuthorised(address indexed _sender);
	event ErrNotOpen(address indexed _from, address indexed _to, uint256 _value, string _type);
	event ErrClosed(address indexed _from, address indexed _to, uint256 _value, string _type);
	event ErrInsufficient(address indexed _from, address indexed _to, uint256 _value, string _type);
}
