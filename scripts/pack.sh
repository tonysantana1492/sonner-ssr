#!/bin/sh
set -eu
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
npm pack --ignore-scripts --json --pack-destination "$dir" > "$dir/pack.json"
node scripts/pack.mjs "$dir/pack.json"
target=demo/node_modules/sonner-ssr
if [ -L "$target" ]; then echo "Expected a standalone demo package" >&2; exit 1; fi
rm -rf "$target"
mkdir -p "$target"
tar -xzf "$dir"/*.tgz --strip-components=1 -C "$target"
