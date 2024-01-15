// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;
// solhint-disable-next-line compiler-version
pragma abicoder v2;

interface IBuildingBlocksV2 {
	enum TransferType {BeneficiaryToVendor, VendorToBeneficiary, BeneficiaryToBeneficiary, VendorToVendor}

	struct LedgerAccounting {
		uint256 totalMinted;
		uint256 totalReclaimed;
		uint256 totalCleaned;
		uint256 totalReset;
	}

	struct AdjustmentLookup {
		bytes32[] clusterIds;
		uint256[] tokenIndexes;
	}

	/**************************/
	/********* EVENTS *********/
	/**************************/

	event TopUp(bytes32 indexed clusterId, uint256 accountsCount);
	event Reclaimed(address indexed account, bytes32 indexed txId, uint256 value, string tokenId);

	event AdjustedUp(
		address indexed sender,
		address indexed recipient,
		bytes32 indexed txId,
		uint256 _value,
		string _type
	);
	event AdjustedDown(
		address indexed sender,
		address indexed recipient,
		bytes32 indexed txId,
		uint256 _value,
		string _type
	);
	event Transfer(address indexed _from, address indexed _to, bytes32 indexed txId, uint256 _value, string _type);
	event TokenValidityUpdated(
		address indexed account,
		string tokenId,
		bytes32 clusterId,
		uint256 validFrom,
		uint256 validUntil
	);

	event MergedTokensByTx(
		address indexed account,
		string tokenId,
		bytes32 indexed clusterId,
		bytes32 indexed txId,
		uint256 totalMerged
	);
	event MergedTokens(
		address indexed account,
		string tokenId,
		bytes32 indexed clusterId,
		bytes32 indexed txId,
		uint256 totalMerged
	);
	event CleanedClusters(address indexed account, string tokenId, uint256 clustersCount, uint256 totalCleaned);
	event ResetClusters(address indexed account, string tokenId, uint256 clustersCount, uint256 totalCleared);

	event LockedAccount(address indexed account, uint256 validFrom, uint256 validUntil);
	event UnlockedAccount(address indexed account);

	event AddedAuthorised(address _account);
	event AddedBeneficiary(address _account);
	event AddedVendor(address _account);
	event RemovedAuthorised(address _account);
	event RemovedBeneficiary(address _account);
	event RemovedVendor(address _account);
	event UpdatedTransferValidity(TransferType transferType, bool validity);

	event Deprecated();

	event Frozen();
	event Unfrozen();

	event CheckingAccountsVersion();
	event IgnoringAccountsVersion();

	/********************************/
	/********* VIEW METHODS *********/
	/********************************/

	function frozen() external view returns (bool);

	function getTime() external view returns (uint256);

	function getAccounting(string calldata tokenId) external view returns (LedgerAccounting memory);

	function isAccountLocked(address account) external view returns (bool);

	function isAuthorised(address account) external view returns (bool);

	function isAdmin(address account) external view returns (bool);

	function isBeneficiary(address account) external view returns (bool);

	function isVendor(address account) external view returns (bool);

	function isAuthorisationRestricted() external view returns (bool);

	function isTransferValid(TransferType transferType) external view returns (bool);

	function isCheckingAccountsVersion() external view returns (bool);

	function isDeprecated() external view returns (bool);

	function getBalance(address account, string memory tokenId) external view returns (uint256);

	function getValidBalance(address account, string memory tokenId) external view returns (uint256);

	function getAccountValidity(address account) external view returns (uint256, uint256);

	function getAccountVersion(address account) external view returns (uint256);

	function countAccountClusters(address account, string calldata tokenId) external view returns (uint256);

	function getTokenClusters(bytes32[] calldata clusterIds)
		external
		view
		returns (
			uint256[] memory validFrom,
			uint256[] memory validUntil,
			bytes[] memory metadata
		);

	function getAccountCluster(
		address account,
		string calldata tokenId,
		bytes32 clusterId
	) external view returns (uint256 balance, uint256 version);

	function getAccountClusters(
		address account,
		string calldata tokenId,
		uint256 offset,
		uint256 limit
	)
		external
		view
		returns (
			bytes32[] memory clusterIds,
			uint256[] memory clusterBalances,
			uint256[] memory clusterVersions
		);

	function countAccountTokens(
		address account,
		string memory tokenId,
		bytes32 clusterId
	) external view returns (uint256);

	function getAccountTokens(
		address account,
		string calldata tokenId,
		bytes32 clusterId,
		uint256 offset,
		uint256 limit
	) external view returns (bytes32[] memory txIds, uint256[] memory balances);

	/*********************************/
	/********* WRITE METHODS *********/
	/*********************************/

	function spendBalance(
		address vendor,
		uint128 amount,
		string memory tokenId,
		bytes32 txId,
		bytes32[] memory clusterIds,
		uint256 accountVersion
	) external returns (bool);

	function reclaim(
		uint128 amount,
		string memory tokenId,
		bytes32 txId,
		bytes32[] memory clusterIds,
		uint256 accountVersion
	) external returns (bool succcess);

	function adjustUp(
		address originalSender,
		address originalRecipient,
		uint128 amount,
		string memory tokenId,
		bytes32 txId,
		AdjustmentLookup memory lookup
	) external;

	function adjustDown(
		address originalSender,
		address originalRecipient,
		uint128 amount,
		string memory tokenId,
		bytes32 txId,
		AdjustmentLookup memory lookup
	) external;

	function cleanClusters(
		address account,
		uint256 accountVersion,
		string memory tokenId,
		bytes32[] memory clusterIds,
		uint256[] memory clusterIndexes,
		bool checkValidity
	) external;

	function resetClusters(
		address account,
		uint256 accountVersion,
		string memory tokenId,
		bytes32[] memory clusterIds,
		uint256[] memory clusterIndexes
	) external;

	function mergeTokens(
		address account,
		uint256 accountVersion,
		string memory tokenId,
		bytes32 clusterId,
		bytes32 nextTxId,
		uint256[] memory tokensIndexes,
		bytes32[] memory tokensTxId
	) external;

	function topUp(
		address[] memory accounts,
		uint128[] memory amounts,
		string memory tokenId,
		uint128 validFrom,
		uint128 validUntil,
		bytes32 clusterId,
		bytes memory metadata
	) external;

	function addAuthorised(address account) external;

	function removeAuthorised(address account) external;

	function addVendor(address account) external;

	function removeVendor(address account) external;

	function addBeneficiary(address account) external;

	function removeBeneficiary(address account) external;

	function lockAccount(
		address account,
		uint128 validFrom,
		uint128 validUntil
	) external;

	function unlockAccount(address account) external;

	function updateTokenValidity(
		address account,
		string memory tokenId,
		bytes32 clusterId,
		uint128 validFrom,
		uint128 validUntil
	) external;

	function checkAccountsVersion() external;

	function ignoreAccountsVersion() external;

	function freeze() external;

	function unfreeze() external;

	function setTransferValidity(TransferType transferType, bool validity) external;

	function setAuthorisationRestricted(bool value) external;

	function deprecate() external returns (bool);
}
