# sf-OTel-ExportSpan - Apigee X root span export to the OpenTelemetry collector (Grafana Tempo)

Phase 1 (PREPARE) runs in the TargetEndpoint request flow right after `FC-W3C-TraceContext`. Phase 2 (EXPORT) runs in the
proxy PostClientFlow with a MessageLogging policy (syslog TCP + TLS, one line of OTLP JSON). It is silent-fail by construction.
A small syslog-to-OTLP relay converts the line into an OTLP/HTTP request for the collector.

| Folder | Content |
|---|---|
| `docs/` | Architecture document (Word): need analysis, design, latency and scalability evaluation |
| `diagrams/` | Sequence and architecture diagrams: `.svg`, editable `.drawio`, `.mmd` (Mermaid), `.png` previews |
| `sharedflow/` | Shared flow bundle source and importable zip |
| `relay/` | Syslog-to-OTLP relay (Node.js 18+, no dependency) |
| `pilot-proxy-integration/` | FlowCallout policy, TargetEndpoint and ProxyEndpoint excerpts for the pilot proxy |
| `config/` | PropertySet, collector configurations (reference, local test, load test) |
| `tests/` | `node tests/run-sharedflow-tests.js` (set `OTELCOL_BIN` to also run the relay and a real collector) |
| `loadtest/` | Collector and relay benchmarks, sample payload, results |
| `deploy/` | API deployment script (not executed on a real organisation) |

Placeholders to replace: `otel-syslog.dev.example.internal` (syslog endpoint of the relay), `otel-collector.dev.example.internal`
(collector), `my-apigee-org`, service namespace `example`.

Re-generate diagrams: `python3 diagrams/src/build_sequence.py && python3 diagrams/src/build_architecture.py` (run from `diagrams/src`).
