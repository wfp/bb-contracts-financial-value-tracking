#!/bin/bash

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"

echidna $DIR/../contracts/v2/BuildingBlocksV2_ETest.sol \
    --contract "BuildingBlocksV2_ETest" \
    --config echidna.config.yaml
