// Public, read-only home settings. No user session or credentials are forwarded.
module.exports = async function homeConfig(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5500);
  try {
    const key = "sb_publishable_qWqQExdtL5ddWcK_yLCcNA__-ZUBtox";
    const upstream = await fetch(
      "https://ydedmotbacnllkijzmvp.supabase.co/functions/v1/owner-control-live",
      {
        method: "POST",
        headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "get_home" }),
        signal: controller.signal
      }
    );
    if (!upstream.ok) throw new Error("upstream unavailable");
    const home = await upstream.json();
    if (!home || home.ok !== true || !Array.isArray(home.master?.modules) || !home.config) {
      throw new Error("invalid upstream response");
    }
    return res.status(200).json({ ok: true, master: home.master, config: home.config });
  } catch (_) {
    return res.status(503).json({ error: "home_settings_unavailable" });
  } finally {
    clearTimeout(timeout);
  }
};
