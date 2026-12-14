from scene import Scene
s = Scene(1900, 940, "Apigee X to Grafana - target architecture")
B, G, O, Y, T, GR = "#4285F4", "#34A853", "#F46800", "#FBBC04", "#12B5CB", "#5F6368"
s.text(40, 44, "Apigee X observability - target architecture (pilot proxy)", 22, True)
s.text(40, 68, "Numbers 1-3 follow the request. Green = new component. Orange arrows = telemetry path (OTLP).", 13, False, GR)

# Client + backend (left)
s.rect(40, 190, 150, 90, "#F1F3F4", GR, "Client app\n(consumer)", 14, True, "#202124", 12, shadow=True)
s.rect(40, 395, 150, 100, "#E4F7FB", T, "Backend service\n(target)\nOTel-instrumented", 13, True, "#202124", 12, shadow=True)

# Apigee region
s.rect(250, 110, 790, 760, "#F8FAFF", B, "", 18, sw=2)
s.text(272, 140, "Apigee X  -  org fr-apigeex-dev  /  pilot proxy", 15, True, "#1967D2")
# TargetEndpoint PreFlow
s.rect(275, 160, 740, 140, "#E8F0FE", "#AECBFA", "TargetEndpoint  -  PreFlow (request)  -  phase 1, no call to the collector", 12.5, True, "#1967D2", 10, valign="top")
s.rect(295, 205, 330, 80, "#FFFFFF", B, "FlowCallout\nld-shared-W3C-TraceContext\n(existing: traceparent, tracestate, baggage)", 12, False, "#202124", 10)
s.rect(665, 205, 330, 80, "#E6F4EA", G, "FlowCallout\nld-shared-OTel-ExportSpan\nphase 1 : PREPARE (sampling, spanId, otel.* vars)", 12, True, "#0D652D", 10, 2.2, shadow=True)
s.line([(625, 245), (665, 245)], B, 2)
s.circle(309, 205, 11, B, "2"); s.circle(679, 205, 11, G, "3")
# TargetEndpoint
s.rect(275, 320, 740, 100, "#E8F0FE", "#AECBFA", "HTTPTargetConnection  -  request to the backend", 12.5, True, "#1967D2", 10, valign="top")
s.rect(295, 352, 700, 54, "#FFFFFF", B, "traceparent 00-{traceId}-{spanId}-{flags}  forwarded to the backend  (spanId = Apigee span)", 12, False, "#202124", 10)
s.circle(309, 352, 11, B, "4")
# TargetEndpoint PostFlow
s.rect(275, 440, 740, 130, "#FEF7E0", "#FDE293", "TargetEndpoint  -  PostFlow (response)  -  the single call to the collector", 12.5, True, "#B06000", 10, valign="top")
s.rect(665, 480, 330, 76, "#E6F4EA", G, "FlowCallout\nld-shared-OTel-ExportSpan\nphase 2 : EXPORT (ServiceCallout, 500 ms)", 12, True, "#0D652D", 10, 2.2, shadow=True)
s.rect(295, 480, 330, 76, "#FFFFFF", "#DADCE0", "Any HTTP status of the collector is accepted\ncontinueOnError=true covers transport errors\nonly (refused, timeout)", 11.5, False, GR, 10, dash=True)
s.circle(679, 480, 11, G, "5")
# Shared flow detail
s.rect(275, 595, 740, 255, "#E6F4EA", G, "", 12, sw=2, dash=True)
s.text(293, 622, "Shared flow  ld-shared-OTel-ExportSpan  (new)", 14, True, "#0D652D")
s.rect(295, 640, 220, 70, "#FFFFFF", G, "JS-Prepare-OTel-Span\n(phase 1, request flow)", 12, True, "#202124", 8)
s.rect(535, 640, 220, 70, "#FFFFFF", G, "SC-Export-OTel-Span-Ok\n(status < 500)", 12, True, "#202124", 8)
s.rect(775, 640, 220, 70, "#FFFFFF", G, "SC-Export-OTel-Span-Error\n(status >= 500, span status = ERROR)", 12, True, "#202124", 8)
s.rect(295, 735, 330, 90, "#FFFFFF", "#9AA0A6", "PropertySet  otel-config  (per environment)\nenabled, sample.ratio, exclude.paths,\nservice.name / namespace, deployment.environment", 11.5, False, "#202124", 8, dash=True)
s.rect(645, 735, 350, 90, "#FFFFFF", "#9AA0A6", "TargetServer  ts-otel-collector  (per environment)\nlogexport-dev.elsapp.local : 4318, TLS\ntruststore = private CA of the collector", 11.5, False, "#202124", 8, dash=True)

# Neurones region
s.rect(1180, 110, 690, 760, "#FFFBF5", O, "", 18, sw=2)
s.text(1202, 140, "Neurones platform  -  observability stack", 15, True, "#C25400")
s.rect(1210, 470, 250, 80, "#FEF7E0", Y, "L7 load balancer / DNS\nlogexport-dev.elsapp.local:4318\nTLS, health check :13133", 12, True, "#202124", 10, shadow=True)
s.rect(1210, 200, 250, 190, "#FEF7E0", Y, "OpenTelemetry Collector\n(gateway, N stateless replicas)\n\nreceiver otlp/http :4318\nprocessor memory_limiter\nprocessor batch (8192 / 2 s)\nexporter otlp -> Tempo", 12, True, "#202124", 10, 2, shadow=True)
s.rect(1520, 200, 310, 190, "#FFF1E6", O, "Grafana Tempo\ndistributor -> ingester / block-builder\nobject storage\n\nlimits: rate_limit_bytes,\nburst_size_bytes, max_bytes_per_trace", 12, True, "#202124", 10, 2, shadow=True)
s.rect(1520, 470, 310, 80, "#FCE8E6", "#EA4335", "Grafana\nExplore (TraceQL), dashboards, Tempo data source", 12, True, "#202124", 10, shadow=True)

# connections
s.line([(190, 235), (275, 235)], GR, 2)                                   # client -> proxy
s.text(232, 224, "1", 12, True, GR, "middle")
s.line([(275, 379), (190, 445)], B, 2)                                    # target -> backend
s.line([(995, 518), (1210, 510)], O, 2.6)                                 # export -> LB
s.text(1102, 478, "6  POST /v1/traces\nOTLP/HTTP JSON\n(PSC / peering, DNS)", 11.5, True, "#B06000", "middle")
s.line([(1335, 470), (1335, 390)], O, 2.6)                                # LB -> collector
s.line([(1460, 295), (1520, 295)], O, 2.6)                                # collector -> tempo
s.text(1490, 282, "7  OTLP", 11.5, True, "#B06000", "middle")
s.line([(1675, 470), (1675, 390)], "#C5221F", 2.2)                        # grafana -> tempo (query)
s.text(1685, 435, "8  TraceQL / trace ID", 11.5, True, "#C5221F")
s.line([(115, 495), (115, 905), (1335, 905), (1335, 550)], G, 2.4)        # backend -> LB
s.text(700, 897, "A  backend spans (parent = Apigee spanId) -> same LB / collector", 12, True, "#0B8043", "middle")
s.h = 940
open("../architecture-apigee-otel-collector-tempo-grafana.svg", "w").write(s.svg())
open("../architecture-apigee-otel-collector-tempo-grafana.drawio", "w").write(s.drawio())
