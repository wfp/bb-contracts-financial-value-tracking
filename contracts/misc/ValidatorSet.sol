// SPDX-License-Identifier: AGPL-3.0-only
// Copyright 2017 Peter Czaban, Parity Technologies Ltd.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

// An owned validator set contract where the owner can add or remove validators.
pragma solidity ^0.8.35;

import "@openzeppelin/contracts/access/Ownable.sol";

interface IValidatorSet {
	/// Issue this log event to signal a desired change in validator set.
	/// This will not lead to a change in active validator set until
	/// finalizeChange is called.
	///
	/// Only the last log event of any block can take effect.
	/// If a signal is issued while another is being finalized it may never
	/// take effect.
	///
	/// _parentHash here should be the parent block hash, or the
	/// signal will not be recognized.
	event InitiateChange(bytes32 indexed _parentHash, address[] _newSet);

	/// Called when an initiated change reaches finality and is activated.
	/// Only valid when msg.sender == SYSTEM (EIP96, 2**160 - 2).
	///
	/// Also called when the contract is first enabled for consensus. In this case,
	/// the "change" finalized is the activation of the initial set.
	function finalizeChange() external;

	/// Get current validator set (last enacted or initial if no changes ever made).
	function getValidators() external view returns (address[] memory);
}

abstract contract BaseOwnedSet is Ownable, IValidatorSet {
	// EVENTS
	event ChangeFinalized(address[] currentSet);
	event Report(address indexed reporter, address indexed reported, bool indexed malicious);

	// TYPES
	struct AddressStatus {
		bool isIn;
		uint256 index;
	}

	// STATE
	uint256 public recentBlocks = 20;

	// Was the last validator change finalized. Implies validators == pending
	bool public finalized;

	// Current list of addresses entitled to participate in the consensus.
	address[] internal validators;
	address[] internal pending;
	mapping(address => AddressStatus) internal status;

	// MODIFIERS

	/// Asserts whether a given address is currently a validator. A validator
	/// that is pending to be added is not considered a validator, only when
	/// that change is finalized will this method return true. A validator that
	/// is pending to be removed is immediately not considered a validator
	/// (before the change is finalized).
	///
	/// For the purposes of this contract one of the consequences is that you
	/// can't report on a validator that is currently active but pending to be
	/// removed. This is a compromise for simplicity since the reporting
	/// functions only emit events which can be tracked off-chain.
	modifier isValidator(address _someone) {
		bool isIn = status[_someone].isIn;
		uint256 index = status[_someone].index;

		require(isIn && index < validators.length && validators[index] == _someone, "BaseOwnedSet: not a validator");
		_;
	}

	modifier isNotValidator(address _someone) {
		require(!status[_someone].isIn, "BaseOwnedSet: already a validator");
		_;
	}

	modifier isRecent(uint256 _blockNumber) {
		require(
			block.number <= _blockNumber + recentBlocks && _blockNumber < block.number,
			"BaseOwnedSet: not a recent block"
		);
		_;
	}

	modifier whenFinalized() {
		require(finalized, "BaseOwnedSet: not finalized");
		_;
	}

	modifier whenNotFinalized() {
		require(!finalized, "BaseOwnedSet: already finalized");
		_;
	}

	constructor(address[] memory _initial) Ownable(msg.sender) {
		pending = _initial;
		uint256 initialLen = _initial.length;
		for (uint256 i = 0; i < initialLen; i++) {
			status[_initial[i]].isIn = true;
			status[_initial[i]].index = i;
		}
		validators = pending;
	}

	// GETTERS

	// Called to determine the current set of validators.
	function getValidators() external view override returns (address[] memory) {
		return validators;
	}

	// Called to determine the pending set of validators.
	function getPending() external view returns (address[] memory) {
		return pending;
	}

	// OWNER FUNCTIONS

	// Add a validator.
	function addValidator(address _validator) external onlyOwner isNotValidator(_validator) {
		status[_validator].isIn = true;
		status[_validator].index = pending.length;
		pending.push(_validator);
		triggerChange();
	}

	// Remove a validator.
	function removeValidator(address _validator) external onlyOwner isValidator(_validator) {
		// Remove validator from pending by moving the
		// last element to its slot
		uint256 index = status[_validator].index;
		pending[index] = pending[pending.length - 1];
		status[pending[index]].index = index;
		pending.pop();

		// Reset address status
		delete status[_validator];

		triggerChange();
	}

	function setRecentBlocks(uint256 _recentBlocks) external onlyOwner {
		recentBlocks = _recentBlocks;
	}

	// INTERNAL

	// Called when an initiated change reaches finality and is activated.
	function baseFinalizeChange() internal whenNotFinalized {
		validators = pending;
		finalized = true;
		emit ChangeFinalized(validators);
	}

	// PRIVATE

	function triggerChange() private whenFinalized {
		finalized = false;
		initiateChange();
	}

	function initiateChange() internal virtual;
}

contract OwnedSet is IValidatorSet, BaseOwnedSet {
	// STATE

	// System address, used by the block sealer.
	address public systemAddress;

	// MODIFIERS
	modifier onlySystem() {
		require(msg.sender == systemAddress, "OwnedSet: caller is not the system");
		_;
	}

	constructor(address[] memory _initial) BaseOwnedSet(_initial) {
		systemAddress = 0xffffFFFfFFffffffffffffffFfFFFfffFFFfFFfE;
	}

	// Called when an initiated change reaches finality and is activated.
	function finalizeChange() external override onlySystem {
		baseFinalizeChange();
	}

	// PRIVATE

	// Log desire to change the current list.
	function initiateChange() internal override {
		emit InitiateChange(blockhash(block.number - 1), pending);
	}
}
