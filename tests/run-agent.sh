#!/bin/sh
# Offline tests for the chat agent, repeats, reminders and tools. No network, no device.
set -eu
cd "$(dirname "$0")/.."
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
node_modules/.bin/tsc --ignoreConfig --module commonjs --moduleResolution node --outDir "$out" --rootDir src --ignoreDeprecations 6.0 src/services/agent/agent.ts --target es2022 --skipLibCheck --esModuleInterop --types node
NODE_PATH="$PWD/node_modules" TZ=Asia/Kolkata node tests/agent.cjs "$out" "$out/test.db"
