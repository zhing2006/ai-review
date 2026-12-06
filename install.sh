#!/bin/sh
set -eu
root=$(CDPATH= cd -P -- "$(dirname -- "$0")" && pwd)
for interpreter in python3 python; do
    if command -v "$interpreter" >/dev/null 2>&1 &&
        "$interpreter" -c 'import sys; sys.exit(sys.version_info < (3, 9))' >/dev/null 2>&1; then
        exec "$interpreter" "$root/tools/install.py" "$@"
    fi
done
if command -v py >/dev/null 2>&1 &&
    py -3 -c 'import sys; sys.exit(sys.version_info < (3, 9))' >/dev/null 2>&1; then
    exec py -3 "$root/tools/install.py" "$@"
fi
printf '%s\n' 'Install Python 3.9 or later to run the installer.' >&2
exit 1
