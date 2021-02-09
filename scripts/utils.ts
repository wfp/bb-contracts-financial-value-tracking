import child_process from "child_process";
import path from "path";

import ProgressBar from "progress";
import { promisify } from "util";

export const A_DAY = 3600 * 24;
export const A_WEEK = A_DAY * 7;

function num_to_str_core(val: number, divisor: number, suffix: string, unit?: string, decimals?: number) {
    const v = val / (10 ** divisor);
    const d = Math.pow(10, decimals === undefined ? 1 : decimals);
    const n = Math.round(v * d) / d;
    const space = suffix.length + (unit || "").length > 0 ? "" : "";
    return `${n}${space}${suffix}${unit || ""}`;
}

export function num_to_str(val: number, unit?: string, decimals?: number): string {
    if (val < 0) {
        return `-${num_to_str(Math.abs(val), unit, decimals)}`;
    }
    if (val > 10**9) {
        return num_to_str_core(val, 9, "G", unit);
    }
    if (val > 10**6) {
        return num_to_str_core(val, 6, "M", unit);
    }
    if (val > 10**3) {
        return num_to_str_core(val, 3, "K", unit);
    }
    if (val < 10**-3) {
        return num_to_str_core(val, -6, "u", unit);
    }
    if (val < 10**0) {
        return num_to_str_core(val, -3, "m", unit);
    }
    return num_to_str_core(val, 0, "", unit);
}

export async function batch_call<T>(num_calls: number, call_fn: () => Promise<T>) {
    const n = Math.ceil(num_calls / 100);
    const results: T[] = [];
    for (let j = 0; j < n; j += 1) {
        const promises = [];
        const n_i = j === n - 1
            ? num_calls - (n - 1) * 100
            : 100;

        for (let i = 0; i < n_i; i += 1) {
            promises.push(call_fn());
        }
        results.push(...(await Promise.all(promises)));
    }
    return results;
}

export function get_progress_bar(len: number, title?: string) {
    return new ProgressBar(`  ${title || "working"} [:bar] :percent :etas :elapseds (:current/:total)`, {
        complete: '=',
        incomplete: ' ',
        width: 20,
        total: len,
    });
}

export function uniq(values: string[]): string[] {
    const map = {} as { [key: string]: boolean };
    return values.filter((v) => {
        if (!map[v]) {
            map[v] = true;
            return true;
        } else {
            return false;
        }
    });
}

export function chunk<T>(values: T[], chunk_size: number): T[][] {
    const num_chunks = Math.ceil(values.length / chunk_size);
    const chunks = Array.from(new Array(num_chunks)).map((_, i) => {
        return values.slice(i * chunk_size, (i + 1) * chunk_size);
    });
    return chunks;
}

/// Returns an array of 0..num
export function new_index_array(num: number): number[] {
    return Array.from(new Array(num)).map((_, i) => i);
}

export async function async_batch<T, U>(
    items: T[],
    async_fn: (val: T, index: number) => Promise<U>,
    options?: { concurrency?: number; progress?: boolean; retries?: number  },
): Promise<U[]> {
    if (items.length === 0) {
        return [];
    }

    const num_retries = (options && options.retries) || 0;
    const concurrency = (options && options.concurrency) || 20;
    const show_progress = (options && options.progress) || false;
    const progress_bar = show_progress
        ? get_progress_bar(items.length)
        : null;
    const results: U[] = [];
    const executing: Promise<U | void>[] = [];
    const retries: { [key: number]: number } = {};

    let failed = false;
    let failure: Error | null = null;

    async function execute(i: number): Promise<U | void> {
        try {
            const result = await async_fn(items[i], i);
            if (progress_bar) {
                progress_bar.tick();
            }
            return result;
        } catch (error) {
            const i_retries = retries[i] || 0;
            if (i_retries < num_retries) {
                retries[i] = i_retries + 1;
                console.log(`Retrying element ${i} (#${i_retries + 1}) (failed with: ${error.message})`);
                await sleep(Math.random() *1_000 + (100**i_retries));
                return execute(i);
            }

            if (!failed) {
                failed = true;
                failure = error;
            }
        }
    }

    for (let i = 0; i < items.length; i += 1) {
        if (failed) {
            break;
        }

        executing.push(execute(i));

        if (i >= (concurrency - 1)) {
            const result = await executing.shift();
            if (result) {
                results.push(result);
            }
        }
    }

    if (failed) {
        throw failure;
    }

    const rem_results = await Promise.all(executing) as U[];

    if (failed) {
        throw failure;
    }

    const full_results = results.concat(rem_results);
    return full_results;
}

export function flatten<T>(vec: T[][]): T[] {
    return vec.reduce((acc, values) => acc.concat(values), []);
}

export async function count_lines(filepath: string) {
    const result = await promisify(child_process.exec)(`wc ${path.resolve(filepath)}`);
    const match = /([0-9]+)\s+.*/.exec(result.stdout);
    if (!match) {
        throw new Error(`Failed find lines count in: "${result.stdout}"`);
    }
    return parseInt(match[1]);
}

export async function sleep(duration_in_ms: number) {
    return new Promise((resolve) => setTimeout(resolve, duration_in_ms));
}
