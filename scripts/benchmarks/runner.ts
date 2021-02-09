import { num_to_str } from "../utils";
import { get_logger } from "./logs";

interface TaskVariable {
    short: string;
    desc: string;
    values: number[];
}

export async function run_task(
    name: string,
    variables: TaskVariable[],
    run_func: (...args: number[]) => Promise<number>,
) {
    const logger = get_logger();
    const num_runs = variables.length + 1;
    const gas_usages: number[] = [];

    logger.info(`Running ${num_runs} benchmarks for \`${name}\` ...`);

    for (let i = 1; i <= num_runs; i += 1) {
        console.log(`> [${i}/${num_runs}] Run #${i}`);
        const run_args = variables.map((var_val, var_idx) => {
            return (i >= 2) && (var_idx === i - 2)
                ? var_val.values[1]
                : var_val.values[0];
        });
        const gas_usage = await run_func(...run_args);
        gas_usages.push(gas_usage);
    }

    const coeffs = variables.map((var_val, var_idx) => {
        const gas_usage_0 = gas_usages[0];
        const gas_usage_1 = gas_usages[var_idx + 1];
        return (gas_usage_1 - gas_usage_0) / (var_val.values[1] - var_val.values[0]);
    });

    const constant = gas_usages[0] - variables.reduce((sum, var_val, var_idx) => {
        return sum + coeffs[var_idx] * var_val.values[0];
    }, 0);

    const descriptions = variables.map((var_val) => `${var_val.short}=${var_val.desc}`).join(" ; ");
    const formula = variables.map((var_val, var_idx) => `${num_to_str(coeffs[var_idx])} * ${var_val.short}`).join(" + ");
    logger.info(`Gas usage: (${descriptions})`);
    logger.info(`\t${formula} + ${num_to_str(constant)}\n`);
}
