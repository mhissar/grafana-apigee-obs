#!/usr/bin/env bash
# Deploys ld-shared-OTel-ExportSpan + its environment configuration through the Apigee API.
# NOT EXECUTED by the author (no Apigee organisation reachable from the build sandbox): run first in DEV.
# Usage: ORG=fr-apigeex-dev ENV=dev ./deploy/deploy-otel-sharedflow.sh
set -euo pipefail
: "${ORG:?ORG required}"; : "${ENV:?ENV required}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
API="https://apigee.googleapis.com/v1/organizations/${ORG}"
TOKEN="$(gcloud auth print-access-token)"
auth=(-H "Authorization: Bearer ${TOKEN}")

# 1. Bundle zip (top-level directory must be "sharedflowbundle")
( cd "$ROOT/sharedflow/ld-shared-OTel-ExportSpan" && rm -f ../ld-shared-OTel-ExportSpan.zip && zip -qr ../ld-shared-OTel-ExportSpan.zip sharedflowbundle )

# 2. PropertySet otel-config (one per environment: edit config/otel-config.properties first)
curl -fsS -X POST "${auth[@]}" -H "Content-Type: application/octet-stream" \
  --data-binary @"$ROOT/config/otel-config.properties" \
  "${API}/environments/${ENV}/resourcefiles?type=properties&name=otel-config" >/dev/null \
|| curl -fsS -X PUT "${auth[@]}" -H "Content-Type: application/octet-stream" \
  --data-binary @"$ROOT/config/otel-config.properties" \
  "${API}/environments/${ENV}/resourcefiles/properties/otel-config" >/dev/null
echo "PropertySet otel-config ready in ${ENV}"

# 3. TargetServer ts-otel-collector (DEV file provided; create <env> variants for the other environments)
TS="$ROOT/config/targetserver-otel-collector.${ENV}.json"
[ -f "$TS" ] || { echo "Missing $TS : create it for ${ENV}"; exit 1; }
curl -fsS -X POST "${auth[@]}" -H "Content-Type: application/json" -d @"$TS" \
  "${API}/environments/${ENV}/targetservers" >/dev/null \
|| curl -fsS -X PUT "${auth[@]}" -H "Content-Type: application/json" -d @"$TS" \
  "${API}/environments/${ENV}/targetservers/ts-otel-collector" >/dev/null
echo "TargetServer ts-otel-collector ready in ${ENV}"

# 4. Import + deploy the shared flow
REV="$(curl -fsS -X POST "${auth[@]}" -F file=@"$ROOT/sharedflow/ld-shared-OTel-ExportSpan.zip" \
  "${API}/sharedflows?name=ld-shared-OTel-ExportSpan&action=import" | python3 -c 'import sys,json;print(json.load(sys.stdin)["revision"])')"
curl -fsS -X POST "${auth[@]}" \
  "${API}/environments/${ENV}/sharedflows/ld-shared-OTel-ExportSpan/revisions/${REV}/deployments?override=true" >/dev/null
echo "ld-shared-OTel-ExportSpan revision ${REV} deployed in ${ENV}"
