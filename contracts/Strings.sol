// SPDX-License-Identifier: MIT
pragma solidity >=0.7.0 <0.8.0;

/**
 * @dev String operations.
 */
library StringsUtils {
	/**
	 * @dev An optimised function to compute the sha3 of the lower-case
	 *      hexadecimal representation of an Ethereum address.
	 *      source: https://github.com/ensdomains/ens/blob/ff0f41747c05f1598973b0fe7ad0d9e09565dfcd/contracts/ReverseRegistrar.sol
	 * @param addr The address to hash
	 * @return ret The SHA3 hash of the lower-case hexadecimal encoding of the
	 *         input address.
	 */
	function sha3HexAddress(address addr) internal pure returns (bytes32 ret) {
		addr;
		ret; // Stop warning us about unused variables
		/* solhint-disable */
		assembly {
			let lookup := 0x3031323334353637383961626364656600000000000000000000000000000000

			// Store "0" and "x"
			mstore8(0, 0x30)
			mstore8(1, 0x78)

			for {
				let i := 42
			} gt(i, 2) {

			} {
				i := sub(i, 1)
				mstore8(i, byte(and(addr, 0xf), lookup))
				addr := div(addr, 0x10)
				i := sub(i, 1)
				mstore8(i, byte(and(addr, 0xf), lookup))
				addr := div(addr, 0x10)
			}

			ret := keccak256(0, 42)
		}
		/* solhint-enable */
	}

	/**
	 * @dev Converts the given `bytes32` into a string, of maximum length 31 bytes
	 * (the first byte stores the string length)
	 */
	function fromBytes32(bytes32 _strBytes32) internal pure returns (string memory) {
		bytes memory _strBytes = new bytes(32);
		/* solhint-disable */
		assembly {
			mstore(_strBytes, shr(248, _strBytes32))
			mstore(add(_strBytes, 32), shl(8, _strBytes32))
		}
		/* solhint-enable */

		return string(_strBytes);
	}

	/**
	 * @dev Converts the given `string` into a bytes32, storing the length of the
	 * string in the first byte, thus limiting the maximum of to 31 (32 - 1).
	 */
	function toBytes32(string memory _str) internal pure returns (bytes32) {
		bytes memory _strBytes = bytes(_str);
		require(_strBytes.length <= 31, "String too long");

		// _strBytes contains first the length, then the actual bytes
		bytes32 _strBytes32;
		/* solhint-disable */
		assembly {
			_strBytes32 := mload(add(_strBytes, 32))
		}
		/* solhint-enable */

		// The value contains the length in the first byte (<256 since it's <32)
		// and then concatenated the string bytes
		return bytes32(_strBytes.length << (256 - 8)) | (_strBytes32 >> 8);
	}
}
