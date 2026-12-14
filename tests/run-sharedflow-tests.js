/* Offline test harness for ld-shared-OTel-ExportSpan
 * Replays the shared flow like Apigee would, policy by policy, from the files of the bundle:
 *   - step conditions of sharedflows/default.xml (equalities and comparisons joined by "and")
 *   - ExtractVariables  : header pattern "00-{trace.id}-{parent.id}-{flags}"
 *   - Javascript        : runs the real script with a mocked `context`
 *   - AssignMessage     : AssignVariable templates ({var}, escapeJSON(), substring(), createUuid())
 *                         and the OTLP JSON payload ("@var#" delimiters)
 *   - ServiceCallout    : records the request instead of sending it
 * Then POSTs the payloads to a REAL OpenTelemetry Collector (OTLP/HTTP) when OTELCOL_BIN is set.
 * The message template functions are modelled from the Apigee documentation; escapeJSON is modelled as
 * a full JSON string escape (to be confirmed on Apigee, pilot test T14).
 * Usage: OTELCOL_BIN=/path/otelcol node tests/run-sharedflow-tests.js
 */
const fs = require("fs"), path = require("path"), vm = require("vm"), cp = require("child_process"), crypto = require("crypto");
const SF = path.join(__dirname, "..", "sharedflow", "ld-shared-OTel-ExportSpan", "sharedflowbundle");
const read = p => fs.readFileSync(path.join(SF, p), "utf8");
const defaultXml = read("sharedflows/default.xml").replace(/<!--[\s\S]*?-->/g, "");
const policyXml = n => read("policies/" + n + ".xml").replace(/<!--[\s\S]*?-->/g, "");
const jsSrc = read("resources/jsc/JS-Decide-OTel-Sampling.js");

function steps() {
  const out = []; const re = /<Step>\s*<Name>([^<]+)<\/Name>\s*(?:<Condition>([^<]*)<\/Condition>)?\s*<\/Step>/g; let m;
  while ((m = re.exec(defaultXml))) out.push({ name: m[1], cond: (m[2] || "").replace(/&lt;/g, "<").replace(/&gt;/g, ">") });
  return out;
}
function evalCond(cond, vars) {          // supports: = != LesserThan GreaterThanOrEquals, joined by "and"
  if (!cond) return true;
  return cond.split(/\band\b/).every(part => {
    const m = /\(?\s*([\w.\-]+)\s+(=|!=|LesserThan|GreaterThanOrEquals)\s+(\"?)([^\")]*)\3\s*\)?/.exec(part.trim());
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
// ---- message template: {var}  {escapeJSON(var)}  {substring(var,from,to)}  {createUuid()} -------------
function template(tpl, vars) {
  const val = n => (vars.has(n) && vars.get(n) !== null ? String(vars.get(n)) : "");
  return tpl.replace(/\{([^{}]+)\}/g, (_, expr) => {
    let m;
    if ((m = /^escapeJSON\(([\w.\-]+)\)$/.exec(expr))) { const j = JSON.stringify(val(m[1])); return j.substring(1, j.length - 1); }
    if ((m = /^substring\(([\w.\-]+),(\d+),(\d+)\)$/.exec(expr))) return val(m[1]).substring(+m[2], +m[3]);
    if (expr === "createUuid()") return crypto.randomUUID();
    if (/^[\w.\-]+$/.test(expr)) return val(expr);
    throw new Error("unsupported template expression: " + expr);
  });
}
function runPolicy(name, vars, sent) {
  const x = policyXml(name);
  if (/<ExtractVariables/.test(x)) {
    const prefix = /<VariablePrefix>([^<]+)</.exec(x)[1], header = /<Header name="([^"]+)"/.exec(x)[1];
    const pat = /<Pattern[^>]*>([^<]+)</.exec(x)[1], hv = vars.get("request.header." + header);
    const names = []; const rx = new RegExp("^" + pat.replace(/\{([^}]+)\}/g, (_, n) => { names.push(n); return "([^-]+)"; }) + "$", "i");
    const m = hv ? rx.exec(hv) : null; if (m) names.forEach((n, i) => vars.set(prefix + "." + n, m[i + 1]));
  } else if (/<Javascript/.test(x)) {
    const ctx = { getVariable: n => (vars.has(n) ? vars.get(n) : null), setVariable: (n, v) => vars.set(n, v) };
    vm.runInNewContext(jsSrc, { context: ctx, JSON, Math, parseInt, parseFloat, isNaN, String, Number });
  } else if (/<AssignMessage/.test(x)) {
    const re = /<AssignVariable>\s*<Name>([^<]+)<\/Name>\s*(?:<Template>([^<]*)<\/Template>|<Value>([^<]*)<\/Value>)\s*<\/AssignVariable>/g; let m;
    while ((m = re.exec(x))) vars.set(m[1], m[2] !== undefined ? template(m[2], vars) : m[3]);
    const p = /<Payload[^>]*>([\s\S]*?)<\/Payload>/.exec(x);
    if (p) vars.set(/type="request">([^<]+)</.exec(x)[1] + ".payload", p[1].replace(/@([\w.]+)#/g, (_, n) => (vars.has(n) && vars.get(n) !== null ? String(vars.get(n)) : "")));
  } else if (/<ServiceCallout/.test(x)) {
    const rv = /<Request variable="([^"]+)"/.exec(x)[1];
    sent.push({ policy: name, payload: vars.get(rv + ".payload"), server: /<Server name="([^"]+)"/.exec(x)[1], path: /<Path>([^<]+)</.exec(x)[1], timeout: +/<Timeout>(\d+)</.exec(x)[1] });
  } else throw new Error("unknown policy type " + name);
}
/** one call of the shared flow in the TargetEndpoint response flow. Returns {vars, exported:{policy,payload}|null, executed:[names]} */
function transaction(init, post) {
  const vars = new Map(Object.entries(Object.assign({
    "request.verb": "GET", "proxy.basepath": "/lds/v1/contents", "proxy.pathsuffix": "/items/42",
    "request.path": "/lds/v1/contents/items/42", "apiproxy.name": "lds-content-pilot", "apiproxy.revision": "7",
    "messageid": "rrt-0123456789abcdef-c-ew-1234-5678-1", "environment.name": "dev", "organization.name": "fr-apigeex-dev",
    "client.received.start.timestamp": 1765714200123, "system.timestamp": 1765714200173, "response.status.code": 200,
    "propertyset.otel-config.exclude.paths": "/healthz,/health,/ping", "propertyset.otel-config.service.name": "apigee", "propertyset.otel-config.service.namespace": "lds",
    "propertyset.otel-config.deployment.environment": "dev"
  }, init, post || {})));
  for (const [k, v] of [...vars]) if (v === null) vars.delete(k);
  if (vars.has("request.header.traceparent") === false && init["request.header.traceparent"] !== undefined) vars.set("request.header.traceparent", init["request.header.traceparent"]);
  const sent = [], executed = [];
  for (const s of steps()) if (evalCond(s.cond, vars)) { executed.push(s.name); runPolicy(s.name, vars, sent); }
  return { vars, exported: sent[0] || null, sent, executed };
}

let pass = 0, fail = 0; const sent = [];
function ok(c, msg) { if (c) { pass++; console.log("  PASS", msg); } else { fail++; console.log("  FAIL", msg); } }
const T1 = "4bf92f3577b34da6a3ce929d0e0e4736", P1 = "00f067aa0ba902b7";
const tp = (f) => `00-${T1}-${P1}-${f}`;
const span = r => JSON.parse(r.exported.payload).resourceSpans[0].scopeSpans[0].spans[0];
const attr = (s, k) => { const a = s.attributes.find(x => x.key === k); return a && (a.value.stringValue !== undefined ? a.value.stringValue : a.value.intValue); };

console.log("S1  apigee-generated root span (ticket case)");
let r = transaction({ "request.header.traceparent": tp("01"), "flow.traceparent.source": "apigee-generated" });
ok(r.exported && r.exported.policy === "SC-Export-OTel-Span" && !r.executed.includes("AM-Set-OTel-Status-Error"), "single ServiceCallout, no error status step for 200");
let s = span(r); sent.push(r.exported.payload);
ok(s.traceId === T1 && s.spanId === P1 && s.parentSpanId === "", "spanId = parent-id of forwarded traceparent, no parent (root)");
ok(r.vars.get("request.header.traceparent") === tp("01"), "traceparent untouched");
ok(s.startTimeUnixNano === "1765714200123000000" && s.endTimeUnixNano === "1765714200173000000", "start/end in nanoseconds (ms + 000000)");
ok(s.kind === 2 && s.name === "GET /lds/v1/contents" && attr(s, "http.response.status_code") === "200", "kind SERVER, low-cardinality name, status code");
ok(s.status.code === 0, "span status unset (0) for 2xx");

console.log("S2  client-propagated, sampled -> new child span, traceparent untouched");
r = transaction({ "request.header.traceparent": tp("01"), "flow.traceparent.source": "client-propagated" });
s = span(r); sent.push(r.exported.payload);
const out = r.vars.get("request.header.traceparent");
ok(s.parentSpanId === P1 && s.spanId !== P1 && /^[0-9a-f]{16}$/.test(s.spanId), "new spanId, parent = caller span");
ok(out === tp("01"), "traceparent not rewritten (backend spans stay children of the caller span)");

console.log("S3  client-propagated, not sampled by caller (flags 00) -> nothing exported");
r = transaction({ "request.header.traceparent": tp("00"), "flow.traceparent.source": "client-propagated" });
ok(r.exported === null && r.vars.get("otel.span.skip.reason") === "not-sampled", "no export, reason=not-sampled");

console.log("S4  apigee-generated, ratio 0 -> no export");
r = transaction({ "request.header.traceparent": tp("01"), "flow.traceparent.source": "apigee-generated", "propertyset.otel-config.sample.ratio": "0" });
ok(r.exported === null && r.vars.get("otel.span.skip.reason") === "not-sampled", "not sampled, nothing exported");

console.log("S5  excluded path / S6 invalid traceparent / S11 kill switch");
r = transaction({ "request.header.traceparent": tp("01"), "flow.traceparent.source": "apigee-generated", "proxy.pathsuffix": "/healthz" });
ok(r.exported === null && r.vars.get("otel.span.skip.reason") === "excluded-path", "health check skipped");
r = transaction({ "request.header.traceparent": "garbage", "flow.traceparent.source": "apigee-generated" });
ok(r.exported === null && r.vars.get("otel.span.skip.reason") === "invalid-traceparent", "invalid traceparent skipped");
r = transaction({ "request.header.traceparent": `00-${"0".repeat(32)}-${P1}-01`, "flow.traceparent.source": "apigee-generated" });
ok(r.exported === null, "all-zero trace-id rejected (W3C)");
r = transaction({ "request.header.traceparent": tp("01"), "flow.traceparent.source": "apigee-generated", "propertyset.otel-config.enabled": "false" });
ok(r.exported === null && r.executed.length === 0, "kill switch: no policy executed (EV and JS skipped)");

console.log("S7  JSON injection / escaping");
r = transaction({ "request.header.traceparent": tp("01"), "flow.traceparent.source": "apigee-generated",
  "request.path": '/a"b\\c\n"}]}, {"x":"é\u2028' + "x".repeat(400), "request.verb": 'GE"T' });
let parsed; try { parsed = JSON.parse(r.exported.payload); } catch (e) { parsed = null; }
ok(parsed !== null, "payload still valid JSON with hostile path");
ok(parsed && attr(parsed.resourceSpans[0].scopeSpans[0].spans[0], "url.path").includes('"}]}, {"x"'), "hostile path preserved as data");
sent.push(r.exported.payload);

console.log("S9  status handling in the target response flow");
let base = { "request.header.traceparent": tp("01"), "flow.traceparent.source": "apigee-generated" };
r = transaction(base, { "response.status.code": 404 });
ok(r.exported && span(r).status.code === 0, "404 -> status unset (server span, not an error)");
r = transaction(base, { "response.status.code": 503 });
s = span(r); sent.push(r.exported.payload);
ok(s.status.code === 2 && s.status.message === "HTTP 503" && r.executed.includes("AM-Set-OTel-Status-Error"), "503 -> status code 2, message HTTP 503");
console.log("S10 sampling ratio 0.1 over 20000 random trace ids");
{
  let n = 0; const hex = k => Array.from({ length: k }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  for (let i = 0; i < 20000; i++) {
    const vars = new Map(Object.entries({ "request.header.traceparent": `00-${hex(32)}-${hex(16)}-01`, "flow.traceparent.source": "apigee-generated", "propertyset.otel-config.sample.ratio": "0.1" }));
    runPolicy("EV-Extract-TraceParent", vars, []); runPolicy("JS-Decide-OTel-Sampling", vars, []); if (vars.get("otel.span.sampled") === "true") n++;
  }
  ok(Math.abs(n / 20000 - 0.1) < 0.01, `observed ratio ${(n / 20000).toFixed(4)} (expected 0.1 +/- 0.01)`);
}

console.log("S13 payload accepted by a real OpenTelemetry Collector");
(async () => {
  const bin = process.env.OTELCOL_BIN;
  if (!bin) { console.log("  SKIP (OTELCOL_BIN not set)"); return; }
  const logf = fs.openSync("/tmp/otelcol-test.log", "w");
  const proc = cp.spawn(bin, ["--config", path.join(__dirname, "..", "config", "otel-collector-local-test.yaml")], { stdio: ["ignore", logf, logf] });
  await new Promise(res => setTimeout(res, 2500));
  try {
    for (const p of sent) {
      const resp = await fetch("http://127.0.0.1:4318/v1/traces", { method: "POST", headers: { "Content-Type": "application/json" }, body: p });
      ok(resp.status === 200, `collector HTTP ${resp.status} for payload (${p.length} bytes)`);
    }
    await new Promise(res => setTimeout(res, 800));
    const log = fs.readFileSync("/tmp/otelcol-test.log", "utf8");
    ok(/Trace ID\s+: 4bf92f3577b34da6a3ce929d0e0e4736/.test(log) && /Parent ID\s+:\s*\n/.test(log), "collector decoded the root span (empty parent id)");
    ok(/-> http.response.status_code: Int\(503\)/.test(log) && /Status code\s+: Error/.test(log), "collector decoded ERROR span with int attribute");
    ok(/-> service.name: Str\(apigee\)/.test(log) && /-> deployment.environment: Str\(dev\)/.test(log), "resource attributes decoded");
  } finally { proc.kill(); }
  console.log("S16 single call to the collector, target flow only");
  { const r1 = transaction({ "request.header.traceparent": tp("01"), "flow.traceparent.source": "apigee-generated" }, { "response.status.code": 503 });
    ok(r1.sent.length === 1 && r1.executed.filter(n => n.startsWith("SC-")).length === 1, "exactly one ServiceCallout executed per call");
    ok(steps().every(x => !/[()]\s*or\s*[()]|regex|Matches|not\s*\(/i.test(x.cond)), "conditions: simple equalities only"); }
  ok(!/PostClientFlow/.test(fs.readFileSync(path.join(SF, "sharedflows/default.xml"), "utf8").replace(/<!--[\s\S]*?-->/g, "")), "no PostClientFlow condition in the shared flow");
})().then(() => { console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); });
