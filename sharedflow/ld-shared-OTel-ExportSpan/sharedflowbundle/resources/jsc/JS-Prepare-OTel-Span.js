/**
 * OTel Span - SharedFlow ld-shared-OTel-ExportSpan (phase 1 : PREPARE)
 *
 * Executed in the TargetEndpoint PreFlow (request), AFTER FC-W3C-TraceContext.
 * Never calls the collector: the export is done by SC-Export-OTel-Span-* in the TargetEndpoint response flow.
 *
 * Responsabilites :
 *   1. Lire le traceparent produit par ld-shared-W3C-TraceContext (request.header.traceparent)
 *   2. Decider du span Apigee : spanId, parentSpanId, echantillonnage (sampled)
 *   3. Pre-calculer et echapper (JSON) toutes les valeurs dynamiques utilisees par
 *      SC-Export-OTel-Span-* (template de payload OTLP/HTTP JSON, phase 2 : EXPORT)
 *   4. Ne JAMAIS faire echouer le proxy : en cas d'erreur, otel.span.sampled = "false"
 *
 * Configuration : property set d'environnement "otel-config" (valeurs par defaut ci-dessous).
 *
 * Regles de spanId (cf. ticket LDSCONTSER-1493 : "Apigee doit envoyer le root-span") :
 *   - flow.traceparent.source = "apigee-generated" -> le parent-id (yyyy...) du traceparent
 *     transmis au backend EST le spanId du span Apigee (root span, pas de parentSpanId).
 *   - sinon (client-propagated) -> Apigee cree un NOUVEAU span enfant du span appelant
 *     (parentSpanId = parent-id entrant) et reecrit le traceparent sortant avec ce nouveau
 *     span : evite la collision d'identifiants avec le span du client.
 */
(function () {
  var NS_SUFFIX_LEN = 6;                    // ms -> ns : ajout de 6 zeros (cf. ticket)
  var MAX_ATTR_LEN  = 256;                  // borne la taille du payload
  var TP_REGEX      = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/;
  var ZERO_TRACE    = "00000000000000000000000000000000";
  var ZERO_SPAN     = "0000000000000000";
  var PSET          = "propertyset.otel-config.";

  function getVar(name, dflt) {
    var v = context.getVariable(name);
    return (v === null || v === undefined || v === "") ? dflt : String(v);
  }
  function prop(key, dflt) { return getVar(PSET + key, dflt); }

  // JSON string escaping WITHOUT the surrounding quotes (the template provides them)
  function esc(v) {
    var s = String(v === null || v === undefined ? "" : v);
    if (s.length > MAX_ATTR_LEN) { s = s.substring(0, MAX_ATTR_LEN); }
    var j = JSON.stringify(s);
    return j.substring(1, j.length - 1);
  }
  function setOtel(name, value) { context.setVariable("otel." + name, value); }

  function hex16() {                        // 16 bits aleatoires en hex (4 car.)
    var h = Math.floor(Math.random() * 65536).toString(16);
    while (h.length < 4) { h = "0" + h; }
    return h;
  }
  function newSpanId() {
    var id;
    do { id = hex16() + hex16() + hex16() + hex16(); } while (id === ZERO_SPAN);
    return id;
  }
  // Echantillonnage deterministe par traceId (meme decision pour une meme trace)
  function ratioDecision(traceId, ratio) {
    if (ratio >= 1) { return true; }
    if (ratio <= 0) { return false; }
    var bucket = parseInt(traceId.substring(24), 16) / 4294967295;   // 8 derniers hex
    return bucket < ratio;
  }
  function attrStr(key, value) {
    return '{"key":"' + esc(key) + '","value":{"stringValue":"' + esc(value) + '"}}';
  }

  // --- valeurs par defaut : le span n'est PAS exporte tant qu'on n'a pas tout valide -----
  setOtel("span.prepared", "true");
  setOtel("span.sampled", "false");
  setOtel("span.skip.reason", "");

  try {
    // 0. kill switch
    if (prop("enabled", "true") !== "true") { setOtel("span.skip.reason", "disabled"); return; }

    // 1. exclusions (egalite stricte sur proxy.pathsuffix : health checks, etc.)
    var pathSuffix = getVar("proxy.pathsuffix", "");
    var excluded = prop("exclude.paths", "/healthz,/health,/ping").split(",");
    for (var i = 0; i < excluded.length; i++) {
      if (excluded[i].replace(/^\s+|\s+$/g, "") === pathSuffix && pathSuffix !== "") {
        setOtel("span.skip.reason", "excluded-path"); return;
      }
    }

    // 2. traceparent (produit par ld-shared-W3C-TraceContext)
    var tp = getVar("request.header.traceparent", "").toLowerCase();
    var m = TP_REGEX.exec(tp);
    if (!m || m[1] === ZERO_TRACE || m[2] === ZERO_SPAN) {
      setOtel("span.skip.reason", "invalid-traceparent"); return;
    }
    var traceId = m[1], inParent = m[2], inFlags = m[3];
    var source  = getVar("flow.traceparent.source", "client-propagated");

    // 3. spanId / parentSpanId / sampled
    var spanId, parentSpanId, sampled, outFlags, rewrite;
    if (source === "apigee-generated") {
      var ratio = parseFloat(prop("sample.ratio", "1.0"));
      if (isNaN(ratio)) { ratio = 1; }
      spanId       = inParent;                       // yyyy... => spanId du span Apigee (ticket)
      parentSpanId = "";                             // root span
      sampled      = ratioDecision(traceId, ratio);
      outFlags     = sampled ? "01" : "00";
      rewrite      = (outFlags !== inFlags);
    } else {
      spanId       = newSpanId();                    // nouveau span enfant du client
      parentSpanId = inParent;
      sampled      = ((parseInt(inFlags, 16) & 1) === 1);   // ParentBased : on respecte le client
      outFlags     = inFlags;
      rewrite      = true;
    }
    var outTp = "00-" + traceId + "-" + spanId + "-" + outFlags;
    if (rewrite) { context.setVariable("request.header.traceparent", outTp); }

    // 4. attributs dynamiques (pre-echappes)
    var verb     = getVar("request.verb", "UNKNOWN");
    var basepath = getVar("proxy.basepath", "/");
    setOtel("span.name",   esc(verb + " " + basepath));      // faible cardinalite (semconv)
    setOtel("trace.id",    traceId);
    setOtel("span.id",     spanId);
    setOtel("span.parent.id", parentSpanId);
    setOtel("span.traceparent.out", outTp);
    setOtel("span.start.ns", String(getVar("client.received.start.timestamp", "0")) + "000000");
    setOtel("attr.method",   esc(verb));
    setOtel("attr.route",    esc(basepath));
    setOtel("attr.path",     esc(getVar("request.path", "")));
    setOtel("attr.proxy",    esc(getVar("apiproxy.name", "")));
    setOtel("attr.revision", esc(getVar("apiproxy.revision", "")));
    setOtel("attr.messageid", esc(getVar("messageid", "")));
    setOtel("attr.source",   esc(source));

    // 5. attributs de ressource (property set, defaut = ticket)
    setOtel("resource.service.name",      esc(prop("service.name", "apigee")));
    setOtel("resource.service.namespace", esc(prop("service.namespace", "lds")));
    setOtel("resource.environment",       esc(prop("deployment.environment", getVar("environment.name", "unknown"))));
    setOtel("resource.apigee.org",        esc(getVar("organization.name", "")));

    // 6. attributs supplementaires (pilote / templates) :  "nom|variable,nom2|variable2"
    //    Les variables sont lues MAINTENANT (phase request) : ne referencer que des variables deja alimentees.
    var extra = "", pairs = prop("extra.attributes", "").split(",");
    for (var p = 0; p < pairs.length && p < 10; p++) {
      var kv = pairs[p].split("|");
      if (kv.length === 2 && kv[0] !== "" && kv[1] !== "") {
        var val = context.getVariable(kv[1].replace(/^\s+|\s+$/g, ""));
        if (val !== null && val !== undefined && val !== "") {
          extra += "," + attrStr(kv[0].replace(/^\s+|\s+$/g, ""), val);
        }
      }
    }
    setOtel("attr.extra", extra);

    setOtel("span.sampled", sampled ? "true" : "false");
    if (!sampled) { setOtel("span.skip.reason", "not-sampled"); }
  } catch (e) {
    // Observabilite = best effort : ne jamais impacter le trafic
    setOtel("span.sampled", "false");
    setOtel("span.skip.reason", "js-error: " + esc(e && e.message));
  }
})();
