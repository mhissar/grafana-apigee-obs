from scene import Scene
s = Scene(1900, 940, "Apigee X to Grafana - target architecture")
B, G, O, Y, T, GR = "#4285F4", "#34A853", "#F46800", "#FBBC04", "#12B5CB", "#5F6368"
s.text(40, 44, "Apigee X observability - target architecture (pilot proxy)", 22, True)
s.text(40, 68, "Numbers follow the request. Green and dark orange boxes = new components. Orange arrows = telemetry path (OTLP).", 13, False, GR)

# Client + backend (left)
s.rect(40, 190, 150, 90, "#F1F3F4", GR, "Client app\n(consumer)", 14, True, "#202124", 12, shadow=True)
s.rect(40, 395, 150, 100, "#E4F7FB", T, "Backend service\n(target)\nOTel-instrumented", 13, True, "#202124", 12, shadow=True)

# Apigee region
s.rect(250, 110, 790, 760, "#F8FAFF", B, "", 18, sw=2)
s.text(272, 140, "Apigee X  -  org my-apigee-org  /  pilot proxy", 15, True, "#1967D2")
# ProxyEndpoint PreFlow
s.rect(275, 160, 740, 140, "#E8F0FE", "#AECBFA", "TargetEndpoint  -  PreFlow (request to the backend)", 12.5, True, "#1967D2", 10, valign="top")
s.rect(295, 205, 330, 80, "#FFFFFF", B, "FlowCallout\nsf-W3C-TraceContext\n(existing: traceparent, tracestate, baggage)", 12, False, "#202124", 10)
s.rect(665, 205, 330, 80, "#E6F4EA", G, "FlowCallout\nsf-OTel-ExportSpan\nphase 1 : PREPARE (sampling, spanId, otel.* vars)", 12, True, "#0D652D", 10, 2.2, shadow=True)
s.line([(625, 245), (665, 245)], B, 2)
s.circle(309, 205, 11, B, "2"); s.circle(679, 205, 11, G, "3")
# backend call
s.rect(275, 320, 740, 100, "#E8F0FE", "#AECBFA", "Call to the backend", 12.5, True, "#1967D2", 10, valign="top")
s.rect(295, 352, 700, 54, "#FFFFFF", B, "traceparent 00-{traceId}-{spanId}-{flags}  forwarded to the backend  (spanId = Apigee span)", 12, False, "#202124", 10)
s.circle(309, 352, 11, B, "4")
# PostClientFlow
s.rect(275, 440, 740, 130, "#FEF7E0", "#FDE293", "ProxyEndpoint  -  PostClientFlow (runs AFTER the client got the response)", 12.5, True, "#B06000", 10, valign="top")
s.rect(665, 480, 330, 76, "#E6F4EA", G, "FlowCallout\nsf-OTel-ExportSpan\nphase 2 : EXPORT (MessageLogging, silent fail)", 12, True, "#0D652D", 10, 2.2, shadow=True)
s.rect(295, 480, 330, 76, "#FFFFFF", "#DADCE0", "Only FlowCallout, MessageLogging and\nServiceCallout are allowed here\n=> no JavaScript in this phase", 11.5, False, GR, 10, dash=True)
s.circle(679, 480, 11, G, "5")
# Shared flow detail
s.rect(275, 595, 740, 255, "#E6F4EA", G, "", 12, sw=2, dash=True)
s.text(293, 622, "Shared flow  sf-OTel-ExportSpan  (new)", 14, True, "#0D652D")
s.rect(295, 640, 220, 70, "#FFFFFF", G, "JS-Prepare-OTel-Span\n(phase 1, not in PostClientFlow)", 12, True, "#202124", 8)
s.rect(535, 640, 220, 70, "#FFFFFF", G, "ML-Export-OTel-Span-Ok\n(status < 500)", 12, True, "#202124", 8)
s.rect(775, 640, 220, 70, "#FFFFFF", G, "ML-Export-OTel-Span-Error\n(status >= 500, span status = ERROR)", 12, True, "#202124", 8)
s.rect(295, 735, 330, 90, "#FFFFFF", "#9AA0A6", "PropertySet  otel-config  (per environment)\nenabled, sample.ratio, exclude.paths,\nservice.name / namespace, deployment.environment", 11.5, False, "#202124", 8, dash=True)
s.rect(645, 735, 350, 90, "#FFFFFF", "#9AA0A6", "Syslog target in the policy (per environment)\notel-syslog.dev.example.internal : 6514, TCP + TLS\nHost / Port are static: set at deployment", 11.5, False, "#202124", 8, dash=True)

# Platform team region
s.rect(1180, 110, 690, 760, "#FFFBF5", O, "", 18, sw=2)
s.text(1202, 140, "Platform team  -  observability stack", 15, True, "#C25400")
s.rect(1210, 470, 250, 100, "#FEF3E0", "#E37400", "Syslog-OTLP relay  (NEW)\nTCP + TLS :6514 behind a\nTCP load balancer / DNS\nbatch, bounded queue, drop on overflow", 12, True, "#202124", 10, 2.2, shadow=True)
s.rect(1210, 200, 250, 190, "#FEF7E0", Y, "OpenTelemetry Collector\n(gateway, N stateless replicas)\n\nreceiver otlp/http :4318\nprocessor memory_limiter\nprocessor batch (8192 / 2 s)\nexporter otlp -> Tempo", 12, True, "#202124", 10, 2, shadow=True)
s.rect(1520, 200, 310, 190, "#FFF1E6", O, "Grafana Tempo\ndistributor -> ingester / block-builder\nobject storage\n\nlimits: rate_limit_bytes,\nburst_size_bytes, max_bytes_per_trace", 12, True, "#202124", 10, 2, shadow=True)
s.rect(1520, 470, 310, 80, "#FCE8E6", "#EA4335", "Grafana\nExplore (TraceQL), dashboards, Tempo data source", 12, True, "#202124", 10, shadow=True)

# connections
s.line([(190, 235), (275, 235)], GR, 2)                                   # client -> proxy
s.text(232, 224, "1", 12, True, GR, "middle")
s.line([(275, 379), (190, 445)], B, 2)                                    # target -> backend
s.line([(995, 518), (1210, 518)], O, 2.6)                                 # export -> relay
s.text(1102, 482, "6  syslog TCP + TLS\none-line OTLP JSON\n(PSC / peering, DNS)", 11.5, True, "#B06000", "middle")
s.line([(1335, 470), (1335, 390)], O, 2.6)                                # relay -> collector
s.text(1345, 435, "7  POST /v1/traces", 11.5, True, "#B06000")
s.line([(1460, 295), (1520, 295)], O, 2.6)                                # collector -> tempo
s.text(1490, 282, "8  OTLP", 11.5, True, "#B06000", "middle")
s.line([(1675, 470), (1675, 390)], "#C5221F", 2.2)                        # grafana -> tempo (query)
s.text(1685, 435, "9  TraceQL / trace ID", 11.5, True, "#C5221F")
s.line([(115, 495), (115, 905), (1195, 905), (1195, 295), (1210, 295)], G, 2.4)        # backend -> collector path
s.text(650, 897, "A  backend spans (OTLP, parent = Apigee spanId) -> collector (own path)", 12, True, "#0B8043", "middle")
s.h = 940
open("../architecture-apigee-otel-collector-tempo-grafana.svg", "w").write(s.svg())
open("../architecture-apigee-otel-collector-tempo-grafana.drawio", "w").write(s.drawio())
