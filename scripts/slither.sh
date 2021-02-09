#!/bin/bash

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"

slither --config-file $DIR/../slither.conf.json .

python $DIR/../slither/run.py
