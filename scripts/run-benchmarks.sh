#!/bin/bash

# Executes cleanup function at script exit.
trap cleanup EXIT

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
TMPDIR="/tmp/bb-data/parity/$( date -Is )"

cleanup() {
    # Kill the Parity instance that we started
    if [ -n "$PARITY_PID" ]; then
        ## Kill all the children first (spawned when running
        ## via yarn)
        kill -TERM $(ps -o pid= --ppid $PARITY_PID) 2>/dev/null
        kill -TERM $PARITY_PID 2>/dev/null
    fi

    echo "Waiting for Parity-Ethereum to exit..."
    wait $PARITY_PID

    rm -rf "$TMPDIR"
    echo "Removed temporary data-directory at $TMPDIR"
}

echo "Creating chain data temporary at: $TMPDIR"
mkdir -p "$TMPDIR"


echo "Starting Parity-Ethereum..."

parity --chain "$DIR/../chainspec/dev-spec.json" \
    -d "$TMPDIR" \
    --reseal-min-period 0 \
    --no-persistent-txqueue \
    --gas-floor-target 20000000 \
    > "$TMPDIR/parity-logs.out" 2>&1 &

PARITY_PID=$!

npx ts-node $DIR/benchmarks/index.ts
