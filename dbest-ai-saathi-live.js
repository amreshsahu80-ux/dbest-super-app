(function () {
  "use strict";

  if (window.__dbestSaathiInstalled) return;
  window.__dbestSaathiInstalled = true;

  var pendingRide = null;
  var styles = document.createElement("link");
  styles.rel = "stylesheet";
  styles.href = "/dbest-ai-saathi-live.css?v=20261206-2";
  document.head.appendChild(styles);

  var launcher = document.createElement("button");
  launcher.type = "button";
  launcher.className = "dbest-saathi-launcher";
  launcher.textContent = "✦ Saathi";
  launcher.setAttribute("aria-label", "Open Saathi");
  launcher.style.bottom = location.pathname.toLowerCase() === "/owner" ? "260px" : "calc(env(safe-area-inset-bottom) + 92px)";
  launcher.setAttribute("aria-expanded", "false");

  var panel = document.createElement("section");
  panel.className = "dbest-saathi-panel";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Saathi");

  var head = document.createElement("header");
  head.className = "dbest-saathi-head";
  var title = document.createElement("div");
  title.innerHTML = "<strong>Saathi</strong><small>Your DBest task assistant</small>";
  var close = document.createElement("button");
  close.type = "button";
  close.className = "dbest-saathi-close";
  close.textContent = "×";
  close.setAttribute("aria-label", "Close Saathi");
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
  input.setAttribute("aria-label", "Message Saathi");
  var microphone = document.createElement("button");
  microphone.type = "button";
  microphone.className = "dbest-saathi-mic";
  microphone.textContent = "🎙️";
  microphone.setAttribute("aria-label", "Speak your request");
  microphone.title = "Speak your request";
  var speechStatus = document.createElement("small");
  speechStatus.className = "dbest-saathi-speech-status";
  speechStatus.setAttribute("aria-live", "polite");
  var send = document.createElement("button");
  send.type = "submit";
  send.textContent = "Send";
  form.append(input, microphone, send);
  var recognition = null, dictationPrefix = "";
  var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onstart = function () { microphone.classList.add("listening"); microphone.textContent = "⏹"; microphone.setAttribute("aria-label", "Stop speaking"); speechStatus.textContent = "Listening… speak your request."; };
    recognition.onresult = function (event) {
      var finalText = "", interimText = "";
      for (var i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) finalText += event.results[i][0].transcript;
        else interimText += event.results[i][0].transcript;
      }
      input.value = (dictationPrefix + finalText + interimText).trimStart();
      if (finalText) dictationPrefix = input.value + " ";
    };
    recognition.onerror = function (event) {
      speechStatus.textContent = event.error === "not-allowed" ? "Allow microphone access in your browser to use voice input." : event.error === "no-speech" ? "I didn’t hear anything. Tap the microphone and try again." : "Voice input is unavailable right now. You can type your request.";
    };
    recognition.onend = function () {
      microphone.classList.remove("listening"); microphone.textContent = "🎙️"; microphone.setAttribute("aria-label", "Speak your request");
      if (!speechStatus.textContent || speechStatus.textContent === "Listening… speak your request.") speechStatus.textContent = input.value ? "Speech added to your message. Review it, then tap Send." : "";
    };
    microphone.addEventListener("click", function () {
      if (microphone.classList.contains("listening")) { recognition.stop(); return; }
      recognition.lang = ({hi:"hi-IN",or:"or-IN",od:"or-IN",bn:"bn-IN",ta:"ta-IN",te:"te-IN"})[(localStorage.getItem("d2_lang") || "en").toLowerCase()] || "en-IN";
      dictationPrefix = input.value ? input.value.trimEnd() + " " : "";
      speechStatus.textContent = "";
      try { recognition.start(); } catch (_) { speechStatus.textContent = "Voice input is starting. Tap the microphone again in a moment."; }
    });
  } else {
    microphone.disabled = true;
    microphone.title = "Voice input is not supported by this browser";
    speechStatus.textContent = "Voice input isn’t supported in this browser. You can type your request.";
  }
  var consentRow = document.createElement("label"); consentRow.className = "dbest-saathi-consent";
  var consent = document.createElement("input"); consent.type = "checkbox";
  consentRow.append(consent, document.createTextNode("Use AI replies and natural voice (sends this message to AI Gateway)"));
  var conversationHistory = [];
  var quick = document.createElement("nav");
  quick.className = "dbest-saathi-quick";
  ["Book a cab", "Order groceries", "Start a SIP"].forEach(function (label) {
    var chip = document.createElement("button"); chip.type = "button"; chip.textContent = label;
    chip.addEventListener("click", function () { input.value = label; form.requestSubmit(); }); quick.appendChild(chip);
  });
  var privacy = document.createElement("small");
  privacy.className = "dbest-saathi-privacy";
  privacy.textContent = "Do not enter passwords, OTPs, card details, Aadhaar, PAN, or medical information. Saathi never confirms a booking or payment for you.";
  panel.append(head, messages, quick, form, speechStatus, consentRow, privacy);
  document.body.append(launcher, panel);

  function addMessage(text, type, action) {
    var row = document.createElement("div");
    row.className = "dbest-saathi-message " + type;
    var bubble = document.createElement("div");
    bubble.textContent = text;
    row.appendChild(bubble);
    if (type === "assistant" && (window.speechSynthesis && window.SpeechSynthesisUtterance || window.Audio)) {
      var speak = document.createElement("button"); speak.type = "button"; speak.className = "dbest-saathi-speak"; speak.textContent = "🔊 Listen";
      var generatedAudio = null, speechFailed = false;
      speak.setAttribute("aria-label", "Listen to this reply");
      speak.addEventListener("click", function () {
        if (speechFailed) { deviceSpeak(text); return; }
        if (generatedAudio) { generatedAudio.play().catch(function () {}); return; }
        if (consent.checked) {
          speak.disabled = true; speak.textContent = "Preparing voice…";
          requestSpeech(text).then(function (audio) { generatedAudio=audio; audio.controls=true; audio.className="dbest-saathi-audio"; row.appendChild(audio); speak.textContent="▶ Play voice"; audio.play().catch(function () {}); }).catch(function () {
            speechFailed=true; speak.textContent = "Use device voice";
          }).finally(function () { speak.disabled = false; });
          return;
        }
        deviceSpeak(text);
      });
      row.appendChild(speak);
    }
    function deviceSpeak(value) {
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
        window.speechSynthesis.cancel();
        var utterance = new SpeechSynthesisUtterance(value);
        var locale = (localStorage.getItem("d2_lang") || "en").toLowerCase();
        utterance.lang = ({hi:"hi-IN",or:"or-IN",od:"or-IN",bn:"bn-IN",ta:"ta-IN",te:"te-IN"})[locale] || "en-IN";
        window.speechSynthesis.speak(utterance);
    }
  function requestSpeech(text) {
    var auth = currentSessionToken(); if (!auth) return Promise.reject(Error("session_required"));
    var headers = { "Content-Type": "application/json" }; headers[auth[0]] = auth[1];
    var locale = (localStorage.getItem("d2_lang") || "en").toLowerCase();
    return fetch("/api/runtime-config?mode=saathi-assist", { method:"POST", headers:headers, credentials:"same-origin", cache:"no-store", signal:AbortSignal.timeout(25000), body:JSON.stringify({ action:"speech", text:text, language:locale, aiConsent:true }) })
      .then(function (res) { if (!res.ok) throw Error("voice_unavailable"); return res.blob(); })
      .then(function (blob) { var audio=document.createElement("audio"); audio.src=URL.createObjectURL(blob); return audio; });
  }
    if (action && (action.url || action.run)) {
      var link = document.createElement("a");
      link.href = action.url || "#";
      link.className = "dbest-saathi-action";
      link.textContent = action.label;
      if (action.run) link.addEventListener("click", function (event) { event.preventDefault(); action.run(); });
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
    var liveSession = window.session || {};
    try { if (!liveSession.role) liveSession = JSON.parse(localStorage.getItem("d2_session") || "{}"); } catch (_) {}
    var role = String(liveSession && liveSession.role || "").toLowerCase();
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
  function hotelDetails(text) {
    var s = String(text || "");
    var destinationMatch = s.match(/\b(?:in|at)\s+([a-z][a-z .'-]{1,35}?)(?=\s+(?:for|from|between|on)\b|[,!?]|$)/i);
    var destination = destinationMatch ? destinationMatch[1].trim().replace(/[.]+$/, "") : "";
    var months = {january:1,jan:1,february:2,feb:2,march:3,mar:3,april:4,apr:4,may:5,june:6,jun:6,july:7,jul:7,august:8,aug:8,september:9,sep:9,sept:9,october:10,oct:10,november:11,nov:11,december:12,dec:12};
    var m = s.match(/(?:from\s+)?(\d{1,2})(?:st|nd|rd|th)?\s*(?:to|[-–])\s*(\d{1,2})(?:st|nd|rd|th)?\s+(January|Jan|February|Feb|March|Mar|April|Apr|May|June|Jun|July|Jul|August|Aug|September|Sept|Sep|October|Oct|November|Nov|December|Dec)(?:\s+(20\d{2}))?/i);
    var checkin = "", checkout = "";
    if (m) {
      var now = new Date(), month = months[m[3].toLowerCase()], year = Number(m[4] || now.getFullYear());
      var start = new Date(year, month-1, Number(m[1])), end = new Date(year, month-1, Number(m[2]));
      if (!m[4] && start < new Date(now.getFullYear(), now.getMonth(), now.getDate())) { start.setFullYear(start.getFullYear()+1); end.setFullYear(end.getFullYear()+1); }
      if (start.getMonth() === month-1 && end.getMonth() === month-1 && end > start) {
        checkin = start.getFullYear()+"-"+String(start.getMonth()+1).padStart(2,"0")+"-"+String(start.getDate()).padStart(2,"0");
        checkout = end.getFullYear()+"-"+String(end.getMonth()+1).padStart(2,"0")+"-"+String(end.getDate()).padStart(2,"0");
      }
    }
    return {destination:destination,checkin:checkin,checkout:checkout};
  }
  function openHotelRequest(details) {
    shut();
    if (typeof window.openService !== "function" || typeof window.openContentForm !== "function") { location.href = makeUrl("travel"); return; }
    window.openService("travel");
    window.setTimeout(function () {
      try {
        window.openContentForm("travel",0);
        window.setTimeout(function () {
          var form = document.querySelector("form.serviceFormCard");
          if (!form) return;
          [["destination",details.destination],["checkin",details.checkin],["checkout",details.checkout]].forEach(function (entry) {
            var field=form.elements.namedItem(entry[0]);
            if (field&&entry[1]) { field.value=entry[1]; field.dispatchEvent(new Event("input",{bubbles:true})); field.dispatchEvent(new Event("change",{bubbles:true})); }
          });
          var rooms=form.elements.namedItem("rooms"),adults=form.elements.namedItem("adults");
          if (rooms) rooms.value="1";
          if (adults) adults.value="2";
          form.scrollIntoView({behavior:"smooth",block:"start"});
        },120);
      } catch (_) {}
    },120);
  }
  function isHotel(text) { return /\b(hotel|hotels|accommodation|stay|room booking|book.{0,16}room)\b|होटल|ହୋଟେଲ|ஹோட்டல்|హోటల్/iu.test(text); }
  function handoff(text, context) {
    var lower = text.toLowerCase();
    if (context.role === "customer" || context.role === "visitor") {
      if (isHotel(text)) {
        var stay = hotelDetails(text);
        var dateInfo = stay.checkin && stay.checkout ? " for " + stay.checkin + " to " + stay.checkout : "";
        return { reply: "I’ve opened DBest’s hotel assistance request" + (stay.destination ? " for " + stay.destination : "") + dateInfo + ". Review the prefilled details, complete the remaining information, and review the ₹149 processing fee and payment before submitting. This is a booking request, not a confirmed reservation.", action: { label: "Open hotel request form", run: function () { openHotelRequest(stay); } } };
      }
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
    return { reply: "Sign in to your DBest account, then open Saathi again so I can verify the correct workspace." };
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
      var out = handoff(text, context), reply = out.reply;
      if (consent.checked && context.role !== "visitor" && !out.action) {
        try {
          var auth=currentSessionToken(), headers={"Content-Type":"application/json"}; if(auth)headers[auth[0]]=auth[1];
          var response=await fetch("/api/runtime-config?mode=saathi-assist",{method:"POST",headers:headers,credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(15000),body:JSON.stringify({action:"chat",message:text,history:conversationHistory.slice(-6),aiConsent:true})});
          var data=await response.json().catch(function(){return {}});
          if(response.ok&&typeof data.reply==="string"&&data.reply.trim())reply=data.reply.trim();
          else if(data.error==="rate_limit_reached")reply="I’m receiving requests too quickly. Please wait a moment and try again. " + reply;
        } catch (_) {}
      }
      conversationHistory.push({role:"user",content:text},{role:"assistant",content:reply});
      conversationHistory=conversationHistory.slice(-6);
      addMessage(reply, "assistant", out.action);
    } catch (_) {
      addMessage("I couldn’t verify the signed-in DBest workspace. Refresh your session and try again.", "assistant");
    } finally { busy = false; send.disabled = false; input.focus(); }
  });

  window.DBEST_AI_SAATHI = Object.freeze({ open: open, close: shut });
})();
