// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

interface IAgencyRegistryV2 {
	/**************************/
	/********* EVENTS *********/
	/**************************/

	event AgencyEdited(string agencyId, address ledger, string name);
	event AgencyRegistered(string agencyId, address ledger, string name);
	event AgencyUnregistered(string agencyId);

	/********************************/
	/********* VIEW METHODS *********/
	/********************************/

	function agencyLen() external view returns (uint256);

	function agencyAt(uint256 index) external view returns (string memory);

	function agencyGet(string memory id) external view returns (address, string memory);

	/*********************************/
	/********* WRITE METHODS *********/
	/*********************************/

	function registerAgency(
		string calldata id,
		address ledger,
		string calldata name
	) external;

	function unregisterAgency(string calldata id) external;

	function editAgency(
		string calldata id,
		address ledger,
		string calldata name
	) external;
}
