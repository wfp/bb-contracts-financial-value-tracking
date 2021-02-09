import fs from "fs";
import path from "path";

import Web3 from "web3";
import fetch from "node-fetch";
import { Account, TransactionReceipt } from "web3-core";
import { TransactionRevertInstructionError  } from "web3-core-helpers";

import { num_to_str } from "../utils";
import { BuildingBlocksV2Tests } from "../../types/web3-v1-contracts/BuildingBlocksV2_Tests";
import { NonPayableTransactionObject } from "../../types/web3-v1-contracts/types";

const NODE_URI = "localhost:8545";
const CONTRACT_FILEPATH = path.resolve(__dirname, "../../build/contracts", "BuildingBlocksV2_Tests.json");

const nonces: { [key: string]: number } = {};

let WEB3: Web3 | null = null;

export function get_web3 () {
    if (!WEB3) {
        WEB3 = new Web3(new Web3.providers.HttpProvider(`http://${NODE_URI}`, {
            keepAlive: false,
        }));
    }
    return WEB3;
}

function get_nonce(address: string) {
    if (!nonces[address]) {
        nonces[address] = 0;
    }
    const nonce = nonces[address];
    nonces[address] += 1;
    return nonce;
}

export async function send(method: string, params: (string | string[] | object)[]) {
    const url = `http://${NODE_URI}/`;
    const req = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            id: Math.round(Math.random() * 10**6),
            jsonrpc: "2.0",
            method,
            params,
        }),
    });
    const data = await req.json();
    if (data.result) {
        return data.result;
    }
    if (data.error) {
        throw new Error(data.error.message);
    }
    throw new Error("Uknown error.");
}

export async function get_trace(tx_hash: string) {
    return send("trace_replayTransaction", [
        tx_hash,
        ["vmTrace"]
    ]);
}

export async function deploy(owner: Account) {
    const web3 = get_web3();
    const contract_build = JSON.parse(fs.readFileSync(CONTRACT_FILEPATH).toString());

    const contract = new web3.eth.Contract(contract_build.abi);
    const contract_deploy = contract.deploy({
        data: contract_build.bytecode as string,
        arguments: [],
    });
    const estimated_gas = await contract_deploy.estimateGas();

    const tx = {
        data: contract_deploy.encodeABI(),
        gas: Math.round(estimated_gas * 1.05),
        // gas: 8_000_000,
        gasPrice: 0,
        nonce: get_nonce(owner.address),
    };
    const signed_tx = await owner.signTransaction(tx);
    const txOrRevert = await web3.eth.sendSignedTransaction(signed_tx.rawTransaction as string);

    if ((txOrRevert as TransactionRevertInstructionError).reason) {
        throw new Error("Revert: " + (txOrRevert as TransactionRevertInstructionError).reason);
    }

    const sent_tx = txOrRevert as TransactionReceipt;
    console.log(`Contract deployement: ${num_to_str(sent_tx.gasUsed, "gas")}`);
    const contract_address = sent_tx.contractAddress;

    if (!contract_address) {
        throw new Error("Failed to deploy the contract to the chain.");
    }

    return new web3.eth.Contract(contract_build.abi, contract_address) as unknown as BuildingBlocksV2Tests;
}

export async function estimate_gas<T>(method: NonPayableTransactionObject<T>, sender: Account, contract: BuildingBlocksV2Tests) {
    const web3 = get_web3();
    const encoded_abi = method.encodeABI();
    const gas_limit = (await web3.eth.getBlock("latest")).gasLimit;
    const contract_address = contract.options.address;

    let estimated_gas = 0;
    try {
        estimated_gas = await method.estimateGas({
            from: sender.address,
        });
    } catch (e) {
        const trace = await send("trace_call", [
            {
                data: encoded_abi,
                from: sender.address,
                to: contract_address,
                nonce: "0x" + get_nonce(sender.address).toString(16),
                gas: "0x" + gas_limit.toString(16),
                gasPrice: "0x0",
            },
            [],
            "latest"
        ]);
        const reason = web3.eth.abi.decodeParameter("string", "0x" + trace.output.slice(10));
        e.message += ` EVM reason: ${reason}`;
        throw e;
    }

    return estimated_gas;
}

export async function execute<T>(method: NonPayableTransactionObject<T>, sender: Account, contract: BuildingBlocksV2Tests) {
    const web3 = get_web3();
    const encoded_abi = method.encodeABI();
    const gas_limit = (await web3.eth.getBlock("latest")).gasLimit;
    const contract_address = contract.options.address;

    const estimated_gas = await estimate_gas(method, sender, contract);

    const raw_tx = {
        data: encoded_abi,
        to: contract_address,
        // gas: "0x" + Math.round(estimated_gas * 1.05).toString(16),
        // gas: "0x" + (10_000_000).toString(16),
        gas: "0x" + gas_limit.toString(16),
        gasPrice: "0x0",
        nonce: get_nonce(sender.address),
    };
    // console.log(raw_tx);
    const signed_tx = await sender.signTransaction(Object.assign({}, raw_tx));
    let sent_tx: TransactionReceipt | null = null;
    try {
        const tx = await web3.eth.sendSignedTransaction(signed_tx.rawTransaction as string);

        if ((tx as TransactionRevertInstructionError).reason) {
            throw new Error("Revert: " + (tx as TransactionRevertInstructionError).reason);
        }

        sent_tx = tx as TransactionReceipt;
    } catch (error) {
        // console.error(`Failed to send a transaction, requesting the trace...`);
        // console.log("tx", raw_tx);
        const trace = await send("trace_call", [
            Object.assign({}, raw_tx, {
                from: sender.address,
                nonce: "0x" + raw_tx.nonce.toString(16),
            }),
            [ "trace" ],
            "latest"
        ]);
        const errors = trace.trace.map((t: { error?: string }) => t.error).filter((e: string) => e) as string[];
        if (errors.length > 0) {
            error.message += ` EVM errors: ${errors.join(";")}`;
        } else if (trace.output.length > 10) {
            const reason = web3.eth.abi.decodeParameter("string", "0x" + trace.output.slice(10));
            error.message += ` EVM reason: ${reason}`;
        }
        throw error;
    }

    const used_gas = sent_tx.gasUsed;
    const std_dev = Math.abs(used_gas - estimated_gas) / used_gas;
    if (std_dev > 0.1) {
        // console.warn(`Wrong gas estimation: est.=${Math.round(estimated_gas / 1000)}K ; act.=${Math.round(used_gas / 1000)}K ; std_dev=${Math.round(std_dev * 100)}%`);
    }
    return sent_tx;
}
