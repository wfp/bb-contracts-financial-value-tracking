/**
 * Given the path to a built contract (containing the ABI),
 * generates an SQL query to import the contract methods in
 * Blockscout's DB
 *
 * DB Schema | contract_methods:
 *   id (int8)
 *   identifier (int4) : 2's complement representation of the signature
 *   abi (jsonb) : the method/event ABI
 *   type (varchar): function | event
 *   inserted_at (timestamp)
 *   updated_at (timestamp)
 *
 * DB Schema | contract_methods:
 *   name (varchar)
 *   compiler_version (varchar)
 *   optimization (bool)
 *   contract_source_code (text)
 *   abi (jsonb)
 *   address_hash (bytea)
 *   inserted_at (bytea)
 *   updated_at (bytea)
 *   [OPTIONAL]
 *   constructor_arguments (text)
 *   optimization_runs (int4)
 *   evm_version (varchar)
 *   external_libraries (jsonb)
 */
import fs from "fs";
import path from "path";
import { AbiItem } from "web3-utils";
import AbiCoder from "web3-eth-abi";

// eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars
function contractMethods(data: Record<string, any>) {
	const abiCoder = (AbiCoder as unknown) as AbiCoder.AbiCoder;
	const abi = data.abi as AbiItem[];
	const sqlLines: string[] = [];
	for (const abiItem of abi) {
		if (abiItem.type !== "function") {
			continue;
		}

		const signature = abiCoder.encodeFunctionSignature(abiItem);
		console.log(`${signature} ${abiItem.name}`);

		const identifier = -1 * (~parseInt(signature, 16) + 1);
		const timestamp = new Date().toISOString().replace("T", " ").slice(0, 19);

		const data = {
			identifier: identifier.toString(),
			abi: `'${JSON.stringify(abiItem)}'`,
			type: `'${abiItem.type}'`,
			inserted_at: `'${timestamp}'`,
			updated_at: `'${timestamp}'`,
		};
		const cols = Object.keys(data).join(", ");
		const vals = Object.values(data).join(", ");
		sqlLines.push(
			`INSERT INTO contract_methods (${cols}) VALUES (${vals}) ON CONFLICT (identifier, abi) DO NOTHING;`,
		);
	}

	// console.log(sqlLines.join("\n"));
}

interface ContractMetadata {
	compiler: {
		version: string;
	};
	language: string;
	output: {
		abi: AbiItem[];
	};
	settings: {
		evmVersion: string;
		optimizer: {
			enabled: boolean;
			runs: number;
		};
	};
}

function escapeSqlString(str: string) {
	return (
		"'" +
		// eslint-disable-next-line no-control-regex
		str.replace(/[\0\x08\x09\x1a\n\r"'\\%]/g, function (char) {
			switch (char) {
				case "\0":
					return "\\0";
				case "\x08":
					return "\\b";
				case "\x09":
					return "\\t";
				case "\x1a":
					return "\\z";
				case "\n":
					return "\\n";
				case "\r":
					return "\\r";
				case "'":
					return "''";
				case "\\":
				case "%":
					// prepends a backslash to backslash, percent, and double/single quotes
					return "\\" + char;
				// case '"':
				default:
					return char;
			}
		}) +
		"'"
	);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function smartContract(data: Record<string, any>) {
	const timestamp = new Date().toISOString().replace("T", " ").slice(0, 19);

	const contractName = data.contractName as string;
	const source = data.source as string;
	const metadata = JSON.parse(data.metadata as string) as ContractMetadata;

	const sqlData = {
		name: escapeSqlString(contractName),
		compiler_version: escapeSqlString(metadata.compiler.version),
		optimization: metadata.settings.optimizer.enabled ? "TRUE" : "FALSE",
		contract_source_code: escapeSqlString(source),
		abi: escapeSqlString(JSON.stringify(metadata.output.abi)),
		address_hash: "decode('b1d8A5130a1F6B6878b6942bEfcDB4004248b5C4', 'hex')",
		inserted_at: escapeSqlString(timestamp),
		updated_at: escapeSqlString(timestamp),
		optimization_runs: metadata.settings.optimizer.runs,
		evm_version: escapeSqlString(metadata.settings.evmVersion),
	};

	const cols = Object.keys(sqlData).join(", ");
	const vals = Object.values(sqlData).join(", ");
	console.log(`INSERT INTO smart_contracts (${cols}) VALUES (${vals}) ON CONFLICT (address_hash) DO NOTHING;`);
}

function main() {
	const arg = process.argv[2];
	if (!arg) {
		console.error(`USAGE: ts-node scripts/blockscout-contract-verifier.ts <FILEPATH>`);
		process.exit(1);
	}
	const filepath = path.resolve(arg);
	let content: string;
	try {
		content = fs.readFileSync(filepath).toString();
	} catch (error) {
		console.error(`Failed to read file ${filepath}: ${error.message}`);
		process.exit(1);
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let data: Record<string, any>;
	try {
		data = JSON.parse(content);
	} catch (error) {
		console.error(`Failed to parse file ${filepath}: Invalid JSON`);
		process.exit(1);
	}

	smartContract(data);
	// console.log(escapeSqlString("Toto's ball"));
}

main();
