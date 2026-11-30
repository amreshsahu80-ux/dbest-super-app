import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-dbest-member-token,x-vendor-token,x-vaahak-token,x-dbest-partner-token,x-dbest-owner-token",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
const clean = (v: unknown, max = 500) => String(v ?? "").trim().slice(0, max);
const now = () => new Date().toISOString();
async function sha(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes)).map((x) => x.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL") || "";
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!url || !service) return json({ error: "service_unavailable" }, 503);
    const sb = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const body = await req.json().catch(() => ({}));
    if (!body || body.action !== "context" || Object.keys(body).some((k) => k !== "action")) return json({ error: "invalid_request" }, 400);

    const candidates = [
      ["customer", clean(req.headers.get("x-dbest-member-token"))],
      ["vendor", clean(req.headers.get("x-vendor-token"))],
      ["vaahak", clean(req.headers.get("x-vaahak-token"))],
      ["partner_account", clean(req.headers.get("x-dbest-partner-token"))],
      ["owner", clean(req.headers.get("x-dbest-owner-token"))],
    ].filter(([, token]) => Boolean(token)) as Array<[string, string]>;
    if (candidates.length !== 1) return json({ error: "one_authenticated_session_required" }, 401);
    const [kind, token] = candidates[0];

    if (kind === "owner") {
      const { data, error } = await sb.rpc("validate_owner_session", { p_token: token });
      if (error || !data) return json({ error: "session_invalid" }, 401);
      return json({ ok: true, role: "owner", capabilities: ["owner_overview", "operations_guidance"], sessionExpiresAt: null });
    }

    const tokenHash = await sha(token);
    if (kind === "customer") {
      const { data, error } = await sb.from("member_sessions_live").select("member_id,expires_at").eq("token_hash", tokenHash).gt("expires_at", now()).maybeSingle();
      if (error || !data) return json({ error: "session_invalid" }, 401);
      return json({ ok: true, role: "customer", capabilities: ["catalogue_search", "cart_preview", "order_tracking"], sessionExpiresAt: data.expires_at });
    }
    if (kind === "vendor") {
      const { data: session, error } = await sb.from("marketplace_vendor_sessions_live").select("vendor_id,expires_at").eq("token_hash", tokenHash).gt("expires_at", now()).maybeSingle();
      if (error || !session) return json({ error: "session_invalid" }, 401);
      const { data: vendor } = await sb.from("marketplace_vendors_live").select("id,owner_approval,active,operational_hold,agreement_status").eq("id", session.vendor_id).maybeSingle();
      if (!vendor || vendor.owner_approval !== "Approved" || vendor.active !== true || vendor.operational_hold === true || vendor.agreement_status !== "Fully Signed") return json({ error: "partner_not_eligible" }, 403);
      return json({ ok: true, role: "partner", partnerKind: "vendor", capabilities: ["own_vendor_orders", "own_vendor_catalogue"], sessionExpiresAt: session.expires_at });
    }
    if (kind === "partner_account") {
      const { data: session, error } = await sb.from("partner_sessions_live").select("account_id,expires_at").eq("token_hash", tokenHash).gt("expires_at", now()).maybeSingle();
      if (error || !session) return json({ error: "session_invalid" }, 401);
      const { data: account } = await sb.from("partner_accounts_live").select("account_id,roles,account_status,email_verified").eq("account_id", session.account_id).maybeSingle();
      const roles = Array.isArray(account?.roles) ? account.roles.map((r: unknown) => String(r).toLowerCase()) : [];
      if (!account || account.account_status !== "Active" || account.email_verified !== true || !roles.length) return json({ error: "partner_not_eligible" }, 403);
      return json({ ok: true, role: "partner", partnerKind: roles, capabilities: ["own_partner_profile", "own_assigned_work"], sessionExpiresAt: session.expires_at });
    }
    const { data: session, error } = await sb.from("vaahak_sessions_live").select("partner_id,expires_at").eq("token_hash", tokenHash).gt("expires_at", now()).maybeSingle();
    if (error || !session) return json({ error: "session_invalid" }, 401);
    const { data: partner } = await sb.from("vaahak_partners_live").select("id,owner_approval,agreement_status,operational_hold,can_deliver").eq("id", session.partner_id).maybeSingle();
    if (!partner || partner.owner_approval !== "Approved" || partner.agreement_status !== "Fully Signed" || partner.operational_hold === true || partner.can_deliver !== true) return json({ error: "partner_not_eligible" }, 403);
    return json({ ok: true, role: "partner", partnerKind: "vaahak", capabilities: ["own_delivery_jobs", "own_delivery_status"], sessionExpiresAt: session.expires_at });
  } catch (_) {
    return json({ error: "context_unavailable" }, 503);
  }
});
