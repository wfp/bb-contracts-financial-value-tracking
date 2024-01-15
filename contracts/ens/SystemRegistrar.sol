// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;
pragma experimental ABIEncoderV2;

// https://github.com/ensdomains/ens/releases/tag/v0.6.0
// ENS core contracts - v0.6.0
// https://github.com/ensdomains/ens/tree/ff0f41747c05f1598973b0fe7ad0d9e09565dfcd
import "@ensdomains/ens/contracts/ENSRegistry.sol";
import "@ensdomains/ens/contracts/ENS.sol";

// https://github.com/ensdomains/resolvers/releases/tag/v0.3.0
// A collection of resolvers contracts for ENS domains - v0.3.0
// https://github.com/ensdomains/resolvers/tree/f7d62ab04bfe1692a4344f6f1d31ff81315a98c3
import "@ensdomains/resolvers/contracts/profiles/AddrResolver.sol";

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/EnumerableSet.sol";
import "@openzeppelin/contracts/math/SafeMath.sol";

import "./RestrictedResolver.sol";
import "./RoleResolver.sol";
import "../TokenFactory.sol";
import "../Strings.sol";
import "../WalletFactory.sol";
import "../OrganizationFactory.sol";
import "../interfaces/ISystemRegistrar.sol";
import "../interfaces/ITokenFactory.sol";
import "../interfaces/IWalletFactory.sol";
import "../interfaces/IOrganization.sol";

/**
 * The System ENS registry contract.
 */
contract SystemRegistrar is ISystemRegistrar, SystemRoles {
	using StringsUtils for address;
	using EnumerableSet for EnumerableSet.AddressSet;
	using SafeMath for uint256;

	// namehash("contracts")
	bytes32 public constant CONTRACTS_NODE = 0x7834ba3f1c01ec58f9c09c64f953152574267a74f46d0b60675abd2a214e4013;

	// namehash("org")
	bytes32 public constant ORGANIZATION_NODE = 0xa191b3258591469a2def6d7c4d6134b24408f9642d8b1da3530d1d668083070e;

	// keccak256("contracts")
	bytes32 public constant CONTRACTS_LABEL = 0x2c3fc6f0fbafda851ab189a57d8b6d637fc05d74783bfd979a60cc05d3b6729b;

	// keccak256("org")
	bytes32 public constant ORGANIZATION_LABEL = 0x5768f996d53a8ccd5c92503083fe22a3e05791d56896c81d7c0713c3c42e5dee;

	// namehash("access-control.contracts")
	bytes32 public constant ACCESS_CONTROL_NODE = 0x9487981f759f184cea1a85d55b7e4d713b1f5b481d9896e45e12b9b66d68a4d6;
	// keccak256("access-control")
	bytes32 public constant ACCESS_CONTROL_LABEL = 0x64617ee3c6a0361a9a8223334a8f2dacd3fe2087125e4536dd1d8f73178934e8;

	// namehash("token-factory.contracts")
	bytes32 public constant TOKEN_FACTORY_NODE = 0xbe29e5f45821190fe7b9875e9a5733b748136309df2838dbdd9a7401b10527e7;
	// keccak256("token-factory")
	bytes32 public constant TOKEN_FACTORY_LABEL = 0x81414736efd327bbb07a0a0551fa5a7c7b1d56284388cde5c3cf2d17ba3c98f5;

	// namehash("wallet-factory.contracts")
	bytes32 public constant WALLET_FACTORY_NODE = 0xdc4891a5dbe4c9a6b6f51841a1e7601400ea6a16fc7b3c36be3be3645d358a0b;
	// keccak256("wallet-factory")
	bytes32 public constant WALLET_FACTORY_LABEL = 0x6256ca28978f52b8b8954688f04ed8db42dde197a1ca97218e2e18c0aaf1ba04;

	// namehash("organization-factory.contracts")
	bytes32 public constant ORGANIZATION_FACTORY_NODE =
		0x04fffe892bf001d24c83715c6e26e9de16125ce1e02229a865f5de3655ce153c;
	// keccak256("organization-factory")
	bytes32 public constant ORGANIZATION_FACTORY_LABEL =
		0x86bb7dd5210f2c294f7f63218eaeb0d89ece7e0e339d7d601ad2b2a06f6639cb;

	ENS public override ens;
	EnumerableSet.AddressSet organizations;
	mapping(bytes32 => mapping(address => address)) public accountIds;
	mapping(uint256 => bytes32) public allIds;
	uint256 public idCount;
	/**
	 * @dev Checks that the caller has the `ADMIN_MANAGER_ROLE` role
	 */
	modifier onlyAdminManager() {
		require(this.accessControl().hasRole(ADMIN_MANAGER_ROLE, msg.sender), "SystemRegistry: not authorised");
		_;
	}

	/**
	 * @dev Checks that the caller can register a new user (ie. Manager or User admins, as well as the WalletFactory contract)
	 */
	modifier onlyUserAdmin() {
		SystemAccessControl accessContol = this.accessControl();
		require(
			address(walletFactory()) == msg.sender ||
				accessContol.hasRole(ADMIN_MANAGER_ROLE, msg.sender) ||
				accessContol.hasRole(USER_ADMIN, msg.sender),
			"SystemRegistry: not authorised"
		);
		_;
	}

	constructor() {
		TokenFactory _tokenFactory = new TokenFactory();
		WalletFactory _walletFactory = new WalletFactory(address(this));
		OrganizationFactory _organizationFactory = new OrganizationFactory(address(this));
		SystemAccessControl _accessControl = new SystemAccessControl(msg.sender);

		ens = new ENSRegistry();

		// Create a new RestrictedResolver for the `contracts` domain
		RestrictedResolver contractsResolver = new RestrictedResolver(this, ADMIN_MANAGER_ROLE);
		RestrictedResolver organizationResolver = new RestrictedResolver(this, ADMIN_MANAGER_ROLE);

		ens.setSubnodeRecord(0x0, CONTRACTS_LABEL, address(this), address(contractsResolver), 0);
		ens.setSubnodeRecord(0x0, ORGANIZATION_LABEL, address(this), address(organizationResolver), 0);

		// Register the AccessControl contract, as well as the TokenFactory and the Wallet Factory
		_registerAddress(ACCESS_CONTROL_LABEL, address(_accessControl), CONTRACTS_NODE);
		_registerAddress(TOKEN_FACTORY_LABEL, address(_tokenFactory), CONTRACTS_NODE);
		_registerAddress(WALLET_FACTORY_LABEL, address(_walletFactory), CONTRACTS_NODE);
		_registerAddress(ORGANIZATION_FACTORY_LABEL, address(_organizationFactory), CONTRACTS_NODE);
	}

	/// @inheritdoc ISystemRegistrar
	function accessControl() public view override returns (SystemAccessControl) {
		address acAddress = addr(ACCESS_CONTROL_NODE);
		require(acAddress != address(0x0), "SystemRegistrar: SystemAccessControl is not set");
		return SystemAccessControl(acAddress);
	}

	/// @inheritdoc ISystemRegistrar
	function tokenFactory() public view override returns (ITokenFactory) {
		address tfAddress = addr(TOKEN_FACTORY_NODE);
		require(tfAddress != address(0x0), "SystemRegistrar: TokenFactory is not set");
		return ITokenFactory(tfAddress);
	}

	/// @inheritdoc ISystemRegistrar
	function walletFactory() public view override returns (IWalletFactory) {
		address wfAddress = addr(WALLET_FACTORY_NODE);
		require(wfAddress != address(0x0), "SystemRegistrar: WalletFactory is not set");
		return IWalletFactory(wfAddress);
	}

	/// @inheritdoc ISystemRegistrar
	function organizationFactory() public view override returns (IOrganizationFactory) {
		address wfAddress = addr(ORGANIZATION_FACTORY_NODE);
		require(wfAddress != address(0x0), "SystemRegistrar: OrganizationFactory is not set");
		return IOrganizationFactory(wfAddress);
	}

	/// @inheritdoc ISystemRegistrar
	function addr(bytes32 node) public view override returns (address) {
		AddrResolver res = AddrResolver(ens.resolver(node));
		// If no resolver is set, return the empty address
		if (address(res) == address(0x0)) {
			return address(0x0);
		}
		return res.addr(node);
	}

	/// @inheritdoc ISystemRegistrar
	function resolver(bytes32 node) external view override returns (address) {
		return ens.resolver(node);
	}

	/// @inheritdoc ISystemRegistrar
	function registerOrganization(bytes32 label, address organization) public override onlyAdminManager {
		_registerAddress(label, organization, ORGANIZATION_NODE);
		EnumerableSet.add(organizations, organization);
	}

	/// @inheritdoc ISystemRegistrar
	function getOrganizationAt(uint256 index) public view override returns (address) {
		return EnumerableSet.at(organizations, index);
	}

	/// @inheritdoc ISystemRegistrar
	function getOrganizationLength() public view override returns (uint256) {
		return EnumerableSet.length(organizations);
	}

	/// @inheritdoc ISystemRegistrar
	function registerContract(bytes32 label, address contractAddress) public override onlyAdminManager {
		_registerAddress(label, contractAddress, CONTRACTS_NODE);
	}

	/**
	 * @dev Register an address with a specified label ex. (abcd.account)
	 * should also call AccountsResolver.setAddr("")
	 * @param label The hash of the label specifying the subnode.
	 * @param node The hash of the name you are trying to register
	 */
	function registerRecord(bytes32 label, bytes32 node) public override {
		// Query the Resolver for the `node` domain
		RestrictedResolver res = RestrictedResolver(ens.resolver(node));
		require(address(res) != address(0x0), "SystemRegistrar: resolver is not set");
		require(accessControl().hasRole(res.authorisedRole(), msg.sender), "SystemRegistry: not authorised");
		// Add a new record for the given label
		ens.setSubnodeRecord(node, label, address(this), address(res), 0);
	}

	/**
	 * @dev Gives control of the ens contract to a new address
	 * @param operator The hash of the label specifying the subnode.
	 * @param approved Bool if to give or revoke approval
	 */
	function setApprovalForAll(address operator, bool approved) public override onlyAdminManager {
		ens.setApprovalForAll(operator, approved);
	}

	/// @inheritdoc ISystemRegistrar
	function registerId(
		bytes32 id,
		address org,
		address account,
		address[] memory orgs
	) public override {
		require(IOrganization(org).isAdmin(msg.sender), "org admin");
		orgs = orgs.length == 0 ? getAllOrgs() : orgs;

		bool isUsed;
		uint256 orgsLen = orgs.length;
		for (uint256 i = 0; i < orgsLen; i += 1) {
			if (accountIds[id][orgs[i]] != address(0)) {
				isUsed = true;
			}
		}

		if (!isUsed) {
			allIds[idCount] = id;
			idCount = idCount.add(1);
		}
		accountIds[id][org] = account;
		emit IdRegistered(id, org, account);
	}

	/// @inheritdoc ISystemRegistrar
	function getAllOrgs() public view override returns (address[] memory) {
		uint256 orgs = getOrganizationLength();
		address[] memory orgArray = new address[](orgs);
		for (uint256 i = 0; i < orgs; i += 1) {
			orgArray[i] = getOrganizationAt(i);
		}
		return orgArray;
	}

	/// @inheritdoc ISystemRegistrar
	function getIdForEveryOrg(address[] memory orgs, bytes32 id)
		public
		view
		override
		returns (address[] memory, address[] memory)
	{
		require(orgs.length <= getOrganizationLength(), "Organization: index out of bounds");
		orgs = orgs.length == 0 ? getAllOrgs() : orgs;
		uint256 orgsLen = orgs.length;
		address[] memory addressArray = new address[](orgsLen);
		for (uint256 i = 0; i < orgsLen; i += 1) {
			addressArray[i] = accountIds[id][orgs[i]];
		}

		return (addressArray, orgs);
	}

	/// @inheritdoc ISystemRegistrar
	function getAllIds(uint256 from, uint256 to) public view override returns (bytes32[] memory) {
		to = to == 0 ? idCount.sub(1) : to;
		uint256 arrayLength = to.sub(from).add(1);
		bytes32[] memory idArray = new bytes32[](arrayLength);
		for (uint256 i = 0; i < arrayLength; i += 1) {
			idArray[i] = allIds[from];
			from += 1;
		}
		return idArray;
	}

	/// @inheritdoc ISystemRegistrar
	function getAllIdsForOrg(
		uint256 fromId,
		uint256 toId,
		address[] memory orgs
	)
		public
		view
		override
		returns (
			bytes32[] memory,
			address[][] memory,
			address[][] memory
		)
	{
		toId = toId == 0 ? idCount.sub(1) : toId;
		uint256 arrayLength = toId.sub(fromId).add(1);
		bytes32[] memory idArray = new bytes32[](arrayLength);
		address[][] memory idOrgs = new address[][](arrayLength);
		address[][] memory addressArrays = new address[][](arrayLength);
		idArray = getAllIds(fromId, toId);
		uint256 idsLen = idArray.length;
		for (uint256 i = 0; i < idsLen; i += 1) {
			(address[] memory addressReturn, address[] memory orgReturn) = getIdForEveryOrg(orgs, idArray[i]);
			addressArrays[i] = addressReturn;
			idOrgs[i] = orgReturn;
		}

		return (idArray, addressArrays, idOrgs);
	}

	function _label(address account) internal pure returns (bytes32) {
		return account.sha3HexAddress();
	}

	function _role(bytes32 node) internal view returns (bytes32) {
		RoleResolver res = RoleResolver(ens.resolver(node));
		// If no resolver is set, return the empty address
		if (address(res) == address(0x0)) {
			return bytes32(0x0);
		}
		return res.role(node);
	}

	function _registerRecord(bytes32 label, bytes32 node) internal {
		// Query the Resolver for the `node` domain
		address res = ens.resolver(node);
		// Add a new record for the given label
		ens.setSubnodeRecord(node, label, address(this), res, 0);
	}

	function _registerAddress(
		bytes32 label,
		address targetAddress,
		bytes32 node
	) internal {
		bytes32 targetNode = keccak256(abi.encodePacked(node, label));
		if (!ens.recordExists(targetNode)) {
			_registerRecord(label, node);
		}
		RestrictedResolver(ens.resolver(node)).setAddr(targetNode, targetAddress);
	}

	function _registerRole(
		bytes32 label,
		bytes32 targetRole,
		bytes32 node
	) internal {
		bytes32 targetNode = keccak256(abi.encodePacked(node, label));
		if (!ens.recordExists(targetNode)) {
			_registerRecord(label, node);
		}
		RestrictedResolver(ens.resolver(node)).setRole(targetNode, targetRole);
	}
}
