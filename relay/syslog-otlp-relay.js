#!/usr/bin/env node
/* syslog-to-OTLP relay (reference implementation, Node.js >= 18, no dependency)
 *
 * Why: the Apigee MessageLogging policy can only write to syslog or Cloud Logging, it cannot POST OTLP/HTTP.
 * The shared flow writes ONE line of OTLP/JSON per span on a syslog TCP (TLS) connection; this relay
 * extracts the JSON, batches the spans and forwards them to the OpenTelemetry collector (/v1/traces).
 *
 * Silent-fail design: the relay never answers Apigee, never blocks the socket (bounded in-memory queue,
 * oldest spans dropped first) and never throws. Collector errors only increment counters.
 *
 * Environment:
 *   LISTEN_HOST (0.0.0.0)  LISTEN_PORT (6514)  TLS_CERT / TLS_KEY (PEM paths; plain TCP when unset)
 *   OTLP_URL (http://127.0.0.1:4318/v1/traces)  BATCH_SIZE (200)  FLUSH_MS (200)  MAX_QUEUE (50000)
 *   MAX_INFLIGHT (4)  POST_TIMEOUT_MS (2000)  MAX_LINE_BYTES (65536)  STATS_MS (10000, 0 = off)
 */
"use strict";
const net = require("net"), tls = require("tls"), http = require("http"), https = require("https"), fs = require("fs");
const env = (k, d) => (process.env[k] !== undefined && process.env[k] !== "" ? process.env[k] : d);
const cfg = {
  host: env("LISTEN_HOST", "0.0.0.0"), port: +env("LISTEN_PORT", 6514),
  url: new URL(env("OTLP_URL", "http://127.0.0.1:4318/v1/traces")),
  batch: +env("BATCH_SIZE", 200), flushMs: +env("FLUSH_MS", 200), maxQueue: +env("MAX_QUEUE", 50000),
  maxInflight: +env("MAX_INFLIGHT", 4), timeoutMs: +env("POST_TIMEOUT_MS", 2000),
  maxLine: +env("MAX_LINE_BYTES", 65536), statsMs: +env("STATS_MS", 10000),
};
const stats = { received: 0, invalid: 0, dropped_queue: 0, sent_spans: 0, post_ok: 0, post_failed: 0 };
const agent = new (cfg.url.protocol === "https:" ? https : http).Agent({ keepAlive: true, maxSockets: cfg.maxInflight });
let queue = [], inflight = 0, timer = null;

/** RFC 5424 / 3164 prefix tolerant: keep everything from the first "{" to the last "}" */
const HEAD = '{"resourceSpans":[';
function extract(line) {            // returns the array elements as raw JSON text (no re-serialisation)
  const a = line.indexOf("{"), b = line.lastIndexOf("}");
  if (a < 0 || b < a) return null;
  const s = line.slice(a, b + 1);
  try {
    const j = JSON.parse(s);                                   // validation: never forward garbage
    if (!Array.isArray(j.resourceSpans) || !j.resourceSpans.length) return null;
    return s.startsWith(HEAD) && s.endsWith("]}") ? [s.slice(HEAD.length, -2)] : j.resourceSpans.map(r => JSON.stringify(r));
  } catch (e) { return null; }
}
function enqueue(line) {
  const rs = extract(line);
  if (!rs) { stats.invalid++; return; }
  stats.received++;
  for (const r of rs) {
    if (queue.length >= cfg.maxQueue) { queue.shift(); stats.dropped_queue++; }
    queue.push(r);
  }
  if (queue.length >= cfg.batch) flush(); else if (!timer) timer = setTimeout(flush, cfg.flushMs);
}
function flush() {
  if (timer) { clearTimeout(timer); timer = null; }
  while (queue.length && inflight < cfg.maxInflight) {
    const part = queue.splice(0, cfg.batch);
    const body = Buffer.from(HEAD + part.join(",") + "]}");
    inflight++;
    const req = (cfg.url.protocol === "https:" ? https : http).request(cfg.url, {
      method: "POST", agent, timeout: cfg.timeoutMs, headers: { "Content-Type": "application/json", "Content-Length": body.length },
    }, res => {
      res.resume();
      res.on("end", () => { inflight--; if (res.statusCode >= 200 && res.statusCode < 300) { stats.post_ok++; stats.sent_spans += part.length; } else stats.post_failed++; flush(); });
    });
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", () => { inflight--; stats.post_failed++; setTimeout(flush, 50); });
    req.end(body);
  }
  if (queue.length && !timer) timer = setTimeout(flush, cfg.flushMs);
}
function onConnection(sock) {
  let buf = "";
  sock.setEncoding("utf8");
  sock.on("data", chunk => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); if (l.length) enqueue(l); }
    if (buf.length > cfg.maxLine) { stats.invalid++; buf = ""; }   // runaway line without newline
  });
  sock.on("end", () => { if (buf.trim().length) enqueue(buf); });
  sock.on("error", () => {});
}
const server = process.env.TLS_CERT
  ? tls.createServer({ cert: fs.readFileSync(process.env.TLS_CERT), key: fs.readFileSync(process.env.TLS_KEY) }, onConnection)
  : net.createServer(onConnection);
server.on("error", e => { console.error("relay server error", e.message); });
server.on("tlsClientError", () => {});
server.listen(cfg.port, cfg.host, () => console.log(`relay listening on ${cfg.host}:${server.address().port} -> ${cfg.url.href} (${process.env.TLS_CERT ? "TLS" : "plain TCP"})`));
if (cfg.statsMs > 0) setInterval(() => console.log("stats " + JSON.stringify(Object.assign({ queue: queue.length, inflight }, stats))), cfg.statsMs).unref();
process.on("uncaughtException", e => console.error("uncaught (ignored)", e.message));
module.exports = { stats };
