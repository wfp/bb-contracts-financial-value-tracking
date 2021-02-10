import { BuildingBlocksV2 } from "../types/web3-v1-contracts/BuildingBlocksV2";
import config from "./config";
import { getDbConnection } from "./db";
import { ContractCreation } from "./entity/ContractCreation";

async function main() {
	const db = await getDbConnection(config.web3);
    const blockNumber = await config.web3.eth.getBlockNumber();
    console.log(`> Block number: ${blockNumber.toLocaleString()}`);

	const contractAddress = "0xb1d8A5130a1F6B6878b6942bEfcDB4004248b5C4";
	const contractCreation = await ContractCreation.findOne(db, config.web3, contractAddress);
	console.log(contractCreation);
    // console.log(await config.web3.eth.getBlock(99_428, true));


    // let minBN = 0;
    // let maxBN = blockNumber;
    // while (true) {
    //     console.log(`> Getting code between ${minBN.toLocaleString()} and ${maxBN.toLocaleString()}`);
    //     const bn = minBN + Math.floor((maxBN - minBN) / 2);
    //     const code = await config.web3.eth.getCode(contractAddress, bn);
    //     const isCodeEmpty = /^(0x)?$/.test(code);

    //     if (isCodeEmpty) {
    //         minBN = bn;
    //     } else {
    //         maxBN = bn;
    //     }

    //     if (maxBN - minBN <=1) {
    //         break;
    //     }
    // }

    // const creationBlock = await config.web3.eth.getBlock(maxBN);
    // console.log(`> Contract was created at block ${maxBN.toLocaleString()} @ ${new Date(parseInt(creationBlock.timestamp.toString()) * 1000).toISOString()}`);

    const tx = await config.web3.eth.getTransaction("0x079be2e0a3691928b4f463fcffc28598b0fa30c710a50dd88e8db9c07f2407de");
    const abiItem = config.BuildingBlocksV2Contract.abi.find((item) => item.name === "topUp");

    if (abiItem) {
        console.log(config.web3.eth.abi.decodeParameters(abiItem.inputs || [], "0x" + tx.input.slice(10)));
    }

    // const creationBN = 99_428;
    // const events = await config.BuildingBlocksV2.getPastEvents("TopUp", { fromBlock: creationBN, toBlock: creationBN + 50_000 });
    // console.log(events);

    // Stop block polling
    (config.web3.currentProvider as any).engine.stop();
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
