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
  new Paragraph({ spacing: { after: 300 }, children: [new TextRun({ text: 'Need analysis, design and implementation of the shared flow ld-shared-OTel-ExportSpan, latency and scalability evaluation', size: 24, color: GREY })] }),
  table(['Item', 'Value'], [
    ['Ticket', 'LDSCONTSER-1493  (Apigee must send the root span)'],
    ['Document version / date', '1.0  /  2026-12-14'],
    ['Scope', 'Pilot proxy first, then generalisation to the proxy templates if the pilot results are accepted'],
    ['Existing component', '`ld-shared-W3C-TraceContext` (revision 5): `JS-Generate-TraceParent`, `AM-Forward-W3C-TraceContext`'],
    ['New component', '`ld-shared-OTel-ExportSpan` 1.0.0'],
    ['Collector (DEV)', '`https://logexport-dev.elsapp.local:4318` (OpenTelemetry collector operated by Neurones)'],
    ['Status', 'Design and offline tests complete. Pilot deployment on Apigee X not yet executed (see section 9).'],
  ], [2600, 6426], { zebra: false }),
  new Paragraph({ spacing: { after: 200 }, children: [] }),
);

// ---- 1
add(H1('1. Executive summary'),
  P('The existing shared flow `ld-shared-W3C-TraceContext` already guarantees that every request leaves Apigee with a W3C `traceparent`. The Jira ticket asks for the missing half: Apigee must also **send its own span to the OpenTelemetry collector**, so that the backend spans, whose parent is the `parent-id` of that header, have a visible root in Grafana.'),
  P('The proposed solution is one new shared flow, `ld-shared-OTel-ExportSpan`, called once per request from the TargetEndpoint response flow. In that single call, native policies (ExtractVariables, AssignMessage) build the span and its OTLP payload, one small JavaScript policy only decides whether to export, and a ServiceCallout sends the payload to the collector through the TargetServer. The ProxyEndpoint is not modified, no PostClientFlow is used and the outbound `traceparent` is not rewritten. The export is synchronous, so its cost is added to the consumer latency (section 7) and is bounded by a 500 ms timeout.'),
  H3('Key decisions'),
  table(['#', 'Decision', 'Why'], [
    ['D1', 'One call of the shared flow, in the **TargetEndpoint response flow**, with a **ServiceCallout** (not JavaScript `httpClient` as sketched in the ticket, not in the PostClientFlow)', 'One single call to the collector; the response status and the end time are known; TargetServer with TLS and truststore; every HTTP status handled without fault. The price is a synchronous call on the consumer path (section 7).'],
    ['D2', 'Native policies first: ExtractVariables parses the traceparent, AssignMessage builds every value and the OTLP payload, one ServiceCallout sends it; JavaScript is limited to the export decision (validation, path exclusion, sampling)', 'Apigee best practice: use native policies to build content and keep JavaScript for calculation and complex decisions. Native steps are declarative, readable and cheaper than a script. The existing tracing shared flow already forwards the `traceparent` to the backend, so nothing has to be computed before the backend call. A second invocation, a second FlowCallout and a rewrite of the header are not needed. The shared flow must be called once per request.'],
    ['D3', 'Span id: Apigee-generated trace uses the forwarded `parent-id` as spanId (root span); client-propagated trace creates a **new child span** of the caller span, without rewriting the `traceparent`', 'Matches the ticket for the root case. In the client-propagated case the backend spans stay children of the caller span, siblings of the Apigee span, instead of children of the Apigee span (accepted simplification).'],
    ['D4', 'Head sampling in Apigee (property set `sample.ratio`), flag `00`/`01` propagated downstream', 'The existing tracing logic always sends flag `01`. Sampling is the main lever for collector and Tempo load.'],
    ['D5', 'Collector endpoint in an environment **TargetServer** `ts-otel-collector`, configuration in the environment **PropertySet** `otel-config`', 'No hard-coded URL (the ticket URL is DEV only), TLS and truststore managed by Apigee, kill switch without redeploying the bundle.'],
    ['D6', 'Silent fail: the ServiceCallout accepts every HTTP status of the collector (no fault on 2xx, 4xx, 5xx); `continueOnError=true` only on transport errors; 500 ms timeout; every policy has `continueOnError=true`, and the JavaScript catches its own exceptions', 'Observability must never break the API traffic. Because the call is now on the consumer path, a refused connection or a timeout must not raise a fault either.'],
    ['D7', 'Collector tier: stateless gateway replicas behind an L7 load balancer, `memory_limiter` first and `batch` last', 'Standard scaling pattern [5]; Tempo then receives few large pushes instead of one request per span.'],
  ], [600, 4300, 4126]),
  H3('Results available today'),
  B('**29 of 29 offline checks pass**: span id rules, sampling, exclusions, kill switch, JSON escaping against hostile input, status handling, one single collector call, and acceptance of the generated payload by a real OpenTelemetry Collector 0.120.1 (OTLP/HTTP JSON).'),
  B('**Collector ingest benchmark** (local, loopback, one span per request exactly like the shared flow): about 24,000 to 27,000 spans/s on a 2 vCPU sandbox shared with the load generator, p99 of 12 ms at 50 concurrent connections.'),
  B('**Not yet measured**: behaviour inside a real Apigee X runtime (Rhino JavaScript cost of the sampling policy, the real round trip and TLS cost to `logexport-dev.elsapp.local`, the effect of a slow collector on the consumer). Section 9 lists the pilot tests that close these points.'),
  H3('Points to confirm with the platform team'),
  B('Collector access model: client authentication (none, bearer token or mTLS) and rate limits per sender.'),
  B('Network path and DNS: how Apigee X resolves `logexport-dev.elsapp.local` (private DNS zone or forwarding) and which CA signs the collector certificate.'),
  B('Back end of the collector pipeline: this document assumes Grafana Tempo behind the collector.'),
);

// ---- 2
add(H1('2. Need analysis'),
  H2('2.1 Context and scope'),
  P('The Jira ticket describes the requirement as follows: Apigee must send the root span; the tracing layer must be completed after the policy `FC-W3C-TraceContext` with a new shared policy "Span" that sends to the OpenTelemetry collector a `spanId`; the `parent-id` (16 hexadecimal characters) of `traceparent` `00-<trace-id>-<parent-id>-01` must be the value sent to the collector. The DEV collector is `https://logexport-dev.elsapp.local:4318`. The ticket gives a JavaScript sketch posting an OTLP/HTTP JSON body to `/v1/traces` with the resource attributes `service.name=apigee`, `service.namespace=lds`, `deployment.environment=dev`, and leaves the span attribute list open (`???`).'),
  H2('2.2 Requirements'),
  table(['ID', 'Requirement', 'Origin', 'Addressed by'], [
    ['R1', 'The span sent by Apigee has spanId equal to the `parent-id` of the traceparent forwarded to the backend', 'Ticket', '`AM-Set-OTel-SpanId-Generated` (section 5.3)'],
    ['R2', 'Send the span to the OTel collector with OTLP/HTTP JSON, `POST /v1/traces`', 'Ticket', '`AM-Build-OTel-Payload`, `SC-Export-OTel-Span`'],
    ['R3', 'Shared flow called from the target flow, after the tracing shared flow `FC-W3C-TraceContext` (which runs in the request flow)', 'Ticket', 'Pilot proxy TargetEndpoint PreFlow (section 5.8)'],
    ['R4', 'Resource attributes `service.name`, `service.namespace`, `deployment.environment`', 'Ticket', 'PropertySet `otel-config`, defaults `apigee`, `lds`, `environment.name`'],
    ['R5', 'Span attributes to be defined (`???` in the ticket)', 'Ticket (open)', 'Section 5.4'],
    ['R6', 'Called from the pilot proxy, generalised to the templates if results are good', 'Request', 'Sections 5.8 and 10'],
    ['R7', 'Evaluate latency and scalability of the Grafana collector chain', 'Request', 'Sections 7 and 8'],
    ['R8', 'Respect best practices and guidelines', 'Request', 'Section 6'],
    ['R9', 'No impact on API consumers, even if the collector is down or slow', 'Derived', 'D1, D6'],
    ['R10', 'No hard-coded endpoint; one bundle for all environments', 'Derived', 'D5'],
  ], [600, 4000, 1300, 3126]),
  H2('2.3 As-is analysis of ld-shared-W3C-TraceContext'),
  P('The analysis is based on the captures of the Apigee console (revision 5, two policies and one resource) and of the source of `JS-Generate-TraceParent.js`.'),
  table(['#', 'Observation', 'Consequence for the new shared flow'], [
    ['O1', 'A client-supplied `traceparent` is kept as is and `flow.traceparent.source` is set to `client-propagated`.', 'The `parent-id` belongs to the caller. Exporting an Apigee span with that id would create two spans with the same id, so a new child span is created.'],
    ['O2', 'Without `traceparent`, the trace id comes from `x-b3-traceid`, then `x-cloud-trace-context`, then `system.uuid`. The parent id comes from `x-b3-spanid`, then the decimal span of `x-cloud-trace-context` converted to hex, then `messageid`. Source is `apigee-generated`.', 'Follows the ticket: this `parent-id` becomes the Apigee span id (root). When it comes from `x-cloud-trace-context` it equals the load balancer span id, which is not exported to Tempo, so there is no collision in Grafana.'],
    ['O3', 'The flags are always `01`.', 'No sampling signal exists today. Head sampling is applied to the Apigee span only; the flags forwarded to the backend are not changed, so with `sample.ratio` below 1 the backend still exports its spans and the Apigee root span is missing for the unsampled traces. Keep `sample.ratio=1.0` for the pilot.'],
    ['O4', '`request.header.traceparent`, `tracestate` and `baggage` are written by the existing tracing shared flow and read by `AM-Forward-W3C-TraceContext`.', 'The shared flow only reads `request.header.traceparent` in the response flow; it writes nothing, so there is no ordering constraint with `AM-Forward`.'],
    ['O5', '`flow.traceparent.source` is the only integration variable.', 'It is the contract used by the sampling policy and the span id policies; no change to the existing shared flow is required.'],
  ], [600, 4600, 3826]),
  H2('2.4 Verified technical constraints'),
  B('A ServiceCallout is blocking: the proxy waits for the answer or for the timeout before the flow continues. A ServiceCallout does not raise a fault for an HTTP 4xx or 5xx answer, only for a transport error or timeout; `continueOnError` covers the latter (to be confirmed in T7).'),
  B('`client.sent.end.timestamp` exists only in the PostClientFlow; elsewhere it is -1 [2]. The end time of the span is therefore `system.timestamp` read when the ServiceCallout runs, just before the response is written to the client.'),
  B('OTLP/HTTP JSON: `traceId` and `spanId` are hex strings, enums are integers, 64-bit integers are decimal strings (numbers are also accepted when decoding) [3].'),
  B('The TargetEndpoint response flow is not executed when the target call itself faults (connection error, timeout); no span is exported in that case unless a FaultRule of the target calls the shared flow.'),
  B('Tempo enforces `rate_limit_bytes`, `burst_size_bytes` and `max_bytes_per_trace` per tenant [4]; collectors are mostly stateless and scale by adding replicas behind a load balancer, with `memory_limiter` as the first processor [5].'),
);

// ---- 3
add(H1('3. Options and decision'),
  table(['Option', 'Description', 'Assessment'], [
    ['A. JavaScript `httpClient` in the response flow (ticket sketch)', 'Build the payload in JavaScript and call `httpClient.send` without waiting.', 'Hard-coded URL, no TargetServer TLS management, no truststore control, the call runs on the consumer path and is not bounded by a policy timeout. Not retained.'],
    ['**B. ServiceCallout in the TargetEndpoint response flow (selected)**', 'One call of the shared flow in the response flow: native policies build the variables and the OTLP/HTTP JSON message, a small JavaScript policy decides on sampling, one ServiceCallout sends the message once.', 'One call to the collector, TargetServer with TLS, timeout, every HTTP status accepted without fault. Cost: a synchronous call on the consumer path, bounded by the timeout.'],
    ['C. Export in the PostClientFlow', 'Same ServiceCallout, executed after the response was sent.', 'Zero consumer latency and the real end time, but the call to the collector would be made from a second place in the proxy. Not retained: the requirement is a single call to the collector and no PostClientFlow. It remains the fallback if the synchronous latency is not acceptable in the pilot; Traceable uses the same pattern [6].'],
    ['D. Platform-native tracing only', 'Rely on the load balancer / cloud tracing.', 'The span would not reach the Neurones collector and Grafana, which is the goal of the ticket. Not retained.'],
  ], [2300, 3000, 3726]),
);

const portrait2 = [];
const add2 = (...x) => portrait2.push(...x.flat());
add2(H1('5. Design of the shared flow'),
  H2('5.1 Bundle content'),
  ...code(`ld-shared-OTel-ExportSpan/sharedflowbundle/
  ld-shared-OTel-ExportSpan.xml            bundle manifest
  sharedflows/default.xml                  8 conditional steps
  policies/EV-Extract-TraceParent.xml      ExtractVariables: trace-id, parent-id, flags
  policies/JS-Decide-OTel-Sampling.xml     Javascript: validate, exclude paths, sample
  policies/AM-Set-OTel-SpanId-Generated.xml   AssignMessage: root span id
  policies/AM-Set-OTel-SpanId-Propagated.xml  AssignMessage: new child span id
  policies/AM-Set-OTel-Attributes.xml      AssignMessage: names, times, attributes
  policies/AM-Set-OTel-Status-Error.xml    AssignMessage: ERROR status for 5xx
  policies/AM-Build-OTel-Payload.xml       AssignMessage: OTLP JSON request message
  policies/SC-Export-OTel-Span.xml         ServiceCallout: the single collector call
  resources/jsc/JS-Decide-OTel-Sampling.js commented ES5 script (Rhino compatible)
config/otel-config.properties              PropertySet otel-config (per environment)
config/targetserver-otel-collector.dev.json TargetServer ts-otel-collector (DEV)`),
  H2('5.2 Execution contract'),
  table(['Step', 'Condition (equalities only, no regular expression)', 'Role'], [
    ['`EV-Extract-TraceParent`', '`propertyset.otel-config.enabled != "false"`', 'Step 1. Kill switch. Native parsing of the header `00-{trace.id}-{parent.id}-{flags}`.'],
    ['`JS-Decide-OTel-Sampling`', '`propertyset.otel-config.enabled != "false"`', 'Step 2. Sets `otel.span.sampled` to true or false and the reason in `otel.span.skip.reason`.'],
    ['`AM-Set-OTel-SpanId-Generated`', '`(otel.span.sampled = "true") and (flow.traceparent.source = "apigee-generated")`', 'Step 3a. Span id = forwarded parent-id (root span).'],
    ['`AM-Set-OTel-SpanId-Propagated`', '`(otel.span.sampled = "true") and (flow.traceparent.source != "apigee-generated")`', 'Step 3b. New random span id, parent = caller span.'],
    ['`AM-Set-OTel-Attributes`', '`otel.span.sampled = "true"`', 'Step 4. Name, times in nanoseconds, JSON-escaped attributes and resource attributes.'],
    ['`AM-Set-OTel-Status-Error`', '`(otel.span.sampled = "true") and (response.status.code GreaterThanOrEquals 500)`', 'Step 5. Status code 2 and message `HTTP 5xx`. A 4xx is not an error for a server span.'],
    ['`AM-Build-OTel-Payload`', '`otel.span.sampled = "true"`', 'Step 6. Builds the OTLP JSON request message `otel.export.request`.'],
    ['`SC-Export-OTel-Span`', '`otel.span.sampled = "true"`', 'Step 7. The single call to the collector.'],
  ], [2200, 4400, 2426]),
  P('The JavaScript policy is the only script. It does not build any content: it reads the three parts of the traceparent, checks them (each check uses a documented pattern: 32 hexadecimal characters for the trace-id, 16 for the parent-id, 2 for the flags, and an all-zero test, which W3C forbids), compares the path with the exclusion list and returns one value, `otel.span.sampled`. Sampling uses the last 8 hexadecimal characters of the trace-id as a number between 0 and 1, compared with `sample.ratio`, so every service sampling the same trace takes the same decision. The script is commented line by line.'),
  H2('5.3 Span identity and sampling rules'),
  table(['Case', 'spanId', 'parentSpanId', 'Sampled', 'Outbound traceparent'], [
    ['`flow.traceparent.source = apigee-generated`', '`parent-id` of the forwarded traceparent (R1)', 'empty (root span)', 'ratio decision from the trace id (deterministic)', 'unchanged'],
    ['`client-propagated` (or unknown)', 'new random 64-bit id', '`parent-id` received from the client', 'the caller flag decides (parent-based)', 'unchanged'],
    ['Disabled, excluded path, invalid traceparent, all-zero ids', 'none', 'none', 'false', 'unchanged; reason in `otel.span.skip.reason`'],
  ], [2200, 1900, 1500, 1700, 1726]),
  H2('5.4 Span data model'),
  table(['OTLP field', 'Value', 'Source'], [
    ['resource `service.name`', '`apigee`', 'PropertySet `service.name` (ticket value)'],
    ['resource `service.namespace`', '`lds`', 'PropertySet `service.namespace` (ticket value)'],
    ['resource `deployment.environment`', '`dev` / ...', 'PropertySet, default `environment.name` (ticket key kept for dashboard compatibility)'],
    ['resource `apigee.organization`', 'org name', '`organization.name`'],
    ['scope', '`ld-shared-OTel-ExportSpan` 1.0.0', 'constant'],
    ['`traceId`, `spanId`, `parentSpanId`', 'hex strings', '`EV-Extract-TraceParent`, `AM-Set-OTel-SpanId-*`'],
    ['`name`', '`<VERB> <proxy.basepath>` (low cardinality)', '`request.verb`, `proxy.basepath`'],
    ['`kind`', '2 (SERVER)', 'constant'],
    ['`startTimeUnixNano`', 'ms + `000000`', '`client.received.start.timestamp`'],
    ['`endTimeUnixNano`', 'ms + `000000`', '`system.timestamp` (moment of the export)'],
    ['`http.request.method`, `http.route`, `url.path`', 'strings', '`request.verb`, `proxy.basepath`, `request.path` (no query string)'],
    ['`http.response.status_code`', 'int', '`response.status.code`'],
    ['`apigee.proxy.name`, `apigee.proxy.revision`, `apigee.messageid`, `apigee.traceparent.source`', 'strings', 'Apigee variables; `messageid` lets operators join a trace with the Apigee debug session'],
    ['status', 'code 2 for 5xx only, plus `error.type`', '`AM-Set-OTel-Status-Error`; `status.message` is `HTTP <code>`'],
  ], [3000, 2600, 3426]),
  P('Every string placed between quotes in the payload goes through the message template function `escapeJSON()` in `AM-Set-OTel-Attributes`, so a hostile path cannot break the payload (check S7). To add a span attribute, add one AssignVariable in `AM-Set-OTel-Attributes` and one line in `AM-Build-OTel-Payload`.'),
  H2('5.5 Configuration'),
  table(['Object', 'Key / content', 'Notes'], [
    ['PropertySet `otel-config`', '`enabled` (kill switch), `sample.ratio` (0 to 1), `exclude.paths` (exact match on `proxy.pathsuffix`), `service.name`, `service.namespace`, `deployment.environment`', 'One per environment. The sampling script has defaults for `sample.ratio` and `exclude.paths`; the resource attributes come from the PropertySet.'],
    ['TargetServer `ts-otel-collector`', 'DEV: host `logexport-dev.elsapp.local`, port 4318, TLS enabled, truststore reference', 'Same name in every environment, different host. Other environments: **to be provided**.'],
    ['ServiceCallout', '`Timeout` 500 ms, `Path` `/v1/traces`, TargetServer `ts-otel-collector`, `IgnoreUnresolvedVariables=true`, `continueOnError=true` (transport errors)', 'Sends the message built by `AM-Build-OTel-Payload`, whose variables use `@var#` delimiters because the JSON contains braces.'],
  ], [2300, 4200, 2526]),
  H2('5.6 Error handling and isolation'),
  B('Every policy has `continueOnError=true`. The JavaScript never raises: the script is in a try/catch and the default state is `otel.span.sampled=false`, so any failure means no export.'),
  B('The ServiceCallout is the only call to the collector. Every HTTP status returned by it (2xx, 4xx, 5xx) is accepted and raises no fault. Transport errors (connection refused, timeout 500 ms) are absorbed by `continueOnError=true` on the ServiceCallout and the FlowCallout, so the flow always continues. One span is lost, the consumer receives its normal answer, delayed by at most the timeout. To be confirmed in test T7.'),
  B('The shared flow runs in the TargetEndpoint response flow, so a request rejected earlier (authentication, quota, spike arrest in the ProxyEndpoint) or a target call that faults produces no span. To trace them, also call the shared flow from the ProxyEndpoint response flow and from a target FaultRule, with a condition so that it runs only once per request.'),
  H2('5.7 Security and privacy'),
  B('TLS to the collector with a dedicated truststore reference; hostname verification stays enabled. The certificate SAN must match `logexport-dev.elsapp.local`.'),
  B('No client IP, user, token or query string is exported by default. Adding `client.address` is an explicit change of the two AssignMessage policies, because an IP address is personal data.'),
  B('Authentication to the collector is **not defined in the ticket**. If the platform requires a bearer token or mTLS, add it in the ServiceCallout (header from an encrypted KVM, or client keystore in the TargetServer). To be decided with Neurones.'),
  H2('5.8 Integration in the pilot proxy and in the templates'),
  ...code(`<!-- policies/FC-OTel-ExportSpan.xml -->
<FlowCallout continueOnError="true" enabled="true" name="FC-OTel-ExportSpan">
  <SharedFlowBundle>ld-shared-OTel-ExportSpan</SharedFlowBundle>
</FlowCallout>

<!-- TargetEndpoint -->
<PreFlow name="PreFlow">
  <Request>
    <Step><Name>FC-W3C-TraceContext</Name></Step>    <!-- existing -->
  </Request>
  <Response>
    <Step><Name>FC-OTel-ExportSpan</Name></Step>     <!-- prepare + export -->
  </Response>
</PreFlow>`),
  P('Generalisation: the `FC-OTel-ExportSpan` policy and its single `Step` (TargetEndpoint response flow) are added to the proxy template; the shared flow, PropertySet and TargetServer are deployed once per environment. The ProxyEndpoint is not modified.'),
);

// ---- 6 .. 12
const tail = [];
const addT = (...x) => tail.push(...x.flat());
addT(H1('6. Guidelines and best practices'),
  table(['Guideline', 'Status', 'How'], [
    ['Flow conditions use simple equalities joined by `and` / `or`; no regular expression or `not (...)`', 'Met', 'Section 5.2; the only patterns are in the sampling script, each explained in its comments.'],
    ['Never hard-code endpoints; use TargetServers', 'Met', '`ts-otel-collector`, per environment.'],
    ['Per-environment configuration outside the bundle', 'Met', 'PropertySet `otel-config`, kill switch and sampling without a redeploy of the bundle.'],
    ['Non-critical callouts must not break the flow', 'Met, to confirm in T7', 'All HTTP statuses accepted, `continueOnError=true` for transport errors, 500 ms ServiceCallout timeout, JavaScript try/catch and `timeLimit` 200 ms, `continueOnError` on every policy.'],
    ['Keep heavy or slow work off the consumer path', 'Partly', 'Synchronous single call in the response flow, bounded by 500 ms; the PostClientFlow variant is the fallback (option C).'],
    ['Single call to the collector, ProxyEndpoint untouched', 'Met', 'One ServiceCallout per request in the TargetEndpoint response flow; no PostClientFlow.'],
    ['Policy and resource naming consistent with the existing shared flow', 'Met', '`JS-`, `SC-`, `FC-` prefixes, `ld-shared-` prefix.'],
    ['Native policies build content, JavaScript only for calculation and complex decisions', 'Met', 'Five AssignMessage and one ExtractVariables policy build every value and the payload; the only script is the sampling decision, commented and without any content building.'],
    ['Readable, commented code; explained patterns', 'Met', 'Each script pattern has a comment with its meaning and an example.'],
    ['Low-cardinality span names, W3C and OTLP formats respected', 'Met', 'Verified with a real collector.'],
    ['No personal data by default; bounded payload size', 'Met', 'Section 5.7; no client IP, user or query string; the attribute list is fixed.'],
    ['Observability of the observability', 'Partly', 'Reason in `otel.span.skip.reason`; add a MessageLogging counter or Apigee analytics custom dimension in the pilot if needed.'],
  ], [3800, 1300, 3926]),

  H1('7. Latency evaluation'),
  H2('7.1 Where latency can appear'),
  table(['Segment', 'Impact on the consumer', 'Estimate / measurement'], [
    ['Sampling decision, the only JavaScript', 'Yes, small and constant', 'V8 micro-benchmark: 0.40 ms per call including the creation of a fresh JavaScript context for each call, so an upper bound for the logic itself. The Apigee Rhino cost must be measured in the pilot (T11).'],
    ['Variable assignments', 'Negligible', 'In-memory.'],
    ['Step 2, ServiceCallout to the collector', '**Yes**: synchronous, round trip to the collector plus TLS on new connections', 'Local benchmark: mean 0.07 ms and p99 12 ms at 50 connections on loopback; the real value on the Apigee to collector path is measured in the pilot (T3). Worst case: the 500 ms timeout.'],
    ['Collector receive', 'None', 'Local benchmark: mean 0.07 ms at one connection, p99 12 ms at 50 concurrent connections (section 7.2).'],
    ['Collector to Tempo, Tempo to Grafana', 'None', 'Asynchronous batch export every 2 s or 8192 spans; a trace is searchable after the batch and ingestion delay (seconds).'],
  ], [2600, 2200, 4226]),
  H2('7.2 Measured collector ingest performance'),
  P('Setup: OpenTelemetry Collector 0.120.1 (core), receiver OTLP/HTTP, processors `memory_limiter` then `batch` (8192 spans, 2 s), `nop` exporter to isolate ingest cost, payload of the shared flow (1,635 bytes JSON, one span per request), Apache Bench on loopback without TLS on a 2 vCPU sandbox that also runs the load generator. Results are an order of magnitude, not a sizing for the Neurones platform.'),
  table(['Test', 'Throughput (spans/s)', 'Latency', 'Failures'], [
    ['1 connection, keep-alive', '14,567', 'mean 0.07 ms', '0'],
    ['10 connections, keep-alive', '27,189', 'p95 1 ms, p99 2 ms', '0'],
    ['50 connections, keep-alive', '25,588', 'p50 1 ms, p95 7 ms, p99 12 ms', '0'],
    ['200 connections, keep-alive', '24,415', 'p50 2 ms, p95 32 ms, p99 51 ms', '0'],
    ['50 connections, new TCP connection per span', '12,598', 'p50 4 ms, p95 8 ms, p99 10 ms', '0'],
  ], [3300, 1900, 2800, 1026]),
  P('Collector resident memory after the run: 117 MiB. Keep-alive roughly doubles throughput, so the Apigee TargetServer must keep connections open (default behaviour of the HTTP client pool) and the load balancer must not close idle connections too aggressively. TLS and the real network add handshake cost on new connections and one round trip per request; the pilot measures them.'),
  H2('7.3 Concurrency and the slow-collector scenario'),
  P('Outbound exports in flight follow Little\'s law: **concurrency = sampled requests per second x export duration**. Each export now holds the request thread of the consumer for its duration, so the table also shows the extra latency seen by the consumer.'),
  table(['Sampled spans/s', 'Collector answers in 10 ms', 'Collector answers in 100 ms', 'Collector down: every call waits the 500 ms timeout'], [
    ['100', '1', '10', '50'],
    ['1,000', '10', '100', '500'],
    ['5,000', '50', '500', '2,500'],
  ], [1700, 2300, 2300, 2726]),
  P('The last column is the real risk of the design: a black-holed collector (packets dropped, no refusal) adds up to 500 ms to every sampled request and keeps 5 times more calls in flight than a fast collector would. Mitigations, in order: head sampling, the kill switch `enabled=false`, a collector load balancer that refuses fast instead of dropping packets, a connect timeout well below 500 ms, and alerting on the export failure rate. Test T7 reproduces this case on the pilot; if the added latency is not acceptable, option C (PostClientFlow) removes it.'),
  H2('7.4 Acceptance thresholds for the pilot (proposed)'),
  table(['Indicator', 'Threshold', 'Method'], [
    ['Consumer latency delta, p50 / p95 / p99', 'to be set with the product owner after T3; indicative target p50 below 5 ms and p99 below 25 ms at nominal collector health', 'A/B load test on the pilot proxy with and without the two FlowCallouts, same TPS, at least 3 runs of 15 minutes'],
    ['Export success rate at nominal TPS', 'at least 99.5 percent', 'Count of spans in Tempo versus requests counted by Apigee analytics, sampling 100 percent'],
    ['Consumer errors caused by the shared flow', '0', 'Apigee analytics and test T6, T7'],
    ['Collector p99 receive latency at twice the peak', 'at most 50 ms, no `otelcol_processor_refused_spans`', 'Collector metrics during the load test'],
    ['Message processor CPU and thread usage delta', 'no significant increase', 'Apigee monitoring during the A/B test'],
  ], [3000, 2600, 3426]),

  H1('8. Scalability evaluation'),
  H2('8.1 Load model'),
  P('One request produces one span and one HTTPS request to the collector (Apigee cannot batch across requests because shared flows are stateless). The collector `batch` processor then merges these small requests into large pushes to Tempo. The size measured with the collector OTLP/HTTP protobuf exporter is **571 bytes per span** on average (2,000 spans, 1,142,000 bytes); the JSON received from Apigee is 1,635 bytes per span, which matters for the Apigee-to-collector bandwidth only.'),
  table(['Requests/s', 'Sampling', 'Sampled spans/s', 'Tempo ingest', 'Raw volume per day', 'Collector replicas (N+1, 5,000 spans/s each)'], [
    ['100', '100%', '100', '0.06 MB/s', '4.9 GB', '2'],
    ['1,000', '100%', '1,000', '0.57 MB/s', '49 GB', '2'],
    ['1,000', '10%', '100', '0.06 MB/s', '4.9 GB', '2'],
    ['5,000', '100%', '5,000', '2.85 MB/s', '247 GB', '2'],
    ['5,000', '10%', '500', '0.29 MB/s', '25 GB', '2'],
    ['10,000', '100%', '10,000', '5.71 MB/s', '493 GB', '3'],
    ['10,000', '10%', '1,000', '0.57 MB/s', '49 GB', '2'],
  ], [1100, 1000, 1300, 1400, 1700, 2526]),
  P('The replica count uses a prudent 5,000 spans/s per replica, a fifth of the loopback measurement, to account for TLS, real network, pod limits and burst headroom; the minimum of 2 gives availability. These figures are a model: the real TPS of the pilot and of the production proxies are not known and must replace the table rows.'),
  H2('8.2 Tiers'),
  B('**Apigee**: stateless, scales with the runtime. The only scarce resource is outbound concurrency during an export incident (section 7.3). Sampling and the kill switch are the controls.'),
  B('**Collector gateway**: scale horizontally behind an L7 load balancer; any balancer works for OTLP/HTTP without tail sampling [5]. Put `memory_limiter` first and `batch` last; watch `otelcol_processor_refused_spans` to decide when to add replicas [5]. Health endpoint on the `health_check` extension for the balancer.'),
  B('**Tempo**: the distributor enforces per-tenant `rate_limit_bytes` (15 MB/s in the 2.x documentation, 30 MB/s in the latest documentation) and `burst_size_bytes`; at 571 bytes per span, 15 MB/s is about 26,000 spans/s per distributor [4]. A trace larger than `max_bytes_per_trace` (5 MB by default) is refused [4], which is irrelevant for one Apigee span per request.'),
  B('**Tail sampling** (keep all errors and slow traces, sample the rest) needs all spans of a trace on one collector; it requires a first tier with the load-balancing exporter keyed on trace id in front of the sampling tier [5]. It is a later optimisation: start with head sampling in Apigee.'),
  H2('8.3 Recommended starting configuration'),
  B('DEV and pilot: `sample.ratio=1.0` to validate completeness; exclude health check paths.'),
  B('Production: start at 0.1 and raise only after observing collector and Tempo headroom; always keep the kill switch documented in the runbook.'),
  B('Reference collector configuration: `config/otel-collector-gateway.reference.yaml` (memory limiter, batch, retry and sending queue to Tempo, health check). It is a reference to adapt, not the Neurones configuration.'),

  H1('9. Test strategy and results'),
  H2('9.1 Offline tests (executed)'),
  P('`tests/run-sharedflow-tests.js` replays the shared flow from the real bundle files: the step conditions of `default.xml`, the ExtractVariables pattern, the JavaScript with a mocked Apigee context, the AssignMessage templates and the OTLP payload, and records the ServiceCallout request, and posts the results to a real collector. **29 of 29 checks passed**.'),
  table(['Area', 'Checks'], [
    ['Identity', 'Root span id equals the forwarded parent-id; child span for client-propagated; traceparent never rewritten'],
    ['Selection', 'Kill switch, excluded path, invalid traceparent, all-zero ids, caller flag `00` honoured'],
    ['Sampling', 'Ratio 0.1 over 20,000 random trace ids gave 10.2 percent'],
    ['Payload', 'Nanosecond timestamps, span name, kind, status code 2 and message `HTTP 503` for 503 only, 404 stays unset, hostile input stays valid JSON, exactly one ServiceCallout per call'],
    ['Collector', 'HTTP 200 for every generated payload; span, empty parent, int attribute, error status and resource attributes decoded correctly'],
  ], [1800, 7226]),
  H2('9.2 Pilot tests on Apigee X (to execute)'),
  table(['ID', 'Test', 'Expected'], [
    ['T1', 'Import and deploy the shared flow; call it once from the TargetEndpoint response flow', 'Accepted; exactly one POST reaches the collector per sampled request'],
    ['T2', 'Request without traceparent', 'One root span in Tempo; backend spans are its children'],
    ['T3', 'Request with a client traceparent and request without one', 'Backend receives the traceparent unchanged; Apigee span is the root (generated) or a child of the caller span (propagated); measure the added latency'],
    ['T4', 'Backend returns 503 / 404', 'Span status ERROR for 503; no error for 404'],
    ['T5', 'Health check path', 'No span'],
    ['T6', 'Collector unreachable (refused)', 'Consumer unaffected, export skipped, reason visible in debug'],
    ['T7', 'Collector black-holed (packets dropped) and collector answering 4xx / 5xx', 'Consumer receives its normal answer, no fault, added latency bounded by 500 ms; measure the in-flight calls and the message processor impact'],
    ['T13', 'Request rejected before the TargetEndpoint (authentication, quota) or target call in fault', 'No span, consumer response unchanged; decide whether to also call the shared flow in the ProxyEndpoint response flow and a target FaultRule'],
    ['T8', '`sample.ratio=0.1`', 'About 10 percent of traces; downstream flags `00` otherwise'],
    ['T9', '`enabled=false`', 'No span after property set propagation; measure the propagation delay'],
    ['T10', 'TLS: truststore, hostname, certificate expiry', 'Handshake succeeds; failure mode understood'],
    ['T11', 'A/B load test with and without the shared flow', 'Thresholds of section 7.4'],
    ['T12', 'Path with quotes, accents, 400 characters', 'Span accepted by the collector'],
    ['T14', 'Path containing a backslash, a newline or a control character', 'The Apigee documentation only states that `escapeJSON` escapes double quotes; confirm the payload stays valid JSON, otherwise sanitise these characters with `replaceAll` in `AM-Set-OTel-Attributes`'],
    ['T15', 'Several AssignVariable elements of one AssignMessage, the second reading the first (`otel.uuid`, then `otel.span.id`)', 'Sequential visibility confirmed, 16 hexadecimal characters in the span id'],
    ['T16', 'ExtractVariables on the request header `traceparent` inside the response flow', 'Trace-id, parent-id and flags extracted'],
    ['T17', 'ServiceCallout `Request variable=` pointing to a message created by AssignMessage `AssignTo createNew`', 'Verb, header and payload sent as built'],
  ], [700, 3900, 4426]),

  H1('10. Risks and open points'),
  table(['#', 'Risk / open point', 'Mitigation or owner'], [
    ['1', 'The native chain (ExtractVariables, AssignMessage with message template functions, ServiceCallout on a created message) behaves as modelled in the offline tests; `escapeJSON`, sequential variables and `createUuid()` are taken from the documentation, not yet tested on this organisation', 'T1, T14 to T17 first.'],
    ['2', 'Private name `logexport-dev.elsapp.local` must be resolvable and routable from Apigee X (private DNS zone or forwarding, PSC or peering); a `.local` name is also prone to resolver conflicts', 'Network team. Alternative: an internal DNS name under a corporate domain.'],
    ['3', 'Collector authentication and per-sender rate limits unknown', 'Neurones; section 5.7.'],
    ['4', 'Black-holed collector multiplies in-flight calls (section 7.3)', 'Sampling, kill switch, fail-fast load balancer, alert; T7.'],
    ['5', 'The collector certificate CA must be in an Apigee truststore, with expiry monitoring', 'Platform team; T10.'],
    ['6', 'With `sample.ratio` below 1 the backend keeps exporting its spans (flags `01`) while the Apigee span is dropped', 'Keep `sample.ratio=1.0` for the pilot; for lower ratios let the existing tracing shared flow write the flags.'],
    ['7', 'Millisecond precision of Apigee timestamps (nanosecond fields end with `000000`)', 'Accepted; sub-millisecond ordering is not needed for an API gateway span.'],
    ['8', 'Backends that do not propagate or export spans produce a single-span trace', 'Expected; the Apigee span still gives latency and status per proxy.'],
    ['9', 'Target environment endpoints (test, pre-production, production) and Tempo tenant limits not provided', 'Platform team before the generalisation.'],
  ], [500, 5000, 3526]),

  H1('11. Generalisation to the templates'),
  N('Run the pilot tests T1 to T12 on the pilot proxy and record the results against section 7.4.'),
  N('Decide the open points of section 10 (authentication, DNS, production sampling ratio).'),
  N('Create the PropertySet and TargetServer in each environment with the same names.'),
  N('Add the `FC-OTel-ExportSpan` policy and its single step (TargetEndpoint response flow) to the proxy template; version the shared flow (`ld-shared-OTel-ExportSpan` 1.0.0).'),
  N('Roll out per proxy with sampling at 0.1 in production, then review collector and Tempo metrics before raising it.'),

  H1('12. Deliverables and deployment'),
  table(['Deliverable', 'Path'], [
    ['This document', '`docs/Apigee-X-OTel-Span-Export-Architecture.docx`'],
    ['Sequence diagram (SVG, draw.io source, Mermaid)', '`diagrams/sequence-apigee-otel-span-export.svg / .drawio / .mmd`'],
    ['Architecture diagram (SVG, draw.io source)', '`diagrams/architecture-apigee-otel-collector-tempo-grafana.svg / .drawio`'],
    ['Shared flow source and importable bundle', '`sharedflow/ld-shared-OTel-ExportSpan/` and `sharedflow/ld-shared-OTel-ExportSpan.zip`'],
    ['Pilot proxy integration snippets', '`pilot-proxy-integration/`'],
    ['Configuration (PropertySet, TargetServer, collector reference)', '`config/`'],
    ['Tests and benchmark', '`tests/`, `loadtest/`'],
    ['Deployment script (not executed)', '`deploy/deploy-otel-sharedflow.sh`'],
  ], [4000, 5026]),
  P('The deployment script calls the Apigee API (import of the bundle, creation of the TargetServer and of the PropertySet, deployment) with `gcloud auth print-access-token`. It was written but **not executed** because no Apigee organisation was accessible from the working environment.'),

  H1('References'),
);
const refs = [
  ['[1] Apigee: Controlling API proxies with flows (PostClientFlow allowed policies, used for the fallback option)', 'https://cloud.google.com/apigee/docs/api-platform/fundamentals/what-are-flows'],
  ['[2] Apigee: Flow variables reference (client.sent.end.timestamp, current.flow.name)', 'https://docs.cloud.google.com/apigee/docs/api-platform/reference/variables-reference'],
  ['[3] OpenTelemetry: OTLP specification, JSON Protobuf encoding', 'https://opentelemetry.io/docs/specs/otlp/'],
  ['[4] Grafana Tempo: Manage trace ingestion (rate limit, burst, trace size)', 'https://grafana.com/docs/tempo/latest/operations/manage-trace-ingestion/'],
  ['[5] OpenTelemetry: Scaling the Collector', 'https://opentelemetry.io/docs/collector/scaling/'],
  ['[6] Traceable: Apigee non-blocking agent, PostClientFlow shared flow example', 'https://developer.harness.io/traceable/agent-docs/apigee/non-blocking-agent/installation'],
];
for (const [t, u] of refs) addT(new Paragraph({ spacing: { after: 70 }, children: [new TextRun({ text: t + '  ', size: 19 }), link(u, u)] }));

// ---- landscape sections
const L_W = 11 * 1440 + 1000;
const diagSec = (title, body) => ({ properties: { page: { size: { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE }, margin: { top: 900, bottom: 800, left: 800, right: 800 } } },
  headers: hdr, footers: ftr, children: [H2(title), ...body] });
const hdr = { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'Apigee X observability - root span export  |  LDSCONTSER-1493  |  v1.0', size: 16, color: GREY })] })] }) };
const ftr = { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Page ', size: 16, color: GREY }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: GREY })] })] }) };
const pageP = { page: { size: { width: 11906, height: 16838 }, margin: { top: 1200, bottom: 1100, left: 1440, right: 1440 } } };

const archSec = diagSec('4. Target architecture and sequence', [
  P('Figure 1 shows the components and the telemetry path. Figures 2 and 3 show the sequence; the numbering is the same in the draw.io, SVG and Mermaid files.'),
  img(IMG + 'arch.png', 10.2), CAP('Figure 1 - Target architecture (SVG and editable draw.io source delivered in diagrams/).')]);
const seq1 = diagSec('4.1 Sequence diagram (1/2) - request and backend call', [img(IMG + 'seq_p1.png', 10.2), CAP('Figure 2 - Phases 1 and 2: request and backend call.')]);
const seq2 = diagSec('4.2 Sequence diagram (2/2) - export and visualisation', [img(IMG + 'seq_p2.png', 10.2), CAP('Figure 3 - Phases 3 to 5: prepare and single export call in the response flow, response to the client, batch, Tempo and Grafana.')]);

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
