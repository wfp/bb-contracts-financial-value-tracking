// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

interface IAccountRegistryV2 {
	/**************************/
	/********* EVENTS *********/
	/**************************/

	event AccountEdited(string accountType, string accountId, address proxy);
	event AccountEditedMetadata(string accountType, string accountId, string metadataKey);
	event AccountRegistered(string accountType, string accountId, address proxy);
	event AccountUnregistered(string accountType, string accountId);

	/********************************/
	/********* VIEW METHODS *********/
	/********************************/

	function accountLen(string calldata accountType) external view returns (uint256);

	function accountAt(string calldata accountType, uint256 index) external view returns (string memory);

	function accountGet(string calldata accountType, string calldata accountId) external view returns (address);

	function accountGetMetadata(
		string calldata accountType,
		string calldata accountId,
		string calldata metadataKey
	) external view returns (string memory metadataValue);

	/*********************************/
	/********* WRITE METHODS *********/
	/*********************************/

	function registerAccount(
		string calldata accountType,
		string calldata accountId,
		address proxy
	) external;

	function unregisterAccount(string calldata accountType, string calldata accountId) external;

	function editAccount(
		string calldata accountType,
		string calldata accountId,
		address proxy
	) external;

	function editAccountMetadata(
		string calldata accountType,
		string calldata accountId,
		string calldata metadataKey,
		string calldata metadataValue
	) external;
}
