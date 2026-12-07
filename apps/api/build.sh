#!/bin/sh
# Build check: byte-compile the sources using the already-installed environment.
set -e
uv run --no-sync --offline python -m compileall -q app
