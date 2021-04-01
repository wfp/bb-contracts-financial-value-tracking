import fs from "fs";
import * as Rlp from "rlp";
import { promisify } from "util";
import * as ethers from "ethers";
import snappy from "snappy";
import sha3 from "js-sha3";

import { getProgressBar } from "./utils";

// struct ChunkInfo(H256, u64, u64);
interface ChunkInfo {
	hash: string;
	len: number;
	offset: number;
}

type AccountHash = Buffer;
type AccountNonce = Buffer;
type AccountBalance = Buffer;
type AccountCodeState = Buffer;
type AccountCodeChunk = Buffer;
type AccountCodeVersion = Buffer;
type AccountPairs = [Buffer, Buffer][];

type AccountShortState = [AccountNonce, AccountBalance, AccountCodeState, AccountCodeChunk, AccountPairs];
type AccountFullState = [
	AccountNonce,
	AccountBalance,
	AccountCodeState,
	AccountCodeChunk,
	AccountCodeVersion,
	AccountPairs,
];

enum CodeState {
	Empty = "empty",
	Inline = "inline",
	Hash = "hash",
}

type AccountState = AccountFullState | AccountShortState;
type AccountChunk = [AccountHash, AccountState];
type StateChunk = AccountChunk[];

export type StateStorage = Map<string, Buffer>;

function parseChunkInfo(value: Buffer[][]): ChunkInfo[] {
	return value.map((val) => ({
		hash: ethers.utils.hexlify(val[0]),
		len: parseInt(ethers.utils.hexlify(val[1]), 16),
		offset: val[2].length === 0 ? 0 : parseInt(ethers.utils.hexlify(val[2]), 16),
	}));
}

function bufToBN(buf: Buffer) {
	if (buf.length === 0) {
		return ethers.BigNumber.from(0);
	}
	return ethers.BigNumber.from(buf);
}

function parsePairs(pairs: AccountPairs, accountStorage: StateStorage) {
	for (const [key, value] of pairs) {
		if (value.length > 0) {
			// @see https://eth.wiki/fundamentals/rlp
			// If the first byte is < 0x80, the value is the actual Buffer, otherwise the first byte is the length
			// so we can just skip it
			accountStorage.set(key.toString("binary"), value[0] >= 0x80 ? value.slice(1) : value);
		}
	}
}

function parseCodeState(state: AccountCodeState) {
	const val = bufToBN(state).toNumber();
	switch (val) {
		case 0:
			return CodeState.Empty;
		case 1:
			return CodeState.Inline;
		case 2:
			return CodeState.Hash;
		default:
			throw new Error(`Unknown code state ${val}`);
	}
}

function parseAccount(state: AccountState, accountStorage: StateStorage) {
	const nonce = bufToBN(state[0]).toString();
	const balance = bufToBN(state[1]).toString();
	const codeState = parseCodeState(state[2]);

	let codeHash: null | string;
	let code: null | string;
	switch (codeState) {
		case CodeState.Empty:
			code = null;
			codeHash = null;
			break;
		case CodeState.Inline:
			code = ethers.utils.hexlify(state[3]);
			codeHash = ethers.utils.keccak256(state[3]);
			break;
		case CodeState.Hash:
			code = null;
			codeHash = ethers.utils.hexlify(state[3]);
			break;
	}

	const codeVersion = state.length === 5 ? null : bufToBN(state[4]).toNumber();
	const pairs = parsePairs(state.length === 5 ? state[4] : state[5], accountStorage);

	return {
		nonce,
		balance,
		code,
		codeHash,
		codeVersion,
		pairs,
	};
}

function parseAccountState(state: AccountState, accountStorage: StateStorage) {
	parsePairs(state.length === 5 ? state[4] : state[5], accountStorage);
}

export async function readSnapshot(filepath: string, account: string) {
	const lookupAccountHash = Buffer.from(
		sha3.keccak256.arrayBuffer(ethers.utils.arrayify(ethers.utils.getAddress(account))),
	);
	console.warn(`> Reading snapshot at ${filepath} ; looking for account ${account}`);

	const filestat = await promisify(fs.stat)(filepath);
	const fileLen = filestat.size;
	const fd = await promisify(fs.open)(filepath, "r");

	const offBytes = new Uint8Array(8);
	fs.readSync(fd, offBytes, 0, 8, fileLen - 8);
	const manifestOff =
		(offBytes[7] << 56) +
		(offBytes[6] << 48) +
		(offBytes[5] << 40) +
		(offBytes[4] << 32) +
		(offBytes[3] << 24) +
		(offBytes[2] << 16) +
		(offBytes[1] << 8) +
		offBytes[0];

	if (fileLen < manifestOff - 8) {
		throw new Error(`Invalid snapshot file at ${filepath}`);
	}

	const manifestLen = fileLen - manifestOff - 8;
	console.warn(`> Loading manifest of length ${manifestLen} from offset ${manifestOff}`);

	const manifestBuf = new Uint8Array(manifestLen);
	fs.readSync(fd, manifestBuf, 0, manifestLen, manifestOff);

	const rlp = Rlp.decode(manifestBuf) as Buffer | Buffer[];
	const [start, version] = rlp.length == 5 ? [0, 1] : [1, (rlp[0] as Buffer).readUInt8()];

	const state = parseChunkInfo((rlp[0 + start] as unknown) as Buffer[][]);
	const blocks = parseChunkInfo((rlp[1 + start] as unknown) as Buffer[][]);

	const manifest = {
		version: version,
		state: state,
		blocks: blocks,
		stateRoot: ethers.utils.hexlify(rlp[2 + start]),
		blockNumber: parseInt(ethers.utils.hexlify(rlp[3 + start]), 16),
		blockHash: ethers.utils.hexlify(rlp[4 + start]),
	};

	console.warn(
		`  Found ${manifest.state.length} state-chunks and ${manifest.blocks.length} block-chunks at block ${manifest.blockNumber}\n`,
	);

	const progressBar = getProgressBar(manifest.state.length);
	const accountStorage: StateStorage = new Map<string, Buffer>();

	for (const stateChunk of manifest.state) {
		const chunkBuf = new Uint8Array(stateChunk.len);
		fs.readSync(fd, chunkBuf, 0, stateChunk.len, stateChunk.offset);

		const unchunkBuf = snappy.uncompressSync(Buffer.from(chunkBuf), { asBuffer: true }) as Buffer;
		const accounts = (Rlp.decode(unchunkBuf) as unknown) as StateChunk;

		for (const accountChunk of accounts) {
			const accountHash = accountChunk[0];
			if (Buffer.compare(accountHash, lookupAccountHash) === 0) {
				parseAccountState(accountChunk[1], accountStorage);
			}
		}
		progressBar.tick();
	}
	progressBar.terminate();
	console.warn(`  Found ${accountStorage.size} storage values\n`);

	return { state: accountStorage, manifest };
}

// main().catch((error) => {
// 	console.error(`[ERROR] ${error.message}`);
// 	process.exit(1);
// });
