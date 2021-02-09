export async function async_batch<T, U>(
    items: T[],
    async_fn: (val: T, index: number) => Promise<U>,
    options?: { concurrency?: number; retries?: number  },
): Promise<U[]> {
    if (items.length === 0) {
        return [];
    }

    const num_retries = (options && options.retries) || 0;
    const concurrency = (options && options.concurrency) || 20;
    const results: U[] = [];
    const executing: Promise<U | void>[] = [];
    const retries: { [key: number]: number } = {};

    let failed = false;
    let failure: Error | null = null;

    async function execute(i: number): Promise<U | void> {
        try {
            const result = await async_fn(items[i], i);
            return result;
        } catch (error) {
            const i_retries = retries[i] || 0;
            if (i_retries < num_retries) {
                retries[i] = i_retries + 1;
                console.log(`Retrying element ${i} (#${i_retries + 1}) (failed with: ${error.message})`);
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

        if (i >= concurrency) {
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
