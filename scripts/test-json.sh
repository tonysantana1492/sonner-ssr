#!/bin/sh
set -eu
export NEXT_TELEMETRY_DISABLED=1
export SONNER_SSR_SECRET="$(openssl rand -hex 32)"
export JSON_URL="http://127.0.0.1:3246"
mkdir -p tests/json-app/node_modules
if ! test -e tests/json-app/node_modules/sonner-ssr; then
  ln -s "$PWD/demo/node_modules/sonner-ssr" tests/json-app/node_modules/sonner-ssr
fi
node_modules/.bin/next build tests/json-app --webpack
node_modules/.bin/next start tests/json-app -H 127.0.0.1 -p 3246 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
curl -fsS --retry 10 --retry-connrefused --retry-delay 1 "$JSON_URL" >/dev/null
if [ "${RECOVERY_E2E:-0}" = 1 ]; then
  node scripts/test-recovery.mjs
else
  node scripts/test-json.mjs
fi
