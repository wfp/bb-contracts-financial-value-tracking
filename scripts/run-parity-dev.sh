#!/bin/bash

# Executes cleanup function at script exit.
trap cleanup EXIT

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
TMPDIR="/tmp/bb-data/parity/$( date -Is )"

cleanup() {
    rm -rf "$TMPDIR"
    echo "Removed temporary data-directory at $TMPDIR"
}

echo "Creating chain data temporary at: $TMPDIR"
mkdir -p "$TMPDIR"


echo "Starting Parity-Ethereum..."

openethereum --chain "$DIR/../chainspec/dev-spec.json" \
    -d "$TMPDIR" \
    --reseal-min-period 0 \
    --no-persistent-txqueue \
    --gas-floor-target 20000000
