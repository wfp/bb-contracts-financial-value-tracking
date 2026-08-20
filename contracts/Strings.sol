// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

library StringsUtils {
	function sha3HexAddress(address addr) internal pure returns (bytes32 ret) {
		assembly {
			let lookup := 0x3031323334353637383961626364656600000000000000000000000000000000
			mstore8(0, 0x30)
			mstore8(1, 0x78)
			for { let i := 42 } gt(i, 2) {} {
				i := sub(i, 1)
				mstore8(i, byte(and(addr, 0xf), lookup))
				addr := div(addr, 0x10)
				i := sub(i, 1)
				mstore8(i, byte(and(addr, 0xf), lookup))
				addr := div(addr, 0x10)
			}
			ret := keccak256(0, 42)
		}
	}

	function fromBytes32(bytes32 _strBytes32) internal pure returns (string memory) {
		bytes memory _strBytes = new bytes(32);
		assembly {
			mstore(_strBytes, shr(248, _strBytes32))
			mstore(add(_strBytes, 32), shl(8, _strBytes32))
		}
		return string(_strBytes);
	}

	function toBytes32(string memory _str) internal pure returns (bytes32) {
		bytes memory _strBytes = bytes(_str);
		require(_strBytes.length <= 31, "String too long");
		bytes32 _strBytes32;
		assembly {
			_strBytes32 := mload(add(_strBytes, 32))
		}
		return bytes32(_strBytes.length << (256 - 8)) | (_strBytes32 >> 8);
	}
}
