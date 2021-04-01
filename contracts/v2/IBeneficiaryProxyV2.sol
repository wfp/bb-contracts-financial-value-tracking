// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

interface IBeneficiaryProxyV2 {
	/**************************/
	/********* EVENTS *********/
	/**************************/

	event Authorized(address agency, address account);

	event Revoked(address agency, address account);

	/********************************/
	/********* VIEW METHODS *********/
	/********************************/

	function authorizedCount(address agency) external view returns (uint256);

	function authorizedAt(address agency, uint256 index) external view returns (address);

	function isAuthorized(address agency, address account) external view returns (bool);

	/*********************************/
	/********* WRITE METHODS *********/
	/*********************************/

	function authorize(address agency, address account) external;

	function revoke(address agency, address account) external;

	function spendBalance(
		address agency,
		address vendor,
		uint64 amount,
		string calldata tokenId,
		bytes32 txId,
		bytes32[] calldata clusterIds,
		uint256 accountVersion
	) external returns (bool success);

	function reclaim(
		address agency,
		uint64 amount,
		string calldata tokenId,
		bytes32 txId,
		bytes32[] calldata clusterIds,
		uint256 accountVersion
	) external returns (bool success);
}
