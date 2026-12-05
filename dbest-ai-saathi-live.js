(function () {
  "use strict";

  if (window.__dbestSaathiInstalled) return;
  window.__dbestSaathiInstalled = true;

  var pendingRide = null;
  var styles = document.createElement("link");
  styles.rel = "stylesheet";
  styles.href = "/dbest-ai-saathi-live.css?v=20261206-1";
  document.head.appendChild(styles);

  var launcher = document.createElement("button");
  launcher.type = "button";
  launcher.className = "dbest-saathi-launcher";
  launcher.textContent = "✦ AI Saathi";
  launcher.setAttribute("aria-label", "Open DBest AI Saathi");
  launcher.setAttribute("aria-expanded", "false");

  var panel = document.createElement("section");
  panel.className = "dbest-saathi-panel";
  panel.hidden = true;
  panel.setAttribute("aria-label", "DBest AI Saathi");

  var head = document.createElement("header");
  head.className = "dbest-saathi-head";
  var title = document.createElement("div");
  title.innerHTML = "<strong>DBest AI Saathi</strong><small>Task help for your DBest workspace</small>";
  var close = document.createElement("button");
  close.type = "button";
  close.className = "dbest-saathi-close";
  close.textContent = "×";
  close.setAttribute("aria-label", "Close AI Saathi");
  head.append(title, close);

  var messages = document.createElement("div");
  messages.className = "dbest-saathi-messages";
  messages.setAttribute("aria-live", "polite");
  var form = document.createElement("form");
  form.className = "dbest-saathi-form";
  var input = document.createElement("input");
  input.type = "text";
  input.maxLength = 500;
  input.autocomplete = "off";
  input.placeholder = "Tell me what you want to do…";
  input.setAttribute("aria-label", "Message AI Saathi");
  var send = document.createElement("button");
  send.type = "submit";
  send.textContent = "Send";
  form.append(input, send);
  var quick = document.createElement("nav");
  quick.className = "dbest-saathi-quick";
  ["Book a cab", "Order groceries", "Start a SIP"].forEach(function (label) {
    var chip = document.createElement("button"); chip.type = "button"; chip.textContent = label;
    chip.addEventListener("click", function () { input.value = label; form.requestSubmit(); }); quick.appendChild(chip);
  });
  var privacy = document.createElement("small");
  privacy.className = "dbest-saathi-privacy";
  privacy.textContent = "Your message stays in this browser. Saathi opens DBest’s existing booking, shopping, or workspace screens; it does not submit payments.";
  panel.append(head, messages, quick, form, privacy);
  document.body.append(launcher, panel);

  function addMessage(text, type, action) {
    var row = document.createElement("div");
    row.className = "dbest-saathi-message " + type;
    var bubble = document.createElement("div");
    bubble.textContent = text;
    row.appendChild(bubble);
    if (type === "assistant" && window.speechSynthesis && window.SpeechSynthesisUtterance) {
      var speak = document.createElement("button"); speak.type = "button"; speak.className = "dbest-saathi-speak"; speak.textContent = "🔊 Listen";
      speak.setAttribute("aria-label", "Listen to this reply");
      speak.addEventListener("click", function () {
        window.speechSynthesis.cancel();
        var utterance = new SpeechSynthesisUtterance(text);
        var locale = (localStorage.getItem("d2_lang") || "en").toLowerCase();
        utterance.lang = ({hi:"hi-IN",or:"or-IN",od:"or-IN",bn:"bn-IN",ta:"ta-IN",te:"te-IN"})[locale] || "en-IN";
        window.speechSynthesis.speak(utterance);
      });
      row.appendChild(speak);
    }
    if (action && action.url) {
      var link = document.createElement("a");
      link.href = action.url;
      link.className = "dbest-saathi-action";
      link.textContent = action.label;
      row.appendChild(link);
    }
    messages.appendChild(row);
    messages.scrollTop = messages.scrollHeight;
  }

  function open() {
    panel.hidden = false;
    launcher.setAttribute("aria-expanded", "true");
    launcher.hidden = true;
    if (!messages.childElementCount) {
      addMessage("Namaste! I can prepare a cab request or open Marketplace, Mutual Funds, or Insurance. You review and confirm in DBest.", "assistant");
    }
    input.focus();
  }
  function shut() {
    panel.hidden = true;
    launcher.hidden = false;
    launcher.setAttribute("aria-expanded", "false");
    launcher.focus();
  }
  launcher.addEventListener("click", open);
  close.addEventListener("click", shut);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !panel.hidden) shut();
  });

  function currentSessionToken() {
    var role = String(window.session && window.session.role || "").toLowerCase();
    function stored(key, storage) { try { return (storage || localStorage).getItem(key) || ""; } catch (_) { return ""; } }
    if (role === "owner") {
      var owner = "";
      try { owner = window.DBEST_OWNER_AUTH_BRIDGE && window.DBEST_OWNER_AUTH_BRIDGE.getOwnerToken ? window.DBEST_OWNER_AUTH_BRIDGE.getOwnerToken() : stored("dbest_owner_session_token", sessionStorage); } catch (_) {}
      return owner ? ["x-dbest-owner-token", owner, "owner"] : null;
    }
    if (role === "vendor") return stored("dbest_vendor_live_token") ? ["x-vendor-token", stored("dbest_vendor_live_token"), "vendor"] : null;
    if (role === "vaahak") return stored("dbest_vaahak_live_token") ? ["x-vaahak-token", stored("dbest_vaahak_live_token"), "vaahak"] : null;
    if (role === "partner" || role === "service_partner") return stored("dbest_partner_live_token") ? ["x-dbest-partner-token", stored("dbest_partner_live_token"), "partner"] : null;
    if (["member", "customer", "guest", "starter", "promoter", "prime", "leader"].indexOf(role) >= 0) return stored("dbest_member_live_token") ? ["x-dbest-member-token", stored("dbest_member_live_token"), "customer"] : null;
    return null;
  }

  async function verifiedContext() {
    var auth = currentSessionToken();
    if (!auth) return { role: "visitor", partnerKind: null };
    var headers = { "Content-Type": "application/json" };
    headers[auth[0]] = auth[1];
    var response = await fetch("/api/runtime-config?mode=saathi-session", {
      method: "POST", headers: headers, body: JSON.stringify({ action: "context" }),
      cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout(8000)
    });
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok || data.ok !== true || !["customer", "partner", "owner"].includes(data.role)) throw Error("session_unverified");
    return data;
  }

  function makeUrl(service, params) {
    var query = new URLSearchParams({ openService: service });
    Object.keys(params || {}).forEach(function (key) { if (params[key]) query.set(key, params[key]); });
    return "/?" + query.toString();
  }
  function parseTime(text) {
    var m = String(text).match(/\b(?:at\s*)?(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)\b/i);
    if (!m) return "";
    var h = Number(m[1]), min = Number(m[2] || 0);
    if (h < 1 || h > 12 || min > 59) return "";
    h = h % 12 + (m[3].toLowerCase().charAt(0) === "p" ? 12 : 0);
    return String(h).padStart(2, "0") + ":" + String(min).padStart(2, "0");
  }
  function parseDate(text) {
    var s = String(text).toLowerCase();
    var exact = s.match(/\b\d{4}-\d{2}-\d{2}\b/);
    if (exact) return exact[0];
    var date = new Date();
    if (/tomorrow|\bkal\b|कल|আগামীকাল|நாளை|రేపు|ଆସନ୍ତାକାଲି/u.test(s)) date.setDate(date.getDate() + 1);
    else if (!/today|\baaj\b|आज|இன்று|ఈరోజు|ଆଜି/u.test(s)) return "";
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  }
  function routeFrom(text) {
    var s = String(text).replace(/\b(?:at\s*)?\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)\b/ig, " ");
    var match = s.match(/\bfrom\s+(.+?)\s+to\s+(.+?)(?=\s+(?:on|tomorrow|today|at)\b|$)/i) ||
      s.match(/^\s*(.+?)\s+to\s+(.+?)(?=\s+(?:on|tomorrow|today|at)\b|$)/i) ||
      s.match(/(.+?)\s+se\s+(.+?)\s+tak\b/i) || s.match(/(.+?)\s+से\s+(.+?)\s+तक/u);
    if (!match) return null;
    var pickup = match[1].replace(/^.*?\b(?:cab|taxi|ride)\b\s*/i, "").trim().replace(/[,.!?।]+$/, "");
    var drop = match[2].trim().replace(/[,.!?।]+$/, "");
    return pickup.length >= 2 && pickup.length <= 100 && drop.length >= 2 && drop.length <= 100 ? { pickup: pickup, drop: drop } : null;
  }
  function isCab(text) { return /\b(cab|taxi|ride|book\s+(?:me\s+)?(?:a\s+)?car)\b|कैब|टैक्सी|ସାଥୀ|ক্যাব|டாக்ஸி|క్యాబ్/iu.test(text); }
  function handoff(text, context) {
    var lower = text.toLowerCase();
    if (context.role === "customer" || context.role === "visitor") {
      if (isCab(text) || pendingRide) {
        var route = routeFrom(text) || pendingRide;
        var time = parseTime(text) || pendingRide && pendingRide.time || "";
        var date = parseDate(text) || pendingRide && pendingRide.date || "";
        if (!route) { pendingRide = { time: time, date: date }; return { reply: "Where should the cab pick you up, and where should it drop you?" }; }
        if (!time) { pendingRide = { pickup: route.pickup, drop: route.drop, date: date }; return { reply: "What pickup time should I use?" }; }
        if (!date) { pendingRide = { pickup: route.pickup, drop: route.drop, time: time }; return { reply: "What date should I schedule it for? You can say today, tomorrow, or give a date." }; }
        pendingRide = null;
        return { reply: "I’ve prepared " + route.pickup + " to " + route.drop + " for " + date + " at " + time + ". Review the available vehicle and fare in DBest, then confirm and pay there.", action: { label: "Review cab options", url: makeUrl("car", { saathiPickup: route.pickup, saathiDrop: route.drop, saathiDate: date, saathiTime: time }) } };
      }
      if (/\b(mutual\s+fund|sip|investment|invest)\b|म्यूचुअल फंड|एसआईपी|सिप/u.test(lower)) return { reply: "Open DBest Mutual Funds to review the options and official terms shown there. I can’t recommend a fund or place an investment; complete KYC and any investment only in the official flow.", action: { label: "Open Mutual Funds", url: makeUrl("mf") } };
      if (/\b(insurance|policy|claim)\b|बीमा|पॉलिसी/u.test(lower)) return { reply: "I’ll open DBest Insurance. Review the current policy terms there and continue in the official flow.", action: { label: "Open Insurance", url: makeUrl("insurance") } };
      if (/\b(order|buy|purchase|grocery|groceries|medicine|medicines|pharmacy|food|marketplace|shop|checkout|cart|payment)\b|ऑर्डर|खरीद|दवा|किराना/u.test(lower)) {
        var type = /\b(medicine|medicines|pharmacy|crocin|dolo|tablet|prescription)\b|दवा/u.test(lower) ? "medicine" : /\b(iphone|phone|laptop|electronics)\b/i.test(lower) ? "electronics" : /\b(restaurant|food|meal|pizza)\b/i.test(lower) ? "restaurant" : "grocery";
        var term = lower.match(/\b(rice|atta|milk|bread|crocin|dolo|iphone(?:\s+[0-9a-z]+)?|laptop)\b/i);
        var query = term ? term[0] : "";
        return { reply: "I’ll open DBest Marketplace" + (query ? " with " + query + " ready to search" : "") + ". Choose an eligible seller, review your cart and delivery charge, then confirm and pay in DBest.", action: { label: /\b(checkout|cart|payment)\b/i.test(lower) ? "Open Marketplace cart" : "Open Marketplace", url: makeUrl("store", { saathiMarketType: type, saathiSearch: query, saathiCheckout: /\b(checkout|cart|payment)\b/i.test(lower) ? "1" : "" }) } };
      }
      return { reply: "I can prepare a cab booking or take you to Marketplace, Mutual Funds, or Insurance. Tell me what you want to do, and I’ll open the right DBest section." };
    }
    if (context.role === "partner") {
      var kinds = Array.isArray(context.partnerKind) ? context.partnerKind.map(function (x) { return String(x).toLowerCase(); }) : [String(context.partnerKind || "").toLowerCase()];
      if (kinds.indexOf("vaahak") >= 0) return { reply: "Your signed-in Vaahak workspace is verified. Open it to review assigned rides and update the job through its normal controls.", action: { label: "Open Vaahak", url: "/vaahak" } };
      if (kinds.indexOf("vendor") >= 0) return { reply: "Your signed-in vendor workspace is verified. Open it to manage eligible catalogue items and vendor orders.", action: { label: "Open Vendor workspace", url: "/Vendor" } };
      return { reply: "Your signed-in partner workspace is verified. Open the Partner section to review assigned work and use its normal approval and update controls.", action: { label: "Open Partner workspace", url: "/ServicePartner" } };
    }
    if (context.role === "owner") return { reply: "Your signed-in Owner workspace is verified. Open Owner Console to review the current controls and reports. Saathi will not change live settings without your confirmation in that console.", action: { label: "Open Owner Console", url: "/owner" } };
    return { reply: "Sign in to your DBest account, then open AI Saathi again so I can verify the correct workspace." };
  }

  var busy = false;
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (busy) return;
    var text = input.value.trim();
    if (!text || text.length > 500) return;
    input.value = "";
    addMessage(text, "user");
    busy = true; send.disabled = true;
    try {
      var context = await verifiedContext();
      var out = handoff(text, context);
      addMessage(out.reply, "assistant", out.action);
    } catch (_) {
      addMessage("I couldn’t verify the signed-in DBest workspace. Refresh your session and try again.", "assistant");
    } finally { busy = false; send.disabled = false; input.focus(); }
  });

  window.DBEST_AI_SAATHI = Object.freeze({ open: open, close: shut });
})();
