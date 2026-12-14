# ld-shared-OTel-ExportSpan - Apigee X root span export to the OpenTelemetry collector

The shared flow is called once per request, in the TargetEndpoint response flow. It prepares the span (JavaScript, no network) and sends it to the collector with a ServiceCallout to the TargetServer `ts-otel-collector` (path `/v1/traces`). Every HTTP status of the collector is accepted; `continueOnError=true` covers transport errors only. No PostClientFlow, nothing in the ProxyEndpoint, no change to the outbound `traceparent`.

| Folder | Content |
|---|---|
| `docs/` | Architecture document (Word): need analysis, design, latency and scalability evaluation |
| `diagrams/` | Sequence and architecture diagrams: `.svg`, editable `.drawio`, `.mmd` (Mermaid), `.png` previews |
| `sharedflow/` | Shared flow bundle source and importable zip |
| `pilot-proxy-integration/` | FlowCallout policy and TargetEndpoint excerpt for the pilot proxy |
| `config/` | PropertySet, TargetServer (DEV), collector configurations (reference, local test, load test) |
| `tests/` | `node tests/run-sharedflow-tests.js` (set `OTELCOL_BIN` to also validate against a real collector) |
| `loadtest/` | Collector ingest benchmark script, sample payload, results |
| `deploy/` | API deployment script (not executed) |

Re-generate diagrams: `python3 diagrams/src/build_sequence.py && python3 diagrams/src/build_architecture.py`.
