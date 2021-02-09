#!/bin/bash

# Executes cleanup function at script exit.
trap cleanup EXIT

cleanup() {
    # Kill the Ganache instance that we started
    if [ -n "$GANACHE_PID" ]; then
        ## Kill all the children first (spawned when running
        ## via yarn)
        kill -TERM $(ps -o pid= --ppid $GANACHE_PID) 2>/dev/null
        kill -TERM $GANACHE_PID 2>/dev/null
    fi
}

echo "Starting Ganache..."
npx ganache-cli --gasLimit 0x1fffffffffffff --allowUnlimitedContractSize --port 7545 \
    > /dev/null &
GANACHE_PID=$!

## Run the tests
npx truffle test --network development
# npx truffle test --network development test/BuildingBlocksV2.js
