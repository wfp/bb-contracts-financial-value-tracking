import Web3 from "web3";
import { HttpProvider } from "web3-core";

/// Send an `increase_time` request to the
/// node
export async function increase_time (web3: Web3, duration_in_s: number) {
    const web3_provider = web3.currentProvider as HttpProvider;
    return new Promise((resolve, reject) => {
        web3_provider.send({
            jsonrpc: "2.0",
            method: "evm_increaseTime",
            params: [ duration_in_s ],
            id: new Date().getSeconds()
        }, (error) => {
            if (error) {
                return reject(error);
            }

            web3_provider.send({
                jsonrpc: "2.0",
                method: "evm_mine",
                params: [],
                id: new Date().getSeconds()
            }, (error) => {
                if (error) {
                    return reject(error);
                }

                resolve();
            });
        });
    });
}

/// Return a mapping of roles based on the given
/// list of accounts
export function get_roles(accounts: string[]) {
    const owner = accounts[0];
    const authorised = [ accounts[1], accounts[2] ];
    const beneficiaries = [ accounts[3], accounts[4] ];
    const vendors = [ accounts[5], accounts[6] ];
    const others = accounts.slice(7);

    return {
        owner,
        authorised,
        beneficiaries,
        vendors,
        others
    };
}

/// Returns whether the given transaction contains
/// the given event (name) and optionnaly the right
/// arguments
export function contains_event(tx: Truffle.TransactionResponse<Truffle.AnyEvent>, event_name: string, ...args: (string | number)[]) {
    const logs = tx.logs
        .filter((log) => log.event === event_name)
        .filter((log) => {
            const log_args_len = log.args["__length__"];
            const log_args = Array.from(Array(log_args_len).keys()).map(i => log.args[i]);
            // Check for each args (if any) if they are in the log args
            for (const arg of args) {
                const found_arg = log_args.findIndex((log_arg) => log_arg == arg) >= 0;
                if (!found_arg) {
                    return false;
                }
            }
            return true;
        });

    return logs.length > 0;
}

export async function assert_error<T>(call_promise: Promise<T>, error_message: string) {
    let init_error: Error | null = null;
    try {
        throw new Error("");
    } catch (e) {
        init_error = e as Error;
    }

    try {
        await call_promise;
    } catch (error) {
        const err_regex_0 = /VM Exception .+ -- Reason given: (.+)./;
        const err_regex_1 = /VM Exception .+ revert (.+)/;
        const err_matches = err_regex_0.exec(error.message) || err_regex_1.exec(error.message);

        if (err_matches === null) {
            console.error(init_error);
        }
        assert(err_matches !== null, `Not a VM exception: ${error.message}`);
        const err_msg = (err_matches as RegExpExecArray)[1];
        if (err_msg !== error_message) {
            console.error(init_error);
        }
        assert.equal(err_msg, error_message, "Failed to find the right error message");
        return;
    }
    assert(false, "Failed to throw an error.");
}

export function generate_tx_id (web3: Web3) {
    return web3.utils.sha3(Date.now() + ";" + Math.random()) as string;
}
