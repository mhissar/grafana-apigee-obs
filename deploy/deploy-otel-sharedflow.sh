#!/usr/bin/env bash
# Deploys sf-OTel-ExportSpan + its PropertySet through the Apigee API.
# NOT EXECUTED by the author (no Apigee organisation reachable from the build sandbox): run first in DEV.
# Usage: ORG=my-apigee-org ENV=dev SYSLOG_HOST=otel-syslog.dev.example.internal [SYSLOG_PORT=6514] ./deploy/deploy-otel-sharedflow.sh
set -euo pipefail
: "${ORG:?ORG required}"; : "${ENV:?ENV required}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
API="https://apigee.googleapis.com/v1/organizations/${ORG}"
TOKEN="$(gcloud auth print-access-token)"
auth=(-H "Authorization: Bearer ${TOKEN}")

# 1. Bundle zip. MessageLogging Host and Port cannot be variables: substitute them per environment.
: "${SYSLOG_HOST:?SYSLOG_HOST required (syslog TLS endpoint of the relay for this environment)}"
SYSLOG_PORT="${SYSLOG_PORT:-6514}"
BUILD="$(mktemp -d)"; trap 'rm -rf "$BUILD"' EXIT
cp -r "$ROOT/sharedflow/sf-OTel-ExportSpan/sharedflowbundle" "$BUILD/"
sed -i -E "s#<Host>[^<]*</Host>#<Host>${SYSLOG_HOST}</Host>#; s#<Port>[^<]*</Port>#<Port>${SYSLOG_PORT}</Port>#" "$BUILD"/sharedflowbundle/policies/ML-Export-OTel-Span-*.xml
( cd "$BUILD" && zip -qr bundle.zip sharedflowbundle )

# 2. PropertySet otel-config (one per environment: edit config/otel-config.properties first)
curl -fsS -X POST "${auth[@]}" -H "Content-Type: application/octet-stream" \
  --data-binary @"$ROOT/config/otel-config.properties" \
  "${API}/environments/${ENV}/resourcefiles?type=properties&name=otel-config" >/dev/null \
|| curl -fsS -X PUT "${auth[@]}" -H "Content-Type: application/octet-stream" \
  --data-binary @"$ROOT/config/otel-config.properties" \
  "${API}/environments/${ENV}/resourcefiles/properties/otel-config" >/dev/null
echo "PropertySet otel-config ready in ${ENV}"

# 3. Import + deploy the shared flow
REV="$(curl -fsS -X POST "${auth[@]}" -F file=@"$BUILD/bundle.zip" \
  "${API}/sharedflows?name=sf-OTel-ExportSpan&action=import" | python3 -c 'import sys,json;print(json.load(sys.stdin)["revision"])')"
curl -fsS -X POST "${auth[@]}" \
  "${API}/environments/${ENV}/sharedflows/sf-OTel-ExportSpan/revisions/${REV}/deployments?override=true" >/dev/null
echo "sf-OTel-ExportSpan revision ${REV} deployed in ${ENV} (syslog ${SYSLOG_HOST}:${SYSLOG_PORT})"
