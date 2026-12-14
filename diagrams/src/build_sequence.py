from scene import Scene
W = 1900
P = [  # name, subtitle, header color, fill, text color
 ("Client app", "consumer", "#5F6368", "#F1F3F4", "#FFFFFF"),
 ("Apigee X", "pilot proxy", "#4285F4", "#E8F0FE", "#FFFFFF"),
 ("SF sf-\nW3C-TraceContext", "existing", "#669DF6", "#E8F0FE", "#FFFFFF"),
 ("SF sf-\nOTel-ExportSpan", "NEW", "#34A853", "#E6F4EA", "#FFFFFF"),
 ("Backend", "target service", "#12B5CB", "#E4F7FB", "#FFFFFF"),
 ("Syslog-OTLP\nrelay", "NEW  (reference code)", "#E37400", "#FEF3E0", "#FFFFFF"),
 ("OTel Collector", "platform gateway", "#FBBC04", "#FEF7E0", "#202124"),
 ("Grafana Tempo", "trace store", "#F46800", "#FEEFE3", "#FFFFFF"),
 ("Grafana", "Explore / dashboards", "#EA4335", "#FCE8E6", "#FFFFFF"),
]
X = [130 + i * 205 for i in range(len(P))]
s = Scene(W, 1000, "Apigee X to Grafana - span export sequence")
s.text(40, 44, "Apigee X observability - root span export to the OpenTelemetry collector", 22, True, "#202124")
s.text(40, 68, "Sequence diagram - nominal flow. Numbers match the architecture document. Green / dark orange = new components, dashed arrows = responses.", 13, False, "#5F6368")
TOP, HDR_H = 92, 62
BOTTOM = 940
for i, (n, sub, c, f, t) in enumerate(P):
    s.line([(X[i], TOP + HDR_H), (X[i], BOTTOM)], "#BDC1C6", 1.2, dash=True, arrow=False)
for i, (n, sub, c, f, t) in enumerate(P):
    s.rect(X[i] - 88, TOP, 176, HDR_H, c, c, n + ("" if "\n" in n else "\n" + sub), 13, True, t, 12, shadow=True)
    if "\n" in n: s.text(X[i], TOP + HDR_H + 16, sub, 11, False, "#5F6368", "middle", True)

y = TOP + HDR_H + 34
def band(label, color):
    global y
    s.rect(24, y, W - 48, 24, color, color, "", rx=6, sw=0)
    s.text(36, y + 17, label, 13, True, "#202124")
    y += 24 + 22
def msg(a, b, label, dash=False, color="#3C4043", bold_n=None, lines=1, sw=1.9):
    global y
    xa, xb = X[a], X[b]; d = 1 if xb > xa else -1
    ya = y + (lines - 1) * 16 + 8
    s.line([(xa + d * 4, ya + 8), (xb - d * 4, ya + 8)], color, sw, dash)
    mid = (xa + xb) / 2
    s.text(mid, y + 2, label, 12, False, "#202124", "middle")
    y += 8 + 16 * lines + 22
def note(x0, x1, text, h, fill="#FFF8E1", stroke="#F9AB00"):
    global y
    s.rect(x0, y, x1 - x0, h, fill, stroke, text, 11.5, False, "#3C4043", 6, 1.2)
    y += h + 14

band("1  Request  -  TargetEndpoint PreFlow (request), tracing first, then span preparation", "#E8F0FE")
msg(0, 1, "1  HTTPS request  (traceparent optional)")
y += 0
msg(1, 2, "2  FlowCallout sf-W3C-TraceContext")
msg(2, 1, "3  request.header.traceparent / tracestate / baggage", True)
msg(1, 3, "4  FlowCallout sf-OTel-ExportSpan  (phase 1 : PREPARE)")
note(X[3] - 90, X[5] + 90, "JS-Prepare-OTel-Span : validate traceparent, choose spanId / parentSpanId, apply sampling + path exclusions,\npre-escape attributes into otel.* flow variables.  Never fails the proxy (try/catch, continueOnError).", 46)
msg(3, 1, "5  otel.* variables  (traceparent rewritten if client-propagated)", True)
band("2  Backend call", "#E4F7FB")
msg(1, 4, "6  Request + traceparent  00-{traceId}-{spanId}-{flags}", lines=1)
msg(4, 1, "7  Response", True)
band("3  Response to the client", "#E6F4EA")
msg(1, 0, "8  Response  -  nothing added to the consumer latency", True, "#188038")
band("4  PostClientFlow  -  export, executed AFTER the client received the response", "#FEF7E0")
msg(1, 3, "9  FlowCallout sf-OTel-ExportSpan  (phase 2 : EXPORT)  -  silent fail")
note(X[3] - 90, X[5] + 90, "ML-Export-OTel-Span-Ok (status < 500) or -Error (>= 500) : MessageLogging, one line of OTLP JSON built by message template,\nendTimeUnixNano = client.sent.end.timestamp. MessageLogging is allowed in a PostClientFlow; continueOnError=true.", 46)
y += 12
msg(3, 5, "10  syslog line over TCP + TLS  (one-line OTLP JSON span, ~1.6 KB, no reply awaited)", lines=1, color="#B06000")
msg(5, 6, "11  POST /v1/traces  (OTLP/HTTP JSON, batched)", color="#B06000")
msg(6, 5, "12  200  (relay side only: failures are counted, never reported to Apigee)", True, "#B06000")
msg(4, 6, "A  backend span(s), parent = {spanId}   (OTLP from backend instrumentation)", color="#0B8043")
band("5  Batch, store and visualise", "#FCE8E6")
msg(6, 7, "13  batch OTLP export  (8192 spans or 2 s)", color="#B06000")
msg(8, 7, "14  TraceQL / trace by ID", color="#C5221F")
msg(7, 8, "15  complete trace : Apigee root span + backend spans", True, "#C5221F")
y += 4
s.rect(24, y, W - 48, 62, "#F8F9FA", "#DADCE0",
       "Failure mode  -  relay or collector down or slow : the span is lost (syslog write fails or the relay drops the oldest spans when its queue is full), continueOnError=true skips the policy,\n"
       "the consumer is never impacted and the response was already sent.  Capacity levers : sampling ratio (property set), kill switch, relay / collector scaling, Tempo rate limits.", 12, False, "#3C4043", 8, 1.2)
s.h = int(y + 62 + 24)
# trim lifelines to final height
for k, (kind, a) in enumerate(s.items):
    if kind == "line" and a["dash"] and not a["arrow"] and len(a["pts"]) == 2 and a["pts"][1][1] == BOTTOM:
        a["pts"][1] = (a["pts"][1][0], s.h - 20)
s.w = W
open("../sequence-apigee-otel-span-export.svg", "w").write(s.svg())
open("../sequence-apigee-otel-span-export.drawio", "w").write(s.drawio())
print(s.w, s.h)
