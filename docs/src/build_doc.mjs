import fs from 'node:fs';
import * as docx from 'docx';
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, Header, Footer, AlignmentType,
  PageOrientation, LevelFormat, ExternalHyperlink, HeadingLevel, BorderStyle, WidthType, ShadingType, VerticalAlign, PageNumber } = docx;

const GREEN = '0D652D', MID = '34A853', LIGHT = 'E6F4EA', GREY = '5F6368', FONT = 'Calibri';
const IMG = '/tmp/docimg/';
const pngSize = (f) => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

// ---------- inline markup: **bold**, `code` ----------
function runs(text, base = {}) {
  const out = []; const re = /(\*\*[^*]+\*\*|`[^`]+`)/g; let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), ...base }));
    const t = m[0];
    if (t.startsWith('**')) out.push(new TextRun({ text: t.slice(2, -2), bold: true, ...base }));
    else out.push(new TextRun({ text: t.slice(1, -1), font: 'Courier New', size: (base.size || 21) - 1, color: '1E4620', shading: { type: ShadingType.CLEAR, fill: 'F1F8F2' }, ...base, bold: base.bold }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), ...base }));
  return out;
}
const P = (t, o = {}) => new Paragraph({ spacing: { after: 110, line: 276 }, ...o, children: runs(t, o.run || {}) });
const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)], pageBreakBefore: false });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const H3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(t)] });
const B = (t, lvl = 0) => new Paragraph({ numbering: { reference: 'bullets', level: lvl }, spacing: { after: 60, line: 264 }, children: runs(t) });
const N = (t) => new Paragraph({ numbering: { reference: 'steps', level: 0 }, spacing: { after: 60, line: 264 }, children: runs(t) });
const CAP = (t) => new Paragraph({ spacing: { before: 60, after: 160 }, alignment: AlignmentType.LEFT, children: [new TextRun({ text: t, italics: true, size: 18, color: GREY })] });
const bd = { style: BorderStyle.SINGLE, size: 4, color: 'BFD8C4' };
const borders = { top: bd, bottom: bd, left: bd, right: bd };
function table(head, rows, widths, opts = {}) {
  const total = widths.reduce((a, b) => a + b, 0);
  const cell = (t, w, hdr, i) => new TableCell({
    width: { size: w, type: WidthType.DXA }, borders, verticalAlign: VerticalAlign.TOP,
    shading: hdr ? { type: ShadingType.CLEAR, fill: GREEN } : (opts.zebra !== false && i % 2 === 1 ? { type: ShadingType.CLEAR, fill: 'F6FBF7' } : undefined),
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: String(t).split('\n').map(line => new Paragraph({ spacing: { after: 30, line: 250 }, children: runs(line, hdr ? { bold: true, color: 'FFFFFF', size: 19 } : { size: 19 }) })),
  });
  return new Table({
    width: { size: total, type: WidthType.DXA }, columnWidths: widths,
    rows: [new TableRow({ tableHeader: true, children: head.map((h, i) => cell(h, widths[i], true, 0)) }),
      ...rows.map((r, ri) => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, widths[i], false, ri)) }))],
  });
}
function code(txt) {
  return txt.replace(/\n$/, '').split('\n').map((l, i, a) => new Paragraph({
    spacing: { after: 0, line: 240 }, shading: { type: ShadingType.CLEAR, fill: 'F3F6F4' },
    border: { left: { style: BorderStyle.SINGLE, size: 18, color: MID, space: 6 } }, indent: { left: 120 },
    children: [new TextRun({ text: l === '' ? ' ' : l, font: 'Courier New', size: 17, color: '202124' })],
  })).concat([new Paragraph({ spacing: { after: 120 }, children: [] })]);
}
function img(file, widthIn) {
  const [w, h] = pngSize(file); const wpx = Math.round(widthIn * 96), hpx = Math.round(wpx * h / w);
  return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [new ImageRun({ type: 'png', data: fs.readFileSync(file), transformation: { width: wpx, height: hpx },
    altText: { title: 'diagram', description: 'diagram', name: 'diagram' } })] });
}
const link = (text, url) => new ExternalHyperlink({ link: url, children: [new TextRun({ text, style: 'Hyperlink', color: '1A73E8', underline: {} })] });

// ======================================================================= CONTENT
const portrait = [];
const add = (...x) => portrait.push(...x.flat());

add(
  new Paragraph({ spacing: { before: 600, after: 80 }, children: [new TextRun({ text: 'ARCHITECTURE DOCUMENT', bold: true, size: 22, color: MID })] }),
  new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: 'Apigee X observability: root span export to the OpenTelemetry collector (Grafana Tempo)', bold: true, size: 48, color: GREEN })] }),
  new Paragraph({ spacing: { after: 300 }, children: [new TextRun({ text: 'Need analysis, design and implementation of the shared flow sf-OTel-ExportSpan, latency and scalability evaluation', size: 24, color: GREY })] }),
  table(['Item', 'Value'], [
    ['Ticket', 'JIRA-1234  (Apigee must send the root span)'],
    ['Document version / date', '1.0  /  2026-12-14'],
    ['Scope', 'Pilot proxy first, then generalisation to the proxy templates if the pilot results are accepted'],
    ['Existing component', '`sf-W3C-TraceContext` (revision 5): `JS-Generate-TraceParent`, `AM-Forward-W3C-TraceContext`'],
    ['New component', '`sf-OTel-ExportSpan` 1.0.0'],
    ['Collector (DEV)', '`https://otel-collector.dev.example.internal:4318` (OpenTelemetry collector operated by the platform team)'],
    ['Syslog ingress (DEV, placeholder)', '`otel-syslog.dev.example.internal:6514` (TCP + TLS) served by the syslog-to-OTLP relay'],
    ['Status', 'Design and offline tests complete. Pilot deployment on Apigee X not yet executed (see section 9).'],
  ], [2600, 6426], { zebra: false }),
  new Paragraph({ spacing: { after: 200 }, children: [] }),
);

// ---- 1
add(H1('1. Executive summary'),
  P('The existing shared flow `sf-W3C-TraceContext` already guarantees that every request leaves Apigee with a W3C `traceparent`. The Jira ticket asks for the missing half: Apigee must also **send its own span to the OpenTelemetry collector**, so that the backend spans, whose parent is the `parent-id` of that header, have a visible root in Grafana.'),
  P('The proposed solution is one new shared flow, `sf-OTel-ExportSpan`, called twice from the proxy: in the TargetEndpoint request flow right after `FC-W3C-TraceContext` (phase 1, prepare) and in the proxy `PostClientFlow` (phase 2, export). The export is a **MessageLogging** policy that writes the span as one line on a syslog TCP + TLS connection, after the response has been sent to the client. It adds no latency to the consumer and **fails silently**: no error of the export path can reach the consumer. A small syslog-to-OTLP relay turns the line into an OTLP/HTTP request for the collector.'),
  H3('Key decisions'),
  table(['#', 'Decision', 'Why'], [
    ['D1', 'Export from the **PostClientFlow** with a **MessageLogging** policy (syslog, TCP + TLS), not with JavaScript `httpClient` in the request or response flow as sketched in the ticket', 'JavaScript is not allowed in a PostClientFlow, which accepts only FlowCallout, MessageLogging and ServiceCallout [1]. It is the only place where the real end time `client.sent.end.timestamp` exists [2]. A MessageLogging write needs no HTTP exchange and no reply, so a slow collector cannot hold the request thread.'],
    ['D2', 'Two phases in one shared flow, selected by `current.flow.name`', 'JavaScript prepares and escapes all values in the request flow; the PostClientFlow only fills a message template.'],
    ['D3', 'Span id: Apigee-generated trace uses the forwarded `parent-id` as spanId (root span); client-propagated trace creates a **new child span** and rewrites the outbound `traceparent`', 'Matches the ticket for the root case and avoids two spans with the same id when the client already owns the `parent-id`.'],
    ['D4', 'Head sampling in Apigee (property set `sample.ratio`), flag `00`/`01` propagated downstream', 'The existing JS always sends flag `01`. Sampling is the main lever for collector and Tempo load.'],
    ['D5', 'Syslog target (`Host`, `Port`) in the two `ML-` policies, substituted per environment at deployment; behaviour in the environment **PropertySet** `otel-config`', 'The MessageLogging policy does not accept variables for `Host` and `Port` [7]. The PropertySet keeps the kill switch, sampling and attributes changeable without redeploying the bundle.'],
    ['D6', 'Silent fail by construction: `continueOnError=true` on every policy and on the FlowCallout, try/catch in JavaScript, relay that never answers Apigee and drops the oldest spans when its queue is full', 'Observability must never break or slow the API traffic.'],
    ['D7', 'A **syslog-to-OTLP relay** (stateless, reference code delivered) between Apigee and the collector', 'MessageLogging can write only to syslog or Cloud Logging [7]; the collector cannot turn log lines into traces. The relay extracts the OTLP JSON line, batches up to 200 spans per request and posts to `/v1/traces`.'],
    ['D8', 'Collector tier: stateless gateway replicas behind an L7 load balancer, `memory_limiter` first and `batch` last', 'Standard scaling pattern [5]; Tempo then receives few large pushes instead of one request per span.'],
  ], [600, 4300, 4126]),
  H3('Results available today'),
  B('**36 of 36 offline checks pass**: span id rules, sampling, exclusions, JSON escaping against hostile input, status variants, idempotence, silent-fail properties of every policy, single-line message template, and end-to-end acceptance (syslog line, relay, real OpenTelemetry Collector 0.120.1) including a collector outage.'),
  B('**Benchmarks** (loopback sandbox, 2 vCPU shared with the load generator): the collector ingests about 24,000 to 27,000 one-span requests per second with a p99 of 12 ms at 50 connections; the relay accepts about 90,000 to 100,000 syslog lines per second and forwards about 48,000 to 53,000 spans per second end to end.'),
  B('**Not yet measured**: behaviour inside a real Apigee X runtime (Rhino JavaScript cost, mixed shared flow in the PostClientFlow, resolution of the message template in a one-line MessageLogging message, exact syslog framing, private DNS and TLS to the syslog endpoint). Section 9 lists the pilot tests that close these points.'),
  H3('Points to confirm with the platform team'),
  B('Who operates the relay: the collector cannot ingest traces from syslog, so the platform team either runs the delivered reference relay or provides an equivalent syslog-to-OTLP bridge. Collector access model: client authentication (none, bearer token or mTLS) and rate limits per sender.'),
  B('Network path and DNS: how Apigee X resolves the syslog host (`otel-syslog.dev.example.internal` is a placeholder), whether a private connection is available, and which CA signs the relay certificate (the policy only offers `SSLInfo/Enabled`, so the CA must be trusted by the Apigee default truststore).'),
  B('Back end of the collector pipeline: this document assumes Grafana Tempo behind the collector.'),
);

// ---- 2
add(H1('2. Need analysis'),
  H2('2.1 Context and scope'),
  P('The Jira ticket describes the requirement as follows: Apigee must send the root span; the tracing layer must be completed after the policy `FC-W3C-TraceContext` with a new shared policy "Span" that sends to the OpenTelemetry collector a `spanId`; the `parent-id` (16 hexadecimal characters) of `traceparent` `00-<trace-id>-<parent-id>-01` must be the value sent to the collector. The DEV collector is `https://otel-collector.dev.example.internal:4318`. The ticket gives a JavaScript sketch posting an OTLP/HTTP JSON body to `/v1/traces` with the resource attributes `service.name=apigee`, `service.namespace=example`, `deployment.environment=dev`, and leaves the span attribute list open (`???`).'),
  H2('2.2 Requirements'),
  table(['ID', 'Requirement', 'Origin', 'Addressed by'], [
    ['R1', 'The span sent by Apigee has spanId equal to the `parent-id` of the traceparent forwarded to the backend', 'Ticket', 'Phase 1, apigee-generated case (section 5.3)'],
    ['R2', 'Send the span to the OTel collector with OTLP/HTTP JSON, `POST /v1/traces`', 'Ticket', '`ML-Export-OTel-Span-Ok` / `-Error`, then the relay (D7)'],
    ['R3', 'New step placed after `FC-W3C-TraceContext`, called from the TargetEndpoint request flow', 'Ticket, request', 'Pilot proxy TargetEndpoint PreFlow (section 5.8)'],
    ['R4', 'Resource attributes `service.name`, `service.namespace`, `deployment.environment`', 'Ticket', 'PropertySet `otel-config`, defaults `apigee`, `example`, `environment.name`'],
    ['R5', 'Span attributes to be defined (`???` in the ticket)', 'Ticket (open)', 'Section 5.4'],
    ['R6', 'Called from the pilot proxy, generalised to the templates if results are good', 'Request', 'Sections 5.8 and 10'],
    ['R7', 'Evaluate latency and scalability of the Grafana collector chain', 'Request', 'Sections 7 and 8'],
    ['R8', 'Respect best practices and guidelines', 'Request', 'Section 6'],
    ['R9', 'No impact on API consumers and no error returned to them, even if the relay or the collector is down or slow (silent fail)', 'Request', 'D1, D6'],
    ['R10', 'One bundle for all environments; environment-specific values outside the logic', 'Derived', 'D5'],
    ['R11', 'Export with a MessageLogging policy in the PostClientFlow', 'Request', 'D1, D7'],
  ], [600, 4000, 1300, 3126]),
  H2('2.3 As-is analysis of sf-W3C-TraceContext'),
  P('The analysis is based on the captures of the Apigee console (revision 5, two policies and one resource) and of the source of `JS-Generate-TraceParent.js`.'),
  table(['#', 'Observation', 'Consequence for the new shared flow'], [
    ['O1', 'A client-supplied `traceparent` is kept as is and `flow.traceparent.source` is set to `client-propagated`.', 'The `parent-id` belongs to the caller. Exporting an Apigee span with that id would create two spans with the same id, so a new child span is created.'],
    ['O2', 'Without `traceparent`, the trace id comes from `x-b3-traceid`, then `x-cloud-trace-context`, then `system.uuid`. The parent id comes from `x-b3-spanid`, then the decimal span of `x-cloud-trace-context` converted to hex, then `messageid`. Source is `apigee-generated`.', 'Follows the ticket: this `parent-id` becomes the Apigee span id (root). When it comes from `x-cloud-trace-context` it equals the load balancer span id, which is not exported to Tempo, so there is no collision in Grafana.'],
    ['O3', 'The flags are always `01`.', 'No sampling signal exists today. Phase 1 adds head sampling and writes `00` when a trace is not sampled.'],
    ['O4', '`request.header.traceparent`, `tracestate` and `baggage` are written by JavaScript and read by `AM-Forward-W3C-TraceContext`.', 'Phase 1 runs right after the existing shared flow in the same TargetEndpoint request flow, so its rewrite of `request.header.traceparent` is the last write before the request leaves. Test T3 verifies that the backend receives it.'],
    ['O5', '`flow.traceparent.source` is the only integration variable.', 'It is the contract used by phase 1; no change to the existing shared flow is required.'],
  ], [600, 4600, 3826]),
  H2('2.4 Verified technical constraints'),
  B('A PostClientFlow accepts only FlowCallout, MessageLogging and ServiceCallout; a FlowCallout there may only call shared flows that contain compatible policies [1]. Traceable ships a shared flow that mixes a JavaScript policy and ServiceCallout policies, with conditions on `current.flow.name`, and attaches it to the PostClientFlow [6]; the same pattern is used here with MessageLogging, and test T1 confirms it on the target organisation.'),
  B('`client.sent.end.timestamp` and `client.sent.start.timestamp` are available only in the PostClientFlow; elsewhere they are -1 [2].'),
  B('MessageLogging writes to Cloud Logging or to syslog only. `Host` and `Port` of the syslog element cannot refer to variables; `PayloadOnly` sends the message without the Apigee prefix; TLS is enabled with `SSLInfo/Enabled` and requires TCP [7]. A syslog message is a line, so the JSON must contain no newline (all dynamic values are escaped in phase 1).'),
  B('OTLP/HTTP JSON: `traceId` and `spanId` are hex strings, enums are integers, 64-bit integers are decimal strings (numbers are also accepted when decoding) [3].'),
  B('The Apigee flow hooks cover PreProxy, PreTarget, PostTarget and PostProxy only, so the PostClientFlow step must be carried by the proxy or by the proxy template.'),
  B('Tempo enforces `rate_limit_bytes`, `burst_size_bytes` and `max_bytes_per_trace` per tenant [4]; collectors are mostly stateless and scale by adding replicas behind a load balancer, with `memory_limiter` as the first processor [5].'),
);

// ---- 3
add(H1('3. Options and decision'),
  table(['Option', 'Description', 'Assessment'], [
    ['A. JavaScript `httpClient` in the response flow (ticket sketch)', 'Build the payload in JavaScript and call `httpClient.send` without waiting.', 'End time is the time of the policy, before the response is written. Hard-coded URL, no truststore control, the call runs on the consumer path. Not retained.'],
    ['B. ServiceCallout in PostClientFlow', 'JavaScript prepares variables in the request flow; a ServiceCallout with a message template sends OTLP/HTTP JSON in the PostClientFlow.', 'Direct OTLP/HTTP and TargetServer TLS, no relay. But each span is a full HTTP exchange that keeps a message processor thread up to the timeout when the collector is slow. Not retained; fallback if the relay cannot be operated.'],
    ['**C. MessageLogging to a syslog endpoint + relay (selected)**', 'JavaScript prepares variables in the request flow; a MessageLogging policy writes one line of OTLP JSON on a syslog TCP + TLS connection in the PostClientFlow; a relay forwards it as OTLP/HTTP.', 'Zero consumer latency, real end time, no HTTP exchange on the gateway, silent fail with `continueOnError`. Cost: one more component (relay), static `Host`/`Port`, no authentication header on syslog.'],
    ['D. Platform-native tracing only', 'Rely on the load balancer / cloud tracing.', 'The span would not reach the platform collector and Grafana, which is the goal of the ticket. Not retained.'],
  ], [2300, 3000, 3726]),
);

const portrait2 = [];
const add2 = (...x) => portrait2.push(...x.flat());
add2(H1('5. Design of the shared flow'),
  H2('5.1 Bundle content'),
  ...code(`sf-OTel-ExportSpan/sharedflowbundle/
  sf-OTel-ExportSpan.xml              bundle manifest
  sharedflows/default.xml             3 conditional steps
  policies/JS-Prepare-OTel-Span.xml   Javascript, timeLimit 200 ms
  policies/ML-Export-OTel-Span-Ok.xml     MessageLogging, status < 500
  policies/ML-Export-OTel-Span-Error.xml  MessageLogging, status >= 500
  resources/jsc/JS-Prepare-OTel-Span.js   phase 1 logic (ES5, Rhino)
config/otel-config.properties         PropertySet otel-config
config/otel-collector-gateway.reference.yaml  collector reference
relay/syslog-otlp-relay.js            syslog-to-OTLP relay (Node.js)`),
  H2('5.2 Execution contract'),
  table(['Step', 'Condition (equalities only, no regular expression)', 'Role'], [
    ['`JS-Prepare-OTel-Span`', '`(current.flow.name != "PostClientFlow") and (otel.span.prepared != "true")`', 'Phase 1. Idempotent: a second call (flow hook plus proxy) does nothing.'],
    ['`ML-Export-OTel-Span-Ok`', '`(current.flow.name = "PostClientFlow") and (otel.span.sampled = "true") and (response.status.code LesserThan 500)`', 'Phase 2 for 1xx to 4xx. A 4xx is not an error for a server span.'],
    ['`ML-Export-OTel-Span-Error`', '`(current.flow.name = "PostClientFlow") and (otel.span.sampled = "true") and (response.status.code GreaterThanOrEquals 500)`', 'Phase 2 for 5xx: span status code 2 and attribute `error.type`.'],
  ], [2200, 4400, 2426]),
  P('If `response.status.code` is absent, neither MessageLogging policy runs: no invalid 64-bit integer is ever sent. If a request is rejected before the TargetEndpoint flow (authentication, quota), phase 1 never ran, `otel.span.sampled` is not `true` and nothing is exported (see section 10).'),
  H2('5.3 Span identity and sampling rules (phase 1)'),
  table(['Case', 'spanId', 'parentSpanId', 'Sampled', 'Outbound traceparent'], [
    ['`flow.traceparent.source = apigee-generated`', '`parent-id` of the forwarded traceparent (R1)', 'empty (root span)', 'ratio decision from the trace id (deterministic)', 'unchanged, flags rewritten to `00` if not sampled'],
    ['`client-propagated` (or unknown)', 'new random 64-bit id', '`parent-id` received from the client', 'the caller flag decides (parent-based)', 'rewritten with the new span id'],
    ['Disabled, excluded path, invalid traceparent, all-zero ids', 'none', 'none', 'false', 'unchanged; reason in `otel.span.skip.reason`'],
  ], [2200, 1900, 1500, 1700, 1726]),
  H2('5.4 Span data model'),
  table(['OTLP field', 'Value', 'Source'], [
    ['resource `service.name`', '`apigee`', 'PropertySet `service.name` (ticket value)'],
    ['resource `service.namespace`', '`example`', 'PropertySet `service.namespace` (ticket value)'],
    ['resource `deployment.environment`', '`dev` / ...', 'PropertySet, default `environment.name` (ticket key kept for dashboard compatibility)'],
    ['resource `apigee.organization`', 'org name', '`organization.name`'],
    ['scope', '`sf-OTel-ExportSpan` 1.0.0', 'constant'],
    ['`traceId`, `spanId`, `parentSpanId`', 'hex strings', 'phase 1'],
    ['`name`', '`<VERB> <proxy.basepath>` (low cardinality)', '`request.verb`, `proxy.basepath`'],
    ['`kind`', '2 (SERVER)', 'constant'],
    ['`startTimeUnixNano`', 'ms + `000000`', '`client.received.start.timestamp`'],
    ['`endTimeUnixNano`', 'ms + `000000`', '`client.sent.end.timestamp` (PostClientFlow)'],
    ['`http.request.method`, `http.route`, `url.path`', 'strings', '`request.verb`, `proxy.basepath`, `request.path` (no query string)'],
    ['`http.response.status_code`', 'int', '`response.status.code`'],
    ['`apigee.proxy.name`, `apigee.proxy.revision`, `apigee.messageid`, `apigee.traceparent.source`', 'strings', 'Apigee variables; `messageid` lets operators join a trace with the Apigee debug session'],
    ['status', 'code 2 for 5xx only, plus `error.type`', 'ERROR variant'],
    ['extra attributes', 'optional', 'PropertySet `extra.attributes` = `name|variable,...` (request-phase variables, for example `client.address|client.ip`)'],
  ], [3000, 2600, 3426]),
  P('Every dynamic string is JSON-escaped and truncated to 256 characters in phase 1, so a hostile path cannot break the payload (check S7).'),
  H2('5.5 Configuration'),
  table(['Object', 'Key / content', 'Notes'], [
    ['PropertySet `otel-config`', '`enabled` (kill switch), `sample.ratio` (0 to 1), `exclude.paths` (exact match on `proxy.pathsuffix`), `service.name`, `service.namespace`, `deployment.environment`, `extra.attributes`', 'One per environment. Defaults are coded in the JavaScript, so the shared flow also works without it.'],
    ['Syslog element of the two `ML-` policies', '`Host`, `Port` 6514, `Protocol` TCP, `SSLInfo/Enabled` true, `PayloadOnly` true, `FormatMessage` false. DEV placeholder: `otel-syslog.dev.example.internal`', '`Host` and `Port` are static [7]: the deployment script substitutes `SYSLOG_HOST` and `SYSLOG_PORT` per environment. **To be provided** for the other environments.'],
    ['Message template', 'One line of OTLP JSON, `{variable}` placeholders, `continueOnError=true`', 'No newline allowed in a syslog message. Unresolved variables become empty strings.'],
    ['Relay `relay/syslog-otlp-relay.js`', '`LISTEN_PORT`, `TLS_CERT` / `TLS_KEY`, `OTLP_URL`, `BATCH_SIZE` 200, `FLUSH_MS` 200, `MAX_QUEUE` 50000, `MAX_INFLIGHT` 4, `POST_TIMEOUT_MS` 2000', 'Bounded queue: the oldest spans are dropped when the collector is unavailable; counters are logged every 10 s.'],
  ], [2300, 4200, 2526]),
  H2('5.6 Error handling and isolation'),
  B('Phase 1 never raises: the whole script is in a try/catch and the default state is `otel.span.sampled=false`.'),
  B('Phase 2 runs after the response was sent and is **silent by construction**: both `ML-` policies and the FlowCallout have `continueOnError=true`, and nothing in the PostClientFlow can change a response that the client already has. A failed syslog write, an unreachable host or a TLS error skips the policy; one span is lost, the consumer is unaffected.'),
  B('The relay never answers Apigee. It validates each line (anything that is not an OTLP JSON span is ignored), keeps a bounded queue and drops the oldest spans when the collector is down; collector errors only increment counters.'),
  B('Phase 1 is called in the TargetEndpoint request flow, so a request rejected earlier (authentication, quota, policy fault in the ProxyEndpoint) is not traced: `otel.span.sampled` is not set and phase 2 exports nothing. Place the phase 1 call first in the TargetEndpoint PreFlow, right after `FC-W3C-TraceContext`.'),
  H2('5.7 Security and privacy'),
  B('TLS from Apigee to the relay (`SSLInfo/Enabled`); the policy exposes no truststore setting, so the relay certificate must chain to a CA trusted by the Apigee runtime. Hostname and certificate expiry are checked in T10.'),
  B('No client IP, user, token or query string is exported by default. Adding `client.address` is an explicit opt-in through `extra.attributes` because an IP address is personal data.'),
  B('Authentication is **not defined in the ticket** and a syslog message has no header: protect the relay with a private path (PSC or peering) and a network allowlist, and apply any collector token on the relay to collector hop (`OTLP_URL`). To be decided with the platform team.'),
  H2('5.8 Integration in the pilot proxy and in the templates'),
  ...code(`<!-- policies/FC-OTel-ExportSpan.xml -->
<FlowCallout continueOnError="true" enabled="true" name="FC-OTel-ExportSpan">
  <SharedFlowBundle>sf-OTel-ExportSpan</SharedFlowBundle>
</FlowCallout>

<!-- TargetEndpoint: tracing first, then the span preparation -->
<PreFlow name="PreFlow">
  <Request>
    <Step><Name>FC-W3C-TraceContext</Name></Step>
    <Step><Name>FC-OTel-ExportSpan</Name></Step>     <!-- phase 1 : PREPARE -->
  </Request>
</PreFlow>

<!-- ProxyEndpoint -->
<PostClientFlow>
  <Response>
    <Step><Name>FC-OTel-ExportSpan</Name></Step>     <!-- phase 2 : EXPORT -->
  </Response>
</PostClientFlow>`),
  P('The same files are in `pilot-proxy-integration/`. Generalisation: the `FC-OTel-ExportSpan` policy and the two `Step` elements are added to the proxy template; the shared flow and the PropertySet are deployed once per environment and the relay once per platform region. A PreTarget flow hook could carry phase 1, but no flow hook reaches the PostClientFlow, so phase 2 stays in the template.'),
);

// ---- 6 .. 12
const tail = [];
const addT = (...x) => tail.push(...x.flat());
addT(H1('6. Guidelines and best practices'),
  table(['Guideline', 'Status', 'How'], [
    ['Flow conditions use simple equalities joined by `and` / `or`; no regular expression or `not (...)`', 'Met', 'Section 5.2; the JavaScript is the only place with a regular expression (traceparent validation).'],
    ['Environment-specific endpoints kept out of the logic', 'Met with a constraint', 'The syslog `Host` and `Port` cannot be variables [7]; they are substituted per environment at deployment. Behaviour is in the PropertySet `otel-config`.'],
    ['Per-environment configuration outside the bundle', 'Met', 'PropertySet `otel-config`, kill switch and sampling without a redeploy of the bundle.'],
    ['Silent fail: `continueOnError` on every non-critical policy, bounded work', 'Met', '`continueOnError=true` on all policies and the FlowCallout, JavaScript `timeLimit` 200 ms and try/catch, no HTTP exchange on the gateway, bounded relay queue (checks S14, S15).'],
    ['Keep heavy or slow work off the consumer path', 'Met', 'Export in PostClientFlow.'],
    ['Only policies allowed in PostClientFlow there', 'Met, to confirm in T1', 'FlowCallout and MessageLogging only; the JavaScript step is conditioned out of that flow.'],
    ['Policy and resource naming consistent with the existing shared flow', 'Met', '`JS-`, `ML-`, `FC-` prefixes, `sf-` prefix.'],
    ['Idempotent shared flow', 'Met', '`otel.span.prepared`.'],
    ['Low-cardinality span names, W3C and OTLP formats respected', 'Met', 'Verified with a real collector.'],
    ['No personal data by default; bounded payload size', 'Met', 'Section 5.7, 256 character cap.'],
    ['Observability of the observability', 'Partly', 'Reason in `otel.span.skip.reason`; add a MessageLogging counter or Apigee analytics custom dimension in the pilot if needed.'],
  ], [3800, 1300, 3926]),

  H1('7. Latency evaluation'),
  H2('7.1 Where latency can appear'),
  table(['Segment', 'Impact on the consumer', 'Estimate / measurement'], [
    ['Phase 1, JavaScript in the request flow', 'Yes, small and constant', 'V8 micro-benchmark: 0.40 ms per call including the creation of a fresh JavaScript context for each call, so an upper bound for the logic itself. The Apigee Rhino cost must be measured in the pilot (T11).'],
    ['Header rewrite, variable assignments', 'Negligible', 'In-memory.'],
    ['Phase 2, MessageLogging write to the relay', '**None**: the response is already sent to the client', 'A TLS write of one line on a message processor; no HTTP exchange and no reply. Behaviour when the relay is unreachable or drops packets is measured in T6 and T7.'],
    ['Relay to collector', 'None', 'Batching: at most 200 ms of buffering in the relay, then the collector batch processor (2 s).'],
    ['Collector receive', 'None', 'Local benchmark: mean 0.07 ms at one connection, p99 12 ms at 50 concurrent connections (section 7.2).'],
    ['Collector to Tempo, Tempo to Grafana', 'None', 'Asynchronous batch export every 2 s or 8192 spans; a trace is searchable after the batch and ingestion delay (seconds).'],
  ], [2600, 2200, 4226]),
  H2('7.2 Measured collector ingest performance'),
  P('Setup: OpenTelemetry Collector 0.120.1 (core), receiver OTLP/HTTP, processors `memory_limiter` then `batch` (8192 spans, 2 s), `nop` exporter to isolate ingest cost, payload of the shared flow (1,635 bytes JSON, one span per request, the worst case: the relay sends up to 200 spans per request), Apache Bench on loopback without TLS on a 2 vCPU sandbox that also runs the load generator. Results are an order of magnitude, not a sizing for the platform team.'),
  table(['Test', 'Throughput (spans/s)', 'Latency', 'Failures'], [
    ['1 connection, keep-alive', '14,567', 'mean 0.07 ms', '0'],
    ['10 connections, keep-alive', '27,189', 'p95 1 ms, p99 2 ms', '0'],
    ['50 connections, keep-alive', '25,588', 'p50 1 ms, p95 7 ms, p99 12 ms', '0'],
    ['200 connections, keep-alive', '24,415', 'p50 2 ms, p95 32 ms, p99 51 ms', '0'],
    ['50 connections, new TCP connection per span', '12,598', 'p50 4 ms, p95 8 ms, p99 10 ms', '0'],
  ], [3300, 1900, 2800, 1026]),
  P('Collector resident memory after the run: 117 MiB. Keep-alive roughly doubles throughput, so the relay keeps its HTTP connections to the collector open (keep-alive agent, at most 4 in flight). TLS and the real network add handshake cost on new connections and one round trip per request; the pilot measures them.'),
  H2('7.3 Relay benchmark'),
  P('The relay (Node.js 20) was run in front of the same collector: syslog lines of 1,635 bytes over TCP without TLS, whole burst queued in memory (`MAX_QUEUE` raised so that nothing is dropped), all spans forwarded as 200-span OTLP requests.'),
  table(['Test', 'Accepted by the relay', 'Forwarded end to end', 'Relay memory', 'Failures'], [
    ['200,000 lines, 8 connections', '103,359 lines/s', '48,309 spans/s', '339 MiB (burst queued)', '0 dropped, 0 failed posts'],
    ['100,000 lines, 1 connection', '91,912 lines/s', '52,910 spans/s', '215 MiB (burst queued)', '0 dropped, 0 failed posts'],
  ], [2600, 1800, 1800, 1700, 1126]),
  P('One relay instance therefore has a large margin over the 5,000 spans/s per instance used for sizing in section 8. The test is a burst on a shared 2 vCPU sandbox without TLS: it shows the relay is not the bottleneck, not its production capacity.'),
  H2('7.4 Slow or unavailable relay and collector'),
  P('Apigee does not wait for a reply, so there is no in-flight HTTP concurrency to size on the gateway. Two limits apply instead. On the relay, the bounded queue (`MAX_QUEUE`, 50,000 spans, about 80 MB at 1.6 KB per span) absorbs a collector outage for `MAX_QUEUE / spans per second` seconds, after which the oldest spans are dropped and counted.'),
  table(['Sampled spans/s', 'Collector outage absorbed by the relay queue', 'Queue memory when full'], [
    ['100', '500 s', 'about 80 MB'],
    ['1,000', '50 s', 'about 80 MB'],
    ['5,000', '10 s', 'about 80 MB'],
  ], [2200, 4200, 2626]),
  P('The remaining risk is on the Apigee side: when the syslog host is black-holed (packets dropped, no refusal), the behaviour of the message processor during the TCP connect is not documented. It cannot reach the consumer because the response is already sent, but it may hold a processing thread. Mitigations, in order: head sampling, the kill switch `enabled=false`, a TCP load balancer in front of the relay that refuses fast instead of dropping packets, and alerting on the relay counters. Test T7 reproduces this case on the pilot; UDP (no connection, no TLS, no delivery guarantee) is the fallback if T7 shows thread pressure.'),
  H2('7.5 Acceptance thresholds for the pilot (proposed)'),
  table(['Indicator', 'Threshold', 'Method'], [
    ['Consumer latency delta, p50 / p95 / p99', 'less than or equal to 1 ms at p99', 'A/B load test on the pilot proxy with and without the two FlowCallouts, same TPS, at least 3 runs of 15 minutes'],
    ['Export success rate at nominal TPS', 'at least 99.5 percent', 'Count of spans in Tempo versus requests counted by Apigee analytics, sampling 100 percent; relay counter `dropped_queue` stays 0'],
    ['Consumer errors caused by the shared flow', '0', 'Apigee analytics and test T6, T7'],
    ['Collector p99 receive latency at twice the peak', 'at most 50 ms, no `otelcol_processor_refused_spans`', 'Collector metrics during the load test'],
    ['Silent fail', 'no 5xx and no latency change on the consumer side while the relay is stopped, refusing, then black-holed', 'Tests T6 and T7'],
    ['Message processor CPU and thread usage delta', 'no significant increase', 'Apigee monitoring during the A/B test'],
  ], [3000, 2600, 3426]),

  H1('8. Scalability evaluation'),
  H2('8.1 Load model'),
  P('One request produces one span and one syslog line (Apigee cannot batch across requests because shared flows are stateless). The relay merges up to 200 spans per OTLP request and the collector `batch` processor merges them further into large pushes to Tempo. The size measured with the collector OTLP/HTTP protobuf exporter is **571 bytes per span** on average (2,000 spans, 1,142,000 bytes); the JSON line sent by Apigee is 1,635 bytes per span, which matters for the Apigee-to-relay bandwidth only.'),
  table(['Requests/s', 'Sampling', 'Sampled spans/s', 'Tempo ingest', 'Raw volume per day', 'Collector and relay replicas (N+1, 5,000 spans/s each)'], [
    ['100', '100%', '100', '0.06 MB/s', '4.9 GB', '2'],
    ['1,000', '100%', '1,000', '0.57 MB/s', '49 GB', '2'],
    ['1,000', '10%', '100', '0.06 MB/s', '4.9 GB', '2'],
    ['5,000', '100%', '5,000', '2.85 MB/s', '247 GB', '2'],
    ['5,000', '10%', '500', '0.29 MB/s', '25 GB', '2'],
    ['10,000', '100%', '10,000', '5.71 MB/s', '493 GB', '3'],
    ['10,000', '10%', '1,000', '0.57 MB/s', '49 GB', '2'],
  ], [1100, 1000, 1300, 1400, 1700, 2526]),
  P('The replica count uses a prudent 5,000 spans/s per replica, a fifth of the collector loopback measurement and a tenth of the relay measurement, to account for TLS, real network, pod limits and burst headroom; the minimum of 2 gives availability. These figures are a model: the real TPS of the pilot and of the production proxies are not known and must replace the table rows.'),
  H2('8.2 Tiers'),
  B('**Apigee**: stateless, scales with the runtime. The scarce resource is the number of TLS syslog connections from the message processors to the relay and the thread behaviour during a relay incident (section 7.4). Sampling and the kill switch are the controls.'),
  B('**Relay**: stateless, scale horizontally behind a TCP load balancer; each instance keeps its own bounded queue. It is the only new component to operate: monitor the counters `dropped_queue`, `post_failed`, `invalid` and `queue`.'),
  B('**Collector gateway**: scale horizontally behind an L7 load balancer; any balancer works for OTLP/HTTP without tail sampling [5]. Put `memory_limiter` first and `batch` last; watch `otelcol_processor_refused_spans` to decide when to add replicas [5]. Health endpoint on the `health_check` extension for the balancer.'),
  B('**Tempo**: the distributor enforces per-tenant `rate_limit_bytes` (15 MB/s in the 2.x documentation, 30 MB/s in the latest documentation) and `burst_size_bytes`; at 571 bytes per span, 15 MB/s is about 26,000 spans/s per distributor [4]. A trace larger than `max_bytes_per_trace` (5 MB by default) is refused [4], which is irrelevant for one Apigee span per request.'),
  B('**Tail sampling** (keep all errors and slow traces, sample the rest) needs all spans of a trace on one collector; it requires a first tier with the load-balancing exporter keyed on trace id in front of the sampling tier [5]. It is a later optimisation: start with head sampling in Apigee.'),
  H2('8.3 Recommended starting configuration'),
  B('DEV and pilot: `sample.ratio=1.0` to validate completeness; exclude health check paths.'),
  B('Production: start at 0.1 and raise only after observing collector and Tempo headroom; always keep the kill switch documented in the runbook.'),
  B('Reference collector configuration: `config/otel-collector-gateway.reference.yaml` (memory limiter, batch, retry and sending queue to Tempo, health check). It is a reference to adapt, not the platform configuration.'),

  H1('9. Test strategy and results'),
  H2('9.1 Offline tests (executed)'),
  P('`tests/run-sharedflow-tests.js` executes the JavaScript with a mocked Apigee context, evaluates the real step conditions of `default.xml`, expands the real MessageLogging message templates, checks the silent-fail properties of the bundle, sends the lines over TCP to the relay and lets the relay post them to a real collector. **36 of 36 checks passed**.'),
  table(['Area', 'Checks'], [
    ['Identity', 'Root span id equals the forwarded parent-id; child span for client-propagated; traceparent rewrite; flags `00` when not sampled'],
    ['Selection', 'Kill switch, excluded path, invalid traceparent, all-zero ids, idempotence, caller flag `00` honoured'],
    ['Sampling', 'Ratio 0.1 over 20,000 random trace ids gave about 10 percent (10.1 percent in the last run)'],
    ['Payload', 'Nanosecond timestamps, span name, kind, status 2 for 503 only, 404 stays OK, no export without status code, hostile input stays valid JSON and is capped at 256 characters, optional attributes, every expanded message is one line below 8 KB'],
    ['Silent fail', '`continueOnError=true` on all policies and on the FlowCallout, JavaScript in try/catch, MessageLogging syslog TCP + TLS with payload only'],
    ['Relay and collector', 'Relay ignores a non-JSON line, accepts raw and RFC 5424 prefixed lines, forwards every span; collector returns 2xx, decodes root span (empty parent), error status, int attribute and resource attributes; relay stays up and only counts failures when the collector is stopped'],
  ], [1800, 7226]),
  H2('9.2 Pilot tests on Apigee X (to execute)'),
  table(['ID', 'Test', 'Expected'], [
    ['T1', 'Import and deploy the shared flow; call it from the TargetEndpoint PreFlow and from the PostClientFlow', 'Accepted although the bundle contains a JavaScript policy; `current.flow.name` is `PostClientFlow` in phase 2; the `{variable}` placeholders resolve inside the one-line JSON message; the relay receives a well-formed line. If refused, split into two shared flows (prepare / export)'],
    ['T2', 'Request without traceparent', 'One root span in Tempo; backend spans are its children'],
    ['T3', 'Request with a client traceparent', 'Child span; the backend receives the new span id (confirms the order with `AM-Forward-W3C-TraceContext`)'],
    ['T4', 'Backend returns 503 / 404', 'Span status ERROR for 503; no error for 404'],
    ['T5', 'Health check path', 'No span'],
    ['T6', 'Relay unreachable (connection refused) and collector stopped', 'Consumer unaffected, export skipped; relay keeps running and counts failures'],
    ['T7', 'Relay black-holed (packets dropped)', 'Consumer unaffected; measure message processor threads and CPU; decide TCP versus UDP'],
    ['T8', '`sample.ratio=0.1`', 'About 10 percent of traces; downstream flags `00` otherwise'],
    ['T9', '`enabled=false`', 'No span after property set propagation; measure the propagation delay'],
    ['T10', 'TLS to the relay: CA chain, hostname, certificate expiry', 'Handshake succeeds from the Apigee runtime; failure mode understood'],
    ['T11', 'A/B load test with and without the shared flow', 'Thresholds of section 7.5'],
    ['T12', 'Path with quotes, accents, 400 characters', 'Span accepted by the collector'],
    ['T13', 'Request rejected before the target flow (401, 429)', 'No span, no error, no latency change'],
  ], [700, 3900, 4426]),

  H1('10. Risks and open points'),
  table(['#', 'Risk / open point', 'Mitigation or owner'], [
    ['1', '`current.flow.name`, the mixed JavaScript / MessageLogging shared flow in PostClientFlow, the `{variable}` templating in a one-line message and the exact syslog framing (terminator) behave as documented but are not yet tested on this organisation', 'T1 first. Fallbacks: two shared flows; the relay already accepts newline-delimited lines with or without an RFC 5424 prefix.'],
    ['2', 'The syslog host name must be resolvable and routable from Apigee X (private DNS zone or forwarding, PSC or peering); a `.local` name is also prone to resolver conflicts', 'Network team. Use an internal DNS name under a corporate domain.'],
    ['3', 'The relay is a new component to own and operate; collector authentication and per-sender rate limits unknown', 'Platform team decides: run the reference relay or provide an equivalent; section 5.7.'],
    ['4', 'Black-holed relay: message processor behaviour during TCP connect unknown (section 7.4)', 'Sampling, kill switch, fail-fast TCP load balancer, UDP fallback; T7.'],
    ['5', 'The relay certificate CA must be trusted by the Apigee runtime (no truststore setting in the policy), with expiry monitoring', 'Platform team; T10.'],
    ['6', 'Requests rejected before the TargetEndpoint flow (authentication, quota, ProxyEndpoint faults) produce no span', 'Accepted consequence of calling phase 1 in the target flow; T13. Alternative: also call phase 1 in the ProxyEndpoint PreFlow.'],
    ['7', 'Millisecond precision of Apigee timestamps (nanosecond fields end with `000000`)', 'Accepted; sub-millisecond ordering is not needed for an API gateway span.'],
    ['8', 'Syslog has no authentication header; any host that reaches the relay port can inject spans', 'Private connectivity and allowlist; the relay validates the JSON shape only.'],
    ['9', 'Backends that do not propagate or export spans produce a single-span trace', 'Expected; the Apigee span still gives latency and status per proxy.'],
    ['10', 'Target environment endpoints (test, pre-production, production) and Tempo tenant limits not provided', 'Platform team before the generalisation.'],
  ], [500, 5000, 3526]),

  H1('11. Generalisation to the templates'),
  N('Run the pilot tests T1 to T13 on the pilot proxy and record the results against section 7.5.'),
  N('Decide the open points of section 10 (authentication, DNS, production sampling ratio).'),
  N('Create the PropertySet in each environment with the same name, set `SYSLOG_HOST` and `SYSLOG_PORT` at deployment, and deploy the relay (or the platform equivalent) once per region.'),
  N('Add `FC-OTel-ExportSpan` and the two steps (TargetEndpoint PreFlow after `FC-W3C-TraceContext`, PostClientFlow) to the proxy template; version the shared flow (`sf-OTel-ExportSpan` 1.0.0).'),
  N('Roll out per proxy with sampling at 0.1 in production, then review collector and Tempo metrics before raising it.'),

  H1('12. Deliverables and deployment'),
  table(['Deliverable', 'Path'], [
    ['This document', '`docs/Apigee-X-OTel-Span-Export-Architecture.docx`'],
    ['Sequence diagram (SVG, draw.io source, Mermaid)', '`diagrams/sequence-apigee-otel-span-export.svg / .drawio / .mmd`'],
    ['Architecture diagram (SVG, draw.io source)', '`diagrams/architecture-apigee-otel-collector-tempo-grafana.svg / .drawio`'],
    ['Shared flow source and importable bundle', '`sharedflow/sf-OTel-ExportSpan/` and `sharedflow/sf-OTel-ExportSpan.zip`'],
    ['Pilot proxy integration snippets', '`pilot-proxy-integration/`'],
    ['Configuration (PropertySet, collector reference)', '`config/`'],
    ['Syslog-to-OTLP relay (reference implementation)', '`relay/syslog-otlp-relay.js`'],
    ['Tests and benchmark', '`tests/`, `loadtest/`'],
    ['Deployment script (not executed)', '`deploy/deploy-otel-sharedflow.sh`'],
  ], [4000, 5026]),
  P('The deployment script calls the Apigee API (bundle build with the syslog host and port of the environment, import, creation of the PropertySet, deployment) with `gcloud auth print-access-token`. It was written but **not executed** because no Apigee organisation was accessible from the working environment.'),

  H1('References'),
);
const refs = [
  ['[1] Apigee: Controlling API proxies with flows (PostClientFlow allowed policies)', 'https://cloud.google.com/apigee/docs/api-platform/fundamentals/what-are-flows'],
  ['[2] Apigee: Flow variables reference (client.sent.end.timestamp, current.flow.name)', 'https://docs.cloud.google.com/apigee/docs/api-platform/reference/variables-reference'],
  ['[3] OpenTelemetry: OTLP specification, JSON Protobuf encoding', 'https://opentelemetry.io/docs/specs/otlp/'],
  ['[4] Grafana Tempo: Manage trace ingestion (rate limit, burst, trace size)', 'https://grafana.com/docs/tempo/latest/operations/manage-trace-ingestion/'],
  ['[5] OpenTelemetry: Scaling the Collector', 'https://opentelemetry.io/docs/collector/scaling/'],
  ['[6] Traceable: Apigee non-blocking agent, PostClientFlow shared flow example', 'https://developer.harness.io/traceable/agent-docs/apigee/non-blocking-agent/installation'],
  ['[7] Apigee: MessageLogging policy (CloudLogging and Syslog elements, static Host and Port, PayloadOnly, SSLInfo)', 'https://cloud.google.com/apigee/docs/api-platform/reference/policies/message-logging-policy'],
];
for (const [t, u] of refs) addT(new Paragraph({ spacing: { after: 70 }, children: [new TextRun({ text: t + '  ', size: 19 }), link(u, u)] }));

// ---- landscape sections
const L_W = 11 * 1440 + 1000;
const diagSec = (title, body) => ({ properties: { page: { size: { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE }, margin: { top: 900, bottom: 800, left: 800, right: 800 } } },
  headers: hdr, footers: ftr, children: [H2(title), ...body] });
const hdr = { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'Apigee X observability - root span export  |  JIRA-1234  |  v1.0', size: 16, color: GREY })] })] }) };
const ftr = { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Page ', size: 16, color: GREY }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: GREY })] })] }) };
const pageP = { page: { size: { width: 11906, height: 16838 }, margin: { top: 1200, bottom: 1100, left: 1440, right: 1440 } } };

const archSec = diagSec('4. Target architecture and sequence', [
  P('Figure 1 shows the components and the telemetry path. Figures 2 and 3 show the sequence; the numbering is the same in the draw.io, SVG and Mermaid files.'),
  img(IMG + 'arch.png', 10.2), CAP('Figure 1 - Target architecture (SVG and editable draw.io source delivered in diagrams/).')]);
const seq1 = diagSec('4.1 Sequence diagram (1/2) - request and backend call', [img(IMG + 'seq_p1.png', 10.2), CAP('Figure 2 - Phases 1 to 3: request, prepare, backend call, response.')]);
const seq2 = diagSec('4.2 Sequence diagram (2/2) - export and visualisation', [img(IMG + 'seq_p2.png', 10.2), CAP('Figure 3 - Phases 4 and 5: PostClientFlow export, batch, Tempo and Grafana.')]);

const doc = new Document({
  creator: 'Computer', title: 'Apigee X observability - root span export to the OpenTelemetry collector',
  styles: {
    default: { document: { run: { font: FONT, size: 21 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 32, bold: true, font: FONT, color: GREEN }, paragraph: { spacing: { before: 360, after: 140 }, outlineLevel: 0, border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: MID, space: 2 } } } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 26, bold: true, font: FONT, color: GREEN }, paragraph: { spacing: { before: 240, after: 100 }, outlineLevel: 1 } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 22, bold: true, font: FONT, color: '1E4620' }, paragraph: { spacing: { before: 180, after: 80 }, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [
    { reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '\u2022', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }, { level: 1, format: LevelFormat.BULLET, text: '-', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1000, hanging: 270 } } } }] },
    { reference: 'steps', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 300 } } } }] },
  ] },
  sections: [
    { properties: pageP, headers: hdr, footers: ftr, children: portrait },        // 1-3
    archSec, seq1, seq2,                                                        // 4
    { properties: pageP, headers: hdr, footers: ftr, children: portrait2 },     // 5
    { properties: pageP, headers: hdr, footers: ftr, children: tail },          // 6-12
  ],
});
fs.writeFileSync('../Apigee-X-OTel-Span-Export-Architecture.docx', await Packer.toBuffer(doc));
console.log('written');
