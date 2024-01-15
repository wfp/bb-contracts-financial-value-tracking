import ProgressBar from "progress";

export const A_DAY = 3600 * 24;
export const A_WEEK = A_DAY * 7;

export function flatten<T>(vec: T[][]): T[] {
	return vec.reduce((acc, values) => acc.concat(values), []);
}

export function sleep(durationInMs: number) {
	return new Promise((resolve) => setTimeout(resolve, durationInMs));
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
	const numChunks = Math.ceil(values.length / chunk_size);
	const chunks = Array.from(new Array(numChunks)).map((_, i) => {
		return values.slice(i * chunk_size, (i + 1) * chunk_size);
	});
	return chunks;
}

export async function retry<T>(asyncFn: () => Promise<T>): Promise<T> {
	let retriesCount = 0;
	while (retriesCount < 5) {
		try {
			return await asyncFn();
		} catch (error) {
			retriesCount += 1;
			// console.error(`[ERROR] Failed with ${error.message} ; retry #${retriesCount}`);
		}
		await sleep(250 * retriesCount);
	}
	return asyncFn();
}

export async function wrap<T>(name: string, p: Promise<T>): Promise<T> {
	try {
		const r = await p;
		return r;
	} catch (error) {
		error.message = `[${name}] ${error.message}`;
		throw error;
	}
}

/// Returns an array of 0..num
export function range(num: number): number[] {
	return Array.from(new Array(num)).map((_, i) => i);
}

export function getProgressBar(len: number, title?: string) {
	return new ProgressBar(`  ${title || "working"} [:bar] :percent :etas :elapseds (:current/:total)`, {
		complete: "=",
		incomplete: " ",
		width: 20,
		total: len,
	});
}

export async function asyncBatch<T, U>(
	items: T[],
	async_fn: (val: T, index: number) => Promise<U>,
	options?: { concurrency?: number; progress?: boolean; retries?: number },
): Promise<U[]> {
	if (items.length === 0) {
		return [];
	}

	const numRetries = (options && options.retries) || 0;
	const concurrency = (options && options.concurrency) || 20;
	const showProgress = (options && options.progress) || false;
	const progressBar = showProgress ? getProgressBar(items.length) : null;
	const results: U[] = [];
	const executing: Promise<U | void>[] = [];
	const retries: { [key: number]: number } = {};

	let failed = false;
	let failure: Error | null = null;

	if (progressBar) {
		progressBar.render();
	}

	async function execute(i: number): Promise<U | void> {
		try {
			const result = await async_fn(items[i], i);
			if (progressBar) {
				progressBar.tick();
			}
			return result;
		} catch (error) {
			const i_retries = retries[i] || 0;
			if (i_retries < numRetries) {
				retries[i] = i_retries + 1;
				console.log(`Retrying element ${i} (#${i_retries + 1}) (failed with: ${error.message})`);
				await sleep(Math.random() * 1_000 + 100 ** i_retries);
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

		if (i >= concurrency - 1) {
			const result = await executing.shift();
			if (result) {
				results.push(result);
			}
		}
	}

	if (failed) {
		throw failure;
	}

	const remResults = (await Promise.all(executing)) as U[];

	if (failed) {
		throw failure;
	}

	return results.concat(remResults);
}
