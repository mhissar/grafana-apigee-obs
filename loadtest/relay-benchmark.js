/* Relay benchmark: N syslog lines over C TCP connections -> relay -> real collector (nop exporter).
 * Usage: OTELCOL_BIN=/path/otelcol node loadtest/relay-benchmark.js [lines=200000] [connections=8] */
const net = require("net"), cp = require("child_process"), fs = require("fs"), path = require("path");
const N = +(process.argv[2] || 200000), C = +(process.argv[3] || 8);
const line = fs.readFileSync(path.join(__dirname, "span-payload.min.json"), "utf8").trim() + "\n";
const col = cp.spawn(process.env.OTELCOL_BIN, ["--config", path.join(__dirname, "..", "config", "otel-collector-loadtest.yaml")], { stdio: "ignore" });
const relay = cp.spawn(process.execPath, [path.join(__dirname, "..", "relay", "syslog-otlp-relay.js")], { env: Object.assign({}, process.env, { LISTEN_HOST: "127.0.0.1", LISTEN_PORT: "16515", STATS_MS: "250", MAX_QUEUE: "1000000" }), stdio: ["ignore", "pipe", "inherit"] });
let stats = "";
relay.stdout.on("data", d => { const m = String(d).match(/stats (\{.*\})/g); if (m) stats = m[m.length - 1].slice(6); });
(async () => {
  await new Promise(r => setTimeout(r, 2500));
  const t0 = Date.now(); let done = 0;
  await Promise.all(Array.from({ length: C }, () => new Promise(res => {
    const s = net.connect(16515, "127.0.0.1"); let left = N / C;
    const pump = () => { let ok = true; while (left > 0 && ok) { ok = s.write(line); left--; } if (left > 0) s.once("drain", pump); else s.end(res); };
    s.on("connect", pump);
  })));
  const tSend = (Date.now() - t0) / 1000;
  while (!/"queue":0,"inflight":0/.test(stats) || !stats.includes(`"received":${N}`)) await new Promise(r => setTimeout(r, 100));
  const tAll = (Date.now() - t0) / 1000;
  const rss = +cp.execSync(`ps -o rss= -p ${relay.pid}`).toString() / 1024;
  console.log(`lines ${N}, connections ${C}, send time ${tSend.toFixed(2)} s => ${(N / tSend).toFixed(0)} lines/s accepted by the relay, relay RSS ${rss.toFixed(0)} MiB; all spans forwarded after ${tAll.toFixed(2)} s => ${(N / tAll).toFixed(0)} spans/s end to end`);
  console.log("relay counters: " + stats);
  col.kill(); relay.kill();
})();
