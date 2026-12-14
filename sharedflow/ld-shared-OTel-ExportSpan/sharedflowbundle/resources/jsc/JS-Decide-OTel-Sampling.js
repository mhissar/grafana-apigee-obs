/**
 * JS-Decide-OTel-Sampling
 *
 * Purpose : decide whether the Apigee span is exported. This is the ONLY logic that needs JavaScript.
 *           Everything else (parsing, ids, escaping, JSON payload, HTTP call) uses native policies.
 *
 * Input   : otel.in.trace.id / otel.in.parent.id / otel.in.flags    (set by EV-Extract-TraceParent)
 *           flow.traceparent.source                                  (set by ld-shared-W3C-TraceContext)
 *           proxy.pathsuffix                                         (Apigee)
 *           propertyset.otel-config.sample.ratio / exclude.paths     (environment PropertySet)
 * Output  : otel.span.sampled     "true" or "false"  (the following steps run only when "true")
 *           otel.span.skip.reason why the span is not exported (debug, readable in a Trace session)
 *
 * Silent fail : the default answer is "false" and every exception is caught, so this script can
 *               never fail the API call.
 */
(function () {
  // W3C trace-context field formats. All three are lowercase hexadecimal strings:
  var TRACE_ID_FORMAT  = /^[0-9a-f]{32}$/;   // trace-id : exactly 32 hex characters (128 bit)
  var PARENT_ID_FORMAT = /^[0-9a-f]{16}$/;   // parent-id: exactly 16 hex characters (64 bit)
  var FLAGS_FORMAT     = /^[0-9a-f]{2}$/;    // flags    : exactly 2 hex characters (8 bit)
  var ONLY_ZEROS       = /^0+$/;             // W3C: an id made only of zeros is invalid

  function read(name, fallback) {
    var v = context.getVariable(name);
    return (v === null || v === undefined || v === "") ? fallback : String(v);
  }
  function skip(reason) {
    context.setVariable("otel.span.sampled", "false");
    context.setVariable("otel.span.skip.reason", reason);
  }

  // Default: not exported
  skip("not-evaluated");

  try {
    var traceId  = read("otel.in.trace.id", "");
    var parentId = read("otel.in.parent.id", "");
    var flags    = read("otel.in.flags", "");

    // 1. The traceparent must be valid (EV-Extract-TraceParent only splits it, it does not check the format)
    if (!TRACE_ID_FORMAT.test(traceId) || !PARENT_ID_FORMAT.test(parentId) || !FLAGS_FORMAT.test(flags) ||
        ONLY_ZEROS.test(traceId) || ONLY_ZEROS.test(parentId)) {
      skip("invalid-traceparent");
      return;
    }

    // 2. Excluded paths (health checks...). Exact comparison with the PropertySet list "/healthz,/health,/ping"
    var pathSuffix = read("proxy.pathsuffix", "");
    var excluded = read("propertyset.otel-config.exclude.paths", "").split(",");
    for (var i = 0; i < excluded.length; i++) {
      if (pathSuffix !== "" && excluded[i].trim() === pathSuffix) {
        skip("excluded-path");
        return;
      }
    }

    // 3. Sampling
    var sampled;
    if (read("flow.traceparent.source", "client-propagated") === "apigee-generated") {
      // Apigee owns the trace: head sampling by ratio (1.0 = everything, 0 = nothing).
      var ratio = parseFloat(read("propertyset.otel-config.sample.ratio", "1.0"));
      if (isNaN(ratio)) { ratio = 1; }
      // Deterministic: the same trace id always gives the same answer. The last 8 hex digits of the
      // trace id are read as a number and divided by 0xFFFFFFFF (4294967295) to obtain a value
      // between 0 and 1, which is compared with the ratio.
      var bucket = parseInt(traceId.substring(24), 16) / 4294967295;
      sampled = (ratio >= 1) || (ratio > 0 && bucket < ratio);
    } else {
      // The caller owns the trace: follow its decision. The lowest bit of the flags is the "sampled" bit.
      sampled = ((parseInt(flags, 16) % 2) === 1);
    }

    context.setVariable("otel.span.sampled", sampled ? "true" : "false");
    context.setVariable("otel.span.skip.reason", sampled ? "" : "not-sampled");
  } catch (e) {
    skip("js-error");
  }
})();
