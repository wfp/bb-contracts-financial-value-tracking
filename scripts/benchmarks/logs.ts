import path from "path";
import fs from "fs-extra";

import pidusage from "pidusage";
import { TransactionReceipt } from "web3-core";

import { get_setup } from "./contract";
import { STATS_DIRPATH, PROC_STATS_FILEPATH } from "./config";

fs.ensureDirSync(STATS_DIRPATH);
fs.writeFileSync(PROC_STATS_FILEPATH, "date;cpu;mem\n");

class Logger {
    log_filepath: string;

    constructor() {
        this.log_filepath = path.join(STATS_DIRPATH, "logs.txt");
    }

    info(msg: string) {
        const time_str = new Date().toISOString().slice(11, 19);
        const message = `[${time_str}] [INFO] ${msg}`;

        console.info(message);
        fs.appendFile(this.log_filepath, message + "\n");
    }

    error(msg: string) {
        const time_str = new Date().toISOString().slice(11, 19);
        const message = `[${time_str}] [ERROR] ${msg}`;

        console.error(message);
        fs.appendFile(this.log_filepath, message + "\n");
    }
}

const LOGGER = new Logger();

export function get_logger() {
    return LOGGER;
}

export async function save_stats(name: string, tx: TransactionReceipt, opt_stats?: {[key: string]: string | number}) {
    const stat_filename = `${name}.csv`;
    const stat_filepath = path.join(STATS_DIRPATH, stat_filename);
    const stats = opt_stats || {};
    // Create file with headers if it doesn't exist yet
    try {
        const file_stats = await fs.stat(stat_filepath);
        if (!file_stats.isFile()) {
            throw new Error(`File at ${stat_filepath} is not a file`);
        }
    } catch (e) {
        if (e.code === "ENOENT") {
            const headers_str = [
                "timestamp",
                "gas_used",
            ].concat(Object.keys(stats)).join(";") + "\n";
            await fs.writeFile(stat_filepath, headers_str);
        } else {
            throw e;
        }
    }

    const { contract } = await get_setup();
    const timestamp = await contract.methods.getTime().call();

    const csv_str = [timestamp, tx.gasUsed].concat(Object.values(stats)).join(";") + "\n";
    await fs.appendFile(stat_filepath, csv_str);
}

const started_at = Date.now();

export function save_proc_stats() {
    pidusage(process.pid).then((stats) => {
        const mem = stats.memory / 1024 / 1024;
        const cpu = stats.cpu;
        const date = Math.round((stats.timestamp - started_at) / 1_000);

        fs.appendFile(PROC_STATS_FILEPATH, [ date, cpu, mem ].join(";") + "\n");
    });
}
