/* Offline test harness for sf-OTel-ExportSpan
 * - runs JS-Prepare-OTel-Span.js with a mocked Apigee `context`
 * - evaluates the sharedflow step conditions (default.xml) like Apigee would
 * - expands the MessageLogging message template ("{var}") and validates the single-line JSON
 * - checks the silent-fail properties of every policy
 * - sends the lines over TCP to the syslog-to-OTLP relay, which forwards them to a REAL OpenTelemetry
 *   Collector (OTLP/HTTP) when OTELCOL_BIN is set
 * Usage: OTELCOL_BIN=/path/otelcol node tests/run-sharedflow-tests.js
 */
const fs = require("fs"), path = require("path"), vm = require("vm"), cp = require("child_process");
const SF = path.join(__dirname, "..", "sharedflow", "sf-OTel-ExportSpan", "sharedflowbundle");
const jsSrc = fs.readFileSync(path.join(SF, "resources/jsc/JS-Prepare-OTel-Span.js"), "utf8");
const defaultXml = fs.readFileSync(path.join(SF, "sharedflows/default.xml"), "utf8");
const policyXml = n => fs.readFileSync(path.join(SF, "policies", n + ".xml"), "utf8");

function steps() {
  const out = []; const re = /<Step>\s*<Name>([^<]+)<\/Name>\s*<Condition>([^<]+)<\/Condition>\s*<\/Step>/g; let m;
  while ((m = re.exec(defaultXml))) out.push({ name: m[1], cond: m[2].replace(/&lt;/g, "<").replace(/&gt;/g, ">") });
  return out;
}
function evalCond(cond, vars) {          // supports: = != LesserThan GreaterThanOrEquals, joined by "and"
  return cond.split(/\band\b/).every(part => {
    const m = /\(?\s*([\w.\-]+)\s+(=|!=|LesserThan|GreaterThanOrEquals)\s+("?)([^")]*)\3\s*\)?/.exec(part.trim());
    if (!m) throw new Error("unsupported condition: " + part);
    const v = vars.has(m[1]) ? vars.get(m[1]) : null, rhs = m[4];
    switch (m[2]) {
      case "=": return v !== null && String(v) === rhs;
      case "!=": return v === null || String(v) !== rhs;
      case "LesserThan": return v !== null && Number(v) < Number(rhs);
      case "GreaterThanOrEquals": return v !== null && Number(v) >= Number(rhs);
    }
  });
}
function runPrepare(vars) {
  const ctx = { getVariable: n => (vars.has(n) ? vars.get(n) : null), setVariable: (n, v) => vars.set(n, v) };
  vm.runInNewContext(jsSrc, { context: ctx, JSON, Math, parseInt, parseFloat, isNaN, String, Number });
}
function expandPayload(policy, vars) {      // Apigee message template: {variable}; unresolved -> empty string
  const m = /<Message(?:\s[^>]*)?>([\s\S]*?)<\/Message>/.exec(policyXml(policy));
  return m[1].replace(/\{([A-Za-z_][\w.\-]*)\}/g, (_, n) => (vars.has(n) && vars.get(n) !== null ? String(vars.get(n)) : ""));
}
/** simulate one transaction: request phase (prepare) then PostClientFlow (export). Returns {vars, exported:{policy,payload}|null} */
function transaction(init, post) {
  const vars = new Map(Object.entries(Object.assign({
    "request.verb": "GET", "proxy.basepath": "/example/v1/contents", "proxy.pathsuffix": "/items/42",
    "request.path": "/example/v1/contents/items/42", "apiproxy.name": "example-content-pilot", "apiproxy.revision": "7",
    "messageid": "rrt-0123456789abcdef-c-ew-1234-5678-1", "environment.name": "dev", "organization.name": "my-apigee-org",
    "client.received.start.timestamp": 1765714200123, "current.flow.name": "PreFlow",
    "propertyset.otel-config.service.namespace": "example", "propertyset.otel-config.deployment.environment": "dev"
  }, init)));
  for (const s of steps()) if (evalCond(s.cond, vars) && s.name === "JS-Prepare-OTel-Span") runPrepare(vars);
  vars.set("current.flow.name", "PostClientFlow");
  vars.set("client.sent.end.timestamp", 1765714200173);
  for (const [k, v] of Object.entries(Object.assign({ "response.status.code": 200 }, post || {}))) v === null ? vars.delete(k) : vars.set(k, v);
  let exported = null;
  for (const s of steps()) if (s.name.startsWith("ML-") && evalCond(s.cond, vars)) exported = { policy: s.name, payload: expandPayload(s.name, vars) };
  return { vars, exported };
}

let pass = 0, fail = 0; const sent = [];
function ok(c, msg) { if (c) { pass++; console.log("  PASS", msg); } else { fail++; console.log("  FAIL", msg); } }
const T1 = "4bf92f3577b34da6a3ce929d0e0e4736", P1 = "00f067aa0ba902b7";
const tp = (f) => `00-${T1}-${P1}-${f}`;
const span = r => JSON.parse(r.exported.payload).resourceSpans[0].scopeSpans[0].spans[0];
const attr = (s, k) => { const a = s.attributes.find(x => x.key === k); return a && (a.value.stringValue !== undefined ? a.value.stringValue : a.value.intValue); };

console.log("S1  apigee-generated root span (ticket case)");
let r = transaction({ "request.header.traceparent": tp("01"), "flow.traceparent.source": "apigee-generated" });
ok(r.exported && r.exported.policy === "ML-Export-OTel-Span-Ok", "OK variant selected for 200");
let s = span(r); sent.push(r.exported.payload);
ok(s.traceId === T1 && s.spanId === P1 && s.parentSpanId === "", "spanId = parent-id of forwarded traceparent, no parent (root)");
ok(r.vars.get("request.header.traceparent") === tp("01"), "traceparent untouched");
ok(s.startTimeUnixNano === "1765714200123000000" && s.endTimeUnixNano === "1765714200173000000", "start/end in nanoseconds (ms + 000000)");
ok(s.kind === 2 && s.name === "GET /example/v1/contents" && attr(s, "http.response.status_code") === "200", "kind SERVER, low-cardinality name, status code");
ok(!s.status, "no span status for 2xx");

console.log("S2  client-propagated, sampled -> new child span + traceparent rewrite");
r = transaction({ "request.header.traceparent": tp("01"), "flow.traceparent.source": "client-propagated" });
s = span(r); sent.push(r.exported.payload);
const out = r.vars.get("request.header.traceparent");
ok(s.parentSpanId === P1 && s.spanId !== P1 && /^[0-9a-f]{16}$/.test(s.spanId), "new spanId, parent = caller span");
ok(out === `00-${T1}-${s.spanId}-01`, "outbound traceparent carries the Apigee span id");

console.log("S3  client-propagated, not sampled by caller (flags 00) -> nothing exported");
r = transaction({ "request.header.traceparent": tp("00"), "flow.traceparent.source": "client-propagated" });
ok(r.exported === null && r.vars.get("otel.span.skip.reason") === "not-sampled", "no export, reason=not-sampled");

console.log("S4  apigee-generated, ratio 0 -> flags rewritten to 00, no export");
r = transaction({ "request.header.traceparent": tp("01"), "flow.traceparent.source": "apigee-generated", "propertyset.otel-config.sample.ratio": "0" });
ok(r.exported === null && r.vars.get("request.header.traceparent") === tp("00"), "not sampled and downstream told (flags 00)");

console.log("S5  excluded path / S6 invalid traceparent / S11 kill switch");
r = transaction({ "request.header.traceparent": tp("01"), "flow.traceparent.source": "apigee-generated", "proxy.pathsuffix": "/healthz" });
ok(r.exported === null && r.vars.get("otel.span.skip.reason") === "excluded-path", "health check skipped");
r = transaction({ "request.header.traceparent": "garbage", "flow.traceparent.source": "apigee-generated" });
ok(r.exported === null && r.vars.get("otel.span.skip.reason") === "invalid-traceparent", "invalid traceparent skipped");
r = transaction({ "request.header.traceparent": `00-${"0".repeat(32)}-${P1}-01`, "flow.traceparent.source": "apigee-generated" });
ok(r.exported === null, "all-zero trace-id rejected (W3C)");
r = transaction({ "request.header.traceparent": tp("01"), "flow.traceparent.source": "apigee-generated", "propertyset.otel-config.enabled": "false" });
ok(r.exported === null && r.vars.get("otel.span.skip.reason") === "disabled", "kill switch");

console.log("S7  JSON injection / escaping");
r = transaction({ "request.header.traceparent": tp("01"), "flow.traceparent.source": "apigee-generated",
  "request.path": '/a"b\\c\n"}]}, {"x":"é\u2028' + "x".repeat(400), "request.verb": 'GE"T' });
let parsed; try { parsed = JSON.parse(r.exported.payload); } catch (e) { parsed = null; }
ok(parsed !== null, "payload still valid JSON with hostile path");
ok(parsed && attr(parsed.resourceSpans[0].scopeSpans[0].spans[0], "url.path").length <= 256, "attribute length capped at 256");
sent.push(r.exported.payload);

console.log("S8  extra attributes");
r = transaction({ "request.header.traceparent": tp("01"), "flow.traceparent.source": "apigee-generated",
  "propertyset.otel-config.extra.attributes": "enduser.app|developer.app.name, client.address|client.ip,missing|nope.var",
  "developer.app.name": "my-app", "client.ip": "203.0.113.9" });
s = span(r); sent.push(r.exported.payload);
ok(attr(s, "enduser.app") === "my-app" && attr(s, "client.address") === "203.0.113.9" && !attr(s, "missing"), "extra attributes added, unresolved ones omitted");

console.log("S9  status handling in PostClientFlow");
let base = { "request.header.traceparent": tp("01"), "flow.traceparent.source": "apigee-generated" };
r = transaction(base, { "response.status.code": 404 });
ok(r.exported.policy === "ML-Export-OTel-Span-Ok" && !span(r).status, "404 -> OK variant (server span, not an error)");
r = transaction(base, { "response.status.code": 503 });
s = span(r); sent.push(r.exported.payload);
ok(r.exported.policy === "ML-Export-OTel-Span-Error" && s.status.code === 2 && attr(s, "error.type") === "503", "503 -> ERROR variant, status code 2");
r = transaction(base, { "response.status.code": null });
ok(r.exported === null, "no response.status.code -> nothing sent (no invalid int64)");

console.log("S12 idempotence (flow hook + proxy both calling the shared flow)");
{
  const vars = new Map(Object.entries({ "current.flow.name": "PreFlow", "request.header.traceparent": tp("01"), "flow.traceparent.source": "client-propagated", "client.received.start.timestamp": 1 }));
  runPrepare(vars); const id1 = vars.get("otel.span.id");
  const call2 = steps().filter(x => x.name === "JS-Prepare-OTel-Span" && evalCond(x.cond, vars));
  ok(call2.length === 0 && vars.get("otel.span.id") === id1, "second call is a no-op");
}

console.log("S10 sampling ratio 0.1 over 20000 random trace ids");
{
  let n = 0; const hex = k => Array.from({ length: k }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  for (let i = 0; i < 20000; i++) {
    const vars = new Map(Object.entries({ "current.flow.name": "PreFlow", "request.header.traceparent": `00-${hex(32)}-${hex(16)}-01`, "flow.traceparent.source": "apigee-generated", "propertyset.otel-config.sample.ratio": "0.1", "client.received.start.timestamp": 1 }));
    runPrepare(vars); if (vars.get("otel.span.sampled") === "true") n++;
  }
  ok(Math.abs(n / 20000 - 0.1) < 0.01, `observed ratio ${(n / 20000).toFixed(4)} (expected 0.1 +/- 0.01)`);
}

console.log("S14 silent-fail and format properties of the bundle");
{
  const pols = fs.readdirSync(path.join(SF, "policies")).filter(f => f.endsWith(".xml"));
  ok(pols.every(f => /continueOnError="true"/.test(policyXml(f.replace(".xml", "")))), `continueOnError=true on all ${pols.length} policies`);
  ok(/try\s*\{/.test(jsSrc) && /catch\s*\(/.test(jsSrc), "JavaScript wrapped in try/catch");
  ok(fs.readFileSync(path.join(__dirname, "..", "pilot-proxy-integration", "FC-OTel-ExportSpan.xml"), "utf8").includes('continueOnError="true"'), "FlowCallout continueOnError=true");
  for (const n of ["ML-Export-OTel-Span-Ok", "ML-Export-OTel-Span-Error"]) {
    const x = policyXml(n);
    ok(/<Protocol>TCP<\/Protocol>/.test(x) && /<Enabled>true<\/Enabled>/.test(x) && /<PayloadOnly>true<\/PayloadOnly>/.test(x), `${n}: syslog TCP, TLS, payload only`);
    const m = /<Message(?:\s[^>]*)?>([\s\S]*?)<\/Message>/.exec(x)[1];
    ok(!/[\r\n]/.test(m), `${n}: message template is a single line`);
  }
  ok(sent.every(p => !/[\r\n]/.test(p) && Buffer.byteLength(p) < 8192), `all ${sent.length} expanded payloads are one line and below 8 KB`);
}

console.log("S13 syslog line -> relay -> real OpenTelemetry Collector");
(async () => {
  const bin = process.env.OTELCOL_BIN;
  if (!bin) { console.log("  SKIP (OTELCOL_BIN not set)"); return; }
  const net = require("net");
  const logf = fs.openSync("/tmp/otelcol-test.log", "w");
  const proc = cp.spawn(bin, ["--config", path.join(__dirname, "..", "config", "otel-collector-local-test.yaml")], { stdio: ["ignore", logf, logf] });
  const relayLog = fs.openSync("/tmp/relay-test.log", "w");
  const relay = cp.spawn(process.execPath, [path.join(__dirname, "..", "relay", "syslog-otlp-relay.js")],
    { env: Object.assign({}, process.env, { LISTEN_HOST: "127.0.0.1", LISTEN_PORT: "16514", OTLP_URL: "http://127.0.0.1:4318/v1/traces", STATS_MS: "300", FLUSH_MS: "50" }), stdio: ["ignore", relayLog, relayLog] });
  await new Promise(res => setTimeout(res, 2500));
  try {
    const sock = net.connect(16514, "127.0.0.1");
    await new Promise(res => sock.on("connect", res));
    const hdr = "<14>1 2026-12-14T09:24:39.039+0000 3f1c6e0e-0000-0000-0000-000000000000 Apigee - - - ";
    sent.forEach((p, i) => sock.write((i % 2 ? hdr : "") + p + "\n"));      // raw and RFC5424-prefixed forms
    sock.write("not json at all\n");                                        // must be ignored
    sock.end();
    await new Promise(res => setTimeout(res, 1500));
    const rl = fs.readFileSync("/tmp/relay-test.log", "utf8");
    const last = JSON.parse(rl.trim().split("\n").filter(l => l.startsWith("stats ")).pop().slice(6));
    ok(last.received === sent.length && last.invalid === 1, `relay received ${last.received} of ${sent.length} lines, ignored ${last.invalid} invalid`);
    ok(last.sent_spans === sent.length && last.post_failed === 0, `relay forwarded ${last.sent_spans} spans, ${last.post_failed} failed posts (collector HTTP 2xx)`);
    const log = fs.readFileSync("/tmp/otelcol-test.log", "utf8");
    ok(/Trace ID\s+: 4bf92f3577b34da6a3ce929d0e0e4736/.test(log) && /Parent ID\s+:\s*\n/.test(log), "collector decoded the root span (empty parent id)");
    ok(/-> http.response.status_code: Int\(503\)/.test(log) && /Status code\s+: Error/.test(log), "collector decoded ERROR span with int attribute");
    ok(/-> service.name: Str\(apigee\)/.test(log) && /-> deployment.environment: Str\(dev\)/.test(log), "resource attributes decoded");
  } finally { proc.kill(); }

  console.log("S15 collector down: the relay stays up, accepts lines and only counts failures");
  try {
    const sock = net.connect(16514, "127.0.0.1");
    await new Promise((res, rej) => { sock.on("connect", res); sock.on("error", rej); });
    for (let i = 0; i < 50; i++) sock.write(sent[0] + "\n");
    sock.end();
    await new Promise(res => setTimeout(res, 1500));
    const rl = fs.readFileSync("/tmp/relay-test.log", "utf8");
    const last = JSON.parse(rl.trim().split("\n").filter(l => l.startsWith("stats ")).pop().slice(6));
    ok(relay.exitCode === null && last.post_failed > 0, `relay alive, ${last.post_failed} failed posts counted, no crash`);
  } finally { relay.kill(); }
})().then(() => { console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); });
