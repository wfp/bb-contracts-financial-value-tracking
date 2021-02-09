import path from "path";

export const STATS_DIRPATH = path.resolve("/tmp/bb-data/stats/" + new Date().toISOString().slice(0, 19));
export const CLIENT_DB_DIRPATH = path.join(STATS_DIRPATH, "../../db");
export const PROC_STATS_FILEPATH = path.join(STATS_DIRPATH, "proc.csv");

const RUNNING_FULL = (!!process.env["FULL"]) || false;

export const NUM_VENDORS = 20;
// const NUM_WEEKS = 52 * 2;
export const NUM_WEEKS = 2;

export const NUM_BENEFICIARIES = RUNNING_FULL ? 50_000 : 50;
export const TX_PER_DAY = RUNNING_FULL ? 4_500 : 450;
// const TX_PER_DAY = RUNNING_FULL ? 1_500 : 450;

// Each week, this percentage of the transactions will be adjusted
// (half up, half down)
export const ADJUSTMENTS_PERCENTAGE = 5;
export const ADJUSTMENTS_AMOUNT_PERCENTAGE = 10;

export const TOKEN_AMOUNT = 500;
