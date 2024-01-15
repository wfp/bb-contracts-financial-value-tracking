// SPDX-License-Identifier: BSD-2
pragma solidity >=0.7.0 <0.8.0;

interface IBeneficiaryRegistryV2 {
	/**************************/
	/********* EVENTS *********/
	/**************************/

	event BeneficiaryEdited(string beneficiaryId, address proxy);
	event BeneficiaryRegistered(string beneficiaryId, address proxy);
	event BeneficiaryUnregistered(string beneficiaryId);

	/********************************/
	/********* VIEW METHODS *********/
	/********************************/

	function beneficiaryLen() external view returns (uint256);

	function beneficiaryAt(uint256 index) external view returns (string memory);

	function beneficiaryGet(string calldata id) external view returns (address);

	/*********************************/
	/********* WRITE METHODS *********/
	/*********************************/

	function registerBeneficiary(string calldata id, address proxy) external;

	function unregisterBeneficiary(string calldata id) external;

	function editBeneficiary(string calldata id, address proxy) external;
}
