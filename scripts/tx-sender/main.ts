/**
 * Set date in the past:
 *   > date ; sudo date -s "6 seconds ago"
 * Print RPC requests from node's logs:
 *   > sudo journalctl --follow -u parity-ethereum.service | stdbuf -oL -eL grep -v "4142135623" | stdbuf -oL -eL  egrep -o "rpc.*Request: ({.+})"  | stdbuf -oL -eL  sed 's/^.*{/{/' | stdbuf -oL -eL jq -r '[.method, .id] | @csv' | awk '{system("date +'%r'") ; print "  " $0}'
 */
import express from "express";
import Web3 from "web3";

import { TxManager } from "./tx-sender";

const NODE_URI = process.env.NODE_URI;
const ACCOUNTS_COUNT = 1_000;

async function main() {
    if (!NODE_URI) {
        throw new Error(`No NODE_URI set.`);
    }

    const web3 = new Web3(new Web3.providers.HttpProvider(`http://${NODE_URI}`, {
        keepAlive: false,
        timeout: 5_000,
    }));

    const txManager = await TxManager.new(web3);

    const accounts = [...Array(ACCOUNTS_COUNT)].map(() => {
        const account = web3.eth.accounts.create();
        return account;
    });
    console.log(`> Created ${accounts.length} accounts`);

    const app = express();
    const port = 8181;

    app.get("/run-single", async (req, res) => {
        const accountIdx = Math.floor(Math.random() * accounts.length);
        const account = accounts[accountIdx];
        try {
            const tx = await txManager.signTransaction(account);
            await txManager.sendTransaction(tx.rawTx, tx.txHash);
            res.send("OK");
        } catch (error) {
            // console.error(`[${new Date().toLocaleTimeString()}] [ERROR] ${error.message}`);
            res.status(500).send("Error");
        }
    });

    app.get("/pendings", async (req, res) => {
        res.send(txManager.logPendings().join("\n") + "\n");
    });

    app.listen(port, () => {
        console.log(`> Listening at http://localhost:${port}`);
    });
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
