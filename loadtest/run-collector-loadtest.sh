#!/usr/bin/env bash
# Local collector ingest benchmark (loopback, plain HTTP, 1 span per request exactly like the sharedflow).
# Usage: OTELCOL_BIN=/path/otelcol ./run-collector-loadtest.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
"${OTELCOL_BIN:?set OTELCOL_BIN}" --config "$HERE/../config/otel-collector-loadtest.yaml" >/tmp/otelcol-load.log 2>&1 &
PID=$!; trap 'kill $PID 2>/dev/null' EXIT; sleep 2
for C in 1 10 50 200; do
  echo "=== concurrency $C (keep-alive) ==="
  ab -k -q -n $((C<10?5000:60000)) -c $C -p "$HERE/span-payload.json" -T application/json http://127.0.0.1:4318/v1/traces 2>&1 \
    | egrep "Requests per second|Time per request.*mean\)|Failed requests|Non-2xx|  50%|  95%|  99%|  100%"
done
ps -o rss= -p $PID | awk '{printf "collector RSS: %.0f MiB\n",$1/1024}'
