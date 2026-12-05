"use strict";

// Same-origin bridge to the live DBest session resolver. No service-role key is used here.
const SUPABASE_URL = "https://ydedmotbacnllkijzmvp.supabase.co";
const PUBLISHABLE_KEY =
  process.env.DBEST_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_qWqQExdtL5ddWcK_yLCcNA__-ZUBtox";
const AUTH_CONTEXT_URL = SUPABASE_URL + "/functions/v1/ai-saathi-auth-context";
const TOKEN_HEADERS = [
  "x-dbest-member-token",
  "x-vendor-token",
  "x-vaahak-token",
  "x-dbest-partner-token",
  "x-dbest-owner-token",
];

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  if (!String(req.headers?.["content-type"] || "").toLowerCase().startsWith("application/json")) {
    return res.status(415).json({ error: "json_required" });
  }

  try {
    const rawLength = Number(req.headers?.["content-length"] || 0);
    if (!Number.isFinite(rawLength) || rawLength > 1024) {
      return res.status(413).json({ error: "request_too_large" });
    }
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    if (!body || Array.isArray(body) || body.action !== "context" ||
        Object.keys(body).some((key) => key !== "action")) {
      return res.status(400).json({ error: "invalid_request" });
    }

    const provided = TOKEN_HEADERS
      .map((name) => [name, String(req.headers?.[name] || "").trim()])
      .filter(([, token]) => token.length > 0);
    if (provided.length !== 1 || provided[0][1].length > 500) {
      return res.status(401).json({ error: "one_authenticated_session_required" });
    }

    const headers = {
      "Content-Type": "application/json",
      apikey: PUBLISHABLE_KEY,
      Authorization: "Bearer " + PUBLISHABLE_KEY,
      [provided[0][0]]: provided[0][1],
    };
    const upstream = await fetch(AUTH_CONTEXT_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({ action: "context" }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok || data.ok !== true ||
        !["customer", "partner", "owner"].includes(data.role) ||
        !Array.isArray(data.capabilities)) {
      const status = [401, 403].includes(upstream.status) ? upstream.status : 503;
      return res.status(status).json({
        error: typeof data.error === "string" ? data.error : "session_invalid",
      });
    }
    return res.status(200).json({
      ok: true,
      role: data.role,
      partnerKind: data.partnerKind || null,
      capabilities: data.capabilities,
      sessionExpiresAt: data.sessionExpiresAt || null,
    });
  } catch (_) {
    return res.status(503).json({ error: "auth_context_unavailable" });
  }
};
