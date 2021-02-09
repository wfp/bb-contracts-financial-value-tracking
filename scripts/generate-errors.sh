#!/bin/bash

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
TYPES_DIR="$DIR/../types/"

if [ ! -d "$TYPES_DIR" ]; then
    mkdir "$TYPES_DIR";
fi

cat "$DIR/../contracts/v2/Errors.sol" | \
    grep "string constant" | \
    egrep -o "[^ ]+ *= *\".+\"" | \
    sed "s/ *= */: /" | \
    awk 'BEGIN {print "const CustomErrors = {"} {print "\t" $0 ","} END {print "};\n\nexport default CustomErrors;"}' \
    > "$TYPES_DIR/custom_errors.ts"
