(function () {
  "use strict";

  if (window.__dbestSaathiInstalled) return;
  if (!/^\/(?:index\.html)?$/.test(location.pathname)) return;
  window.__dbestSaathiInstalled = true;

  var pendingRide = null, pendingMarket = null;
  var styles = document.createElement("link");
  styles.rel = "stylesheet";
  styles.href = "/dbest-ai-saathi-live.css?v=20261212-genie-consolidated-v2";
  document.head.appendChild(styles);

  var launcher = document.createElement("button");
  launcher.type = "button";
  launcher.className = "dbest-saathi-launcher";
  var brandMark = document.createElement("span");
  brandMark.className = "dbest-saathi-brandmark";
  brandMark.setAttribute("aria-hidden", "true");
  var brandImage = document.createElement("img");
  brandImage.className = "dbest-saathi-brandmark-image";
  brandImage.src = "/dbest-logo.png";
  brandImage.alt = "";
  brandImage.draggable = false;
  brandMark.appendChild(brandImage);
  var brandCopy = document.createElement("span");
  brandCopy.className = "dbest-saathi-brandcopy";
  var brandName = document.createElement("span");
  brandName.className = "dbest-saathi-brandname";
  brandName.textContent = "Genie";
  var brandTagline = document.createElement("small");
  brandTagline.className = "dbest-saathi-brandtagline";
  brandTagline.textContent = "Hukum mere Aaka";
  brandCopy.append(brandName, brandTagline);
  var brandThumbsUp = document.createElement("span");
  brandThumbsUp.className = "dbest-saathi-thumbsup";
  brandThumbsUp.setAttribute("aria-hidden", "true");
  brandThumbsUp.textContent = "👍";
  launcher.append(brandMark, brandCopy, brandThumbsUp);
  launcher.setAttribute("aria-label", "Genie — Hukum mere Aaka");
  launcher.style.bottom = "14px";
  launcher.setAttribute("aria-expanded", "false");

  var panel = document.createElement("section");
  panel.className = "dbest-saathi-panel";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Genie");

  var head = document.createElement("header");
  head.className = "dbest-saathi-head";
  var title = document.createElement("div");
  title.innerHTML = "<strong>Genie</strong><small>Hukum mere Aaka</small>";
  var close = document.createElement("button");
  close.type = "button";
  close.className = "dbest-saathi-close";
  close.textContent = "×";
  close.setAttribute("aria-label", "Close Genie");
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
  input.placeholder = "Ask Genie…";
  input.setAttribute("aria-label", "Message Genie");
  var microphone = document.createElement("button");
  microphone.type = "button";
  microphone.className = "dbest-saathi-mic";
  function updateMicLabel() {
    var hi = (localStorage.getItem("d2_lang") || "en").toLowerCase() === "hi";
    microphone.textContent = hi ? "🎙️ बोलें" : "🎙️ Speak";
    microphone.setAttribute("aria-label", hi ? "बोलें" : "Speak your request");
    microphone.title = hi ? "बोलें" : "Speak your request";
  }
  updateMicLabel();
  var speechStatus = document.createElement("small");
  speechStatus.className = "dbest-saathi-speech-status";
  speechStatus.setAttribute("aria-live", "polite");
  var send = document.createElement("button");
  send.type = "submit";
  send.textContent = "Send";
  form.append(input, microphone, send);
  var recognition = null, dictationPrefix = "", mediaRecorder = null, recorderStream = null, recorderChunks = [];
  window.DBEST_SAATHI_NATIVE_VOICE = function (transcript) {
    microphone.classList.remove("listening"); updateMicLabel();
    if (transcript) {
      input.value = (dictationPrefix + transcript).trim();
      speechStatus.textContent = "Speech added to your message. Review it, then tap Send.";
      input.focus();
    } else speechStatus.textContent = "I didn’t hear anything. Tap the microphone and try again.";
  };
  window.DBEST_SAATHI_NATIVE_ERROR = function (reason) {
    microphone.classList.remove("listening"); updateMicLabel();
    speechStatus.textContent = reason === "microphone_denied" ? "Allow microphone access in Android settings, then try again."
      : reason === "no_recognizer" ? "No Android speech input service is available. Use the microphone on your phone keyboard."
      : reason === "cancelled" ? "Voice input cancelled. Tap the microphone to try again."
      : "Voice input could not start. Check microphone access and try again.";
  };
  window.DBEST_SAATHI_NATIVE_SPEECH_STATUS = function (state) {
    if (state === "started") speechStatus.textContent = "Speaking reply…";
    else if (state === "finished") speechStatus.textContent = "Voice finished. Tap Listen to replay.";
    else if (state === "failed") speechStatus.textContent = "Your phone could not play this voice. Check media volume and try Listen again.";
  };
  var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onstart = function () {
      var hi = (localStorage.getItem("d2_lang") || "en").toLowerCase() === "hi";
      microphone.classList.add("listening"); microphone.textContent = hi ? "⏹ रोकें" : "⏹ Stop"; microphone.setAttribute("aria-label", hi ? "रोकें" : "Stop speaking");
      speechStatus.textContent = hi ? "सुन रहे हैं… बोलें।" : "Listening… speak your request.";
    };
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
      var hi = (localStorage.getItem("d2_lang") || "en").toLowerCase() === "hi";
      if (consent.checked && ["network","service-not-allowed","language-not-supported"].indexOf(event.error)>=0) {
        speechStatus.textContent="Switching to secure voice transcription…";
        setTimeout(startRecorder,250);
        return;
      }
      speechStatus.textContent = event.error === "not-allowed" ? (hi ? "माइक की अनुमति दें, फिर दोबारा बोलें।" : "Allow microphone access in your browser, then try again.")
        : event.error === "no-speech" ? (hi ? "आवाज़ नहीं सुनी गई। माइक दबाकर फिर बोलें।" : "I didn’t hear anything. Tap the microphone and try again.")
        : event.error === "audio-capture" ? "Your microphone is unavailable. Check browser microphone access."
        : ["network","service-not-allowed","language-not-supported"].indexOf(event.error)>=0 && !consent.checked ? "Browser speech recognition is unavailable. Enable Genie voice consent for secure transcription, or use your keyboard mic."
        : "Voice input couldn’t start. Try the microphone on your phone keyboard.";
    };
    recognition.onend = function () {
      microphone.classList.remove("listening"); updateMicLabel();
      var hi = (localStorage.getItem("d2_lang") || "en").toLowerCase() === "hi";
      if (!speechStatus.textContent || speechStatus.textContent === "Listening… speak your request." || speechStatus.textContent === "सुन रहे हैं… बोलें।") speechStatus.textContent = input.value ? (hi ? "आपकी बात लिख दी गई है। जाँचकर भेजें।" : "Speech added to your message. Review it, then tap Send.") : "";
    };
    microphone.addEventListener("click", function () {
      if (mediaRecorder && mediaRecorder.state === "recording") { mediaRecorder.stop(); return; }
      if (consent.checked) { startRecorder(); return; }
      if (window.DBestNativeSaathi && typeof window.DBestNativeSaathi.startVoice === "function") {
        var locale = (localStorage.getItem("d2_lang") || "en").toLowerCase();
        var nativeLang = ({hi:"hi-IN",or:"or-IN",od:"or-IN",bn:"bn-IN",ta:"ta-IN",te:"te-IN"})[locale] || "en-IN";
        dictationPrefix = input.value ? input.value.trimEnd() + " " : "";
        microphone.classList.add("listening");
        speechStatus.textContent = "Opening Android voice input…";
        try { window.DBestNativeSaathi.startVoice(nativeLang); }
        catch (_) { microphone.classList.remove("listening"); updateMicLabel(); startRecorder(); }
        return;
      }
      if (!recognition) { startRecorder(); return; }
      if (microphone.classList.contains("listening")) { recognition.stop(); return; }
      recognition.lang = ({hi:"hi-IN",or:"or-IN",od:"or-IN",bn:"bn-IN",ta:"ta-IN",te:"te-IN"})[(localStorage.getItem("d2_lang") || "en").toLowerCase()] || "en-IN";
      dictationPrefix = input.value ? input.value.trimEnd() + " " : "";
      speechStatus.textContent = "";
      try { recognition.start(); } catch (_) { startRecorder(); }
    });
  } else {
    microphone.title = "Speak your request";
    microphone.addEventListener("click", startRecorder);
  }
  function startRecorder() {
    if (!consent.checked) { speechStatus.textContent = "Turn on “Use AI replies & voice” to enable Genie microphone input."; return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      speechStatus.textContent = "Microphone recording isn’t available here. Allow microphone access or use your phone keyboard microphone.";
      return;
    }
    dictationPrefix = input.value ? input.value.trimEnd() + " " : "";
    speechStatus.textContent = "Requesting microphone…";
    navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}}).then(function(stream) {
      recorderStream = stream; recorderChunks = [];
      var candidates = ["audio/webm;codecs=opus","audio/webm","audio/mp4","audio/ogg;codecs=opus"], mime = "";
      for (var i=0;i<candidates.length;i++) if (MediaRecorder.isTypeSupported(candidates[i])) { mime=candidates[i]; break; }
      try { mediaRecorder = new MediaRecorder(stream, mime ? {mimeType:mime} : undefined); }
      catch (_) { mediaRecorder = new MediaRecorder(stream); }
      mediaRecorder.ondataavailable = function(e) { if (e.data && e.data.size) recorderChunks.push(e.data); };
      mediaRecorder.onerror = function() { stopRecorderTracks(); microphone.classList.remove("listening"); updateMicLabel(); speechStatus.textContent="Recording failed. Check microphone permission and try again."; };
      mediaRecorder.onstop = function() {
        var blob = new Blob(recorderChunks, {type:mediaRecorder.mimeType || "audio/webm"});
        stopRecorderTracks(); microphone.classList.remove("listening"); updateMicLabel();
        if (!blob.size) { speechStatus.textContent="I didn’t hear anything. Tap the microphone and try again."; return; }
        if (blob.size > 2000000) { speechStatus.textContent="That recording is too long. Please speak for up to 20 seconds."; return; }
        speechStatus.textContent="Transcribing voice…";
        var reader = new FileReader();
        reader.onload = function() {
          var encoded=String(reader.result||"").split(",").pop();
          requestTranscription(encoded, blob.type).then(function(transcript) {
            if (!transcript || !transcript.text) throw Error("empty_transcript");
            pendingVoiceLanguage = transcript.language || "";
            input.value=(dictationPrefix + transcript.text).trim();
            speechStatus.textContent="Speech added to your message. Review it, then tap Send.";
            input.focus();
          }).catch(function() { speechStatus.textContent="Voice transcription failed. Check your connection and microphone permission, then try again."; });
        };
        reader.onerror = function() { speechStatus.textContent="Could not read the voice recording. Please try again."; };
        reader.readAsDataURL(blob);
      };
      mediaRecorder.start(250);
      microphone.classList.add("listening"); microphone.textContent="⏹ Stop"; microphone.setAttribute("aria-label","Stop recording");
      speechStatus.textContent="Recording… tap the microphone to finish (20 seconds max).";
      setTimeout(function(){ if(mediaRecorder && mediaRecorder.state==="recording") mediaRecorder.stop(); },20000);
    }).catch(function(err) {
      speechStatus.textContent = err && err.name==="NotAllowedError" ? "Allow microphone access in your browser, then try again." : "Could not start the microphone. Check its permission and try again.";
    });
  }
  function stopRecorderTracks() { if (recorderStream) { recorderStream.getTracks().forEach(function(track){track.stop();}); recorderStream=null; } }
  var consentRow = document.createElement("label"); consentRow.className = "dbest-saathi-consent";
  var consent = document.createElement("input"); consent.type = "checkbox";
  try { consent.checked = localStorage.getItem("dbest_genie_ai_consent") === "1"; } catch (_) {}
  consent.addEventListener("change", function () { try { if (consent.checked) localStorage.setItem("dbest_genie_ai_consent", "1"); else localStorage.removeItem("dbest_genie_ai_consent"); } catch (_) {} });
  consentRow.append(consent, document.createTextNode("Enable smart replies & natural voice (shares text/audio with DBest AI Gateway)."));
  var conversationHistory = [];
  var quick = document.createElement("nav");
  quick.className = "dbest-saathi-quick";
  ["Book a cab", "Book a hotel", "Order groceries", "Find insurance", "Explore mutual funds"].forEach(function (label) {
    var chip = document.createElement("button"); chip.type = "button"; chip.textContent = label;
    chip.addEventListener("click", function () { input.value = label; form.requestSubmit(); }); quick.appendChild(chip);
  });
  var privacy = document.createElement("small");
  privacy.className = "dbest-saathi-privacy";
  privacy.textContent = "Never share passwords, OTPs, or card details. You confirm bookings and payments.";
  panel.append(head, messages, quick, form, speechStatus, consentRow, privacy);
  document.body.append(launcher, panel);

  // Keep the home-page Genie launcher in the center of the bottom action row.
  // If an older WhatsApp floater coexists with the footer WhatsApp control,
  // keep only the lowest visible control on mobile.
  function cleanMobileHomeActions() {
    var homeRoute = /^\/(?:index\.html)?$/.test(location.pathname);
    var activeOverlay = homeRoute ? document.querySelector("#m > .sectionOverlay") : null;
    var overlayRect = activeOverlay && activeOverlay.getBoundingClientRect();
    var insideSection = document.body.classList.contains("sectionOpen") || !!(activeOverlay && overlayRect &&
      getComputedStyle(activeOverlay).display !== "none" &&
      overlayRect.width >= innerWidth * 0.8 && overlayRect.height >= innerHeight * 0.8);
    var onHomePage = homeRoute && !insideSection;
    var existingActionRow = document.getElementById("dbest-home-action-row");
    if (existingActionRow) {
      existingActionRow.hidden = !onHomePage;
      existingActionRow.style.setProperty("display", onHomePage ? "flex" : "none", "important");
    }
    launcher.hidden = !onHomePage;
    if (!onHomePage) {
      // The stylesheet's display rule overrides the browser default for [hidden].
      launcher.style.setProperty("display", "none", "important");
      panel.hidden = true;
      panel.style.setProperty("display", "none", "important");
    } else {
      launcher.style.removeProperty("display");
      panel.style.removeProperty("display");
    }
    // The mobile home-positioning block below sets display:flex!important.
    // Exit first on inner SPA pages so it cannot override the hide above.
    if (!onHomePage) return;
    // Keep Genie and notifications in the home page flow at every viewport width.

    // Recheck previously hidden controls when another WhatsApp button is injected.
    document.querySelectorAll("[data-saathi-wa-duplicate='1']").forEach(function (node) {
      node.removeAttribute("data-saathi-wa-duplicate");
      node.removeAttribute("aria-hidden");
      node.style.removeProperty("display");
    });
    var candidates = Array.from(document.querySelectorAll("button,a,[role='button'],[onclick],[tabindex],div")).filter(function (node) {
      if (node === launcher || node.hidden) return false;
      var style = window.getComputedStyle(node);
      var label = [node.getAttribute("aria-label"), node.getAttribute("title"), node.innerText || node.textContent].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
      if (!/\b(?:wa|whatsapp)\b/i.test(label)) return false;
      if (!node.matches("button,a,[role='button'],[onclick],[tabindex]") && style.cursor !== "pointer") return false;
      var rect = node.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
    });
    candidates = candidates.filter(function (node) {
      var parent = node.parentElement;
      while (parent && parent !== document.body) {
        if (candidates.includes(parent)) return false;
        parent = parent.parentElement;
      }
      return true;
    });
    if (candidates.length > 1) {
      candidates.sort(function (x, y) { return y.getBoundingClientRect().bottom - x.getBoundingClientRect().bottom; });
      candidates.slice(1).forEach(function (node) {
        node.setAttribute("data-saathi-wa-duplicate", "1");
        node.setAttribute("aria-hidden", "true");
        node.style.setProperty("display", "none", "important");
      });
    }
    // Place Genie and notifications directly after the home tile grid.
    var tiles = document.querySelector("#services #grid") || document.getElementById("grid");
    if (!tiles) return;
    var actionRow = document.getElementById("dbest-home-action-row");
    if (!actionRow) {
      actionRow = document.createElement("div");
      actionRow.id = "dbest-home-action-row";
      actionRow.setAttribute("aria-label", "Home actions");
      actionRow.style.cssText = "box-sizing:border-box;width:calc(100% - 24px);max-width:540px;margin:14px auto 18px;padding:0 4px;display:flex;align-items:stretch;justify-content:center;gap:9px;flex-wrap:nowrap;";
    }
    if (actionRow.previousElementSibling !== tiles) tiles.insertAdjacentElement("afterend", actionRow);
    actionRow.hidden = false;
    actionRow.style.setProperty("display", "flex", "important");

    function styleActionButton(button, background) {
      button.style.setProperty("box-sizing", "border-box", "important");
      button.style.setProperty("flex", "1 1 0", "important");
      button.style.setProperty("min-width", "0", "important");
      button.style.setProperty("max-width", "50%", "important");
      button.style.setProperty("min-height", "50px", "important");
      button.style.setProperty("border", "1px solid #d4e0ef", "important");
      button.style.setProperty("border-radius", "17px", "important");
      button.style.setProperty("padding", "6px 8px", "important");
      button.style.setProperty("background", background, "important");
      button.style.setProperty("color", "#173d72", "important");
      button.style.setProperty("font", "700 12px/1.1 system-ui,-apple-system,Segoe UI,sans-serif", "important");
      button.style.setProperty("white-space", "normal", "important");
      button.style.setProperty("box-shadow", "0 3px 12px rgba(14,65,135,.12)", "important");
      button.style.setProperty("position", "relative", "important");
      button.style.setProperty("left", "auto", "important");
      button.style.setProperty("right", "auto", "important");
      button.style.setProperty("top", "auto", "important");
      button.style.setProperty("bottom", "auto", "important");
      button.style.setProperty("transform", "none", "important");
      button.style.setProperty("z-index", "2", "important");
    }

    var pushButton;
    if (window.DBestNativePush && typeof window.DBestNativePush.openSettings === "function") {
      pushButton = document.getElementById("dbest-home-notification-action");
      if (!pushButton) {
        pushButton = document.createElement("button");
        pushButton.id = "dbest-home-notification-action";
        pushButton.type = "button";
        pushButton.addEventListener("click", function () {
          try { window.DBestNativePush.openSettings(); } catch (_) {}
          setTimeout(queueHomeActionCleanup, 450);
        });
      }
      var pushLabel = "";
      try { pushLabel = window.DBestNativePush.label(); } catch (_) {}
      pushButton.textContent = pushLabel || "🔔 Notifications";
      pushButton.setAttribute("aria-label", pushButton.textContent);
      styleActionButton(pushButton, /\bon\b/i.test(pushLabel) ? "#e9f7ef" : "#eef5ff");
    } else {
      pushButton = document.getElementById("dbestPushEnable");
      if (!pushButton) {
        pushButton = document.createElement("button");
        pushButton.id = "dbestPushEnable";
        pushButton.type = "button";
        pushButton.textContent = "🔔 Notifications";
        pushButton.addEventListener("click", function () {
          if (window.DBEST_PUSH && typeof window.DBEST_PUSH.enable === "function") window.DBEST_PUSH.enable();
          else if (window.DBEST_PUSH && typeof window.DBEST_PUSH.ensure === "function") window.DBEST_PUSH.ensure();
        });
      }
      styleActionButton(pushButton, "#175fc5");
    }
    if (pushButton.parentElement !== actionRow) actionRow.appendChild(pushButton);
    if (launcher.parentElement !== actionRow) actionRow.appendChild(launcher);
    launcher.style.setProperty("position", "relative", "important");
    launcher.style.setProperty("left", "auto", "important");
    launcher.style.setProperty("right", "auto", "important");
    launcher.style.setProperty("top", "auto", "important");
    launcher.style.setProperty("bottom", "auto", "important");
    launcher.style.setProperty("transform", "none", "important");
    launcher.style.setProperty("z-index", "2", "important");
    launcher.style.setProperty("display", document.body.classList.contains("dbest-saathi-open") ? "none" : "flex", "important");
    launcher.style.setProperty("flex", "1 1 0", "important");
    launcher.style.setProperty("width", "auto", "important");
    launcher.style.setProperty("max-width", "50%", "important");
    launcher.style.setProperty("min-width", "0", "important");
    launcher.style.setProperty("margin", "0", "important");
    launcher.style.setProperty("min-height", "50px", "important");
    launcher.style.setProperty("padding", "5px 7px", "important");
    launcher.style.setProperty("gap", "4px", "important");
    launcher.style.setProperty("border-radius", "17px", "important");
    launcher.style.setProperty("justify-content", "center", "important");
    launcher.setAttribute("aria-expanded", document.body.classList.contains("dbest-saathi-open") ? "true" : "false");
  }
  var actionCleanupQueued = false;
  function queueHomeActionCleanup() {
    if (actionCleanupQueued) return;
    actionCleanupQueued = true;
    requestAnimationFrame(function () { actionCleanupQueued = false; cleanMobileHomeActions(); });
  }
  queueHomeActionCleanup();
  new MutationObserver(queueHomeActionCleanup).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", queueHomeActionCleanup, { passive: true });

  var pendingVoiceLanguage = "";
  function detectLanguageCode(value, fallback) {
    var text = String(value || "");
    if (/[\u0980-\u09FF]/u.test(text)) return "bn";
    if (/[\u0B00-\u0B7F]/u.test(text)) return "or";
    if (/[\u0B80-\u0BFF]/u.test(text)) return "ta";
    if (/[\u0C00-\u0C7F]/u.test(text)) return "te";
    if (/[\u0900-\u097F]/u.test(text)) return "hi";
    var words = text.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
    var vocab = {
      hi: ["main","mein","ki","ka","ke","hai","hain","ho","kya","kaise","mujhe","chahta","chahti","chahte","hun","hoon","jankari","jaankari","chahiye","karo","aap","aapko","aapke","mera","meri","mere","ko","se","liye","kaun","kaunsa","kaunsi","sa","achha","accha","achchi","acchi","rahega","rahegi","hoga","hogi","faydemand","faaydemand","fayda","faayda","faaydeman","nahi","nahin","abhi","kal","aaj","batao","haan","ji","sadasyata","sirf","seva","kamai","kamaai","team","network"],
      or: ["mu","mora","mo","kana","kemiti","karantu","achhi","karibi","kahinki","apananka"],
      bn: ["ami","apni","tumi","kemon","korben","chai","bhalo","hobe","amar","kothay","din"],
      ta: ["naan","neenga","ungal","venum","epdi","irukku","pannunga","sollunga","enakku"],
      te: ["nenu","meeru","kavali","ela","chesi","andi","undi","cheppandi","naaku","ivvandi"]
    }, best = "", score = 0;
    Object.keys(vocab).forEach(function (lang) { var n = words.filter(function (w) { return vocab[lang].indexOf(w) >= 0; }).length; if (n > score) { best = lang; score = n; } });
    return score >= 2 ? best : (fallback || "en");
  }
  function addMessage(text, type, action, language) {
    var messageLanguage = language || detectLanguageCode(text, pendingVoiceLanguage || (localStorage.getItem("d2_lang") || "en").toLowerCase());
    var row = document.createElement("div");
    row.className = "dbest-saathi-message " + type;
    var bubble = document.createElement("div");
    bubble.textContent = text;
    row.appendChild(bubble);
    if (type === "assistant" && (window.speechSynthesis && window.SpeechSynthesisUtterance || window.Audio)) {
      var speak = document.createElement("button"); speak.type = "button"; speak.className = "dbest-saathi-speak"; speak.textContent = "🔊 Listen";
      var generatedAudio = null, speechFailed = false, deviceFallbackStarted = false;
      speak.setAttribute("aria-label", "Listen to this reply");
      function fallbackToDeviceVoice() {
        if (deviceFallbackStarted) return;
        deviceFallbackStarted = true; speechFailed = true;
        speak.textContent = "Use phone voice";
        speechStatus.textContent = "Natural voice could not play. Tap “Use phone voice” only if you want Android text-to-speech.";
      }
      function playGeneratedAudio(audio) {
        var playback = audio.play();
        if (playback && typeof playback.catch === "function") playback.catch(function () {
          fallbackToDeviceVoice();
        });
      }
      speak.addEventListener("click", function () {
        if (speechFailed) { deviceSpeak(text, messageLanguage); return; }
        if (generatedAudio) { deviceFallbackStarted = false; playGeneratedAudio(generatedAudio); return; }
        if (consent.checked) {
          speak.disabled = true; speak.textContent = "Preparing voice…";
          requestSpeech(text, messageLanguage).then(function (audio) {
            generatedAudio=audio; audio.controls=true; audio.preload="auto"; audio.className="dbest-saathi-audio";
            audio.addEventListener("ended", function () { speechStatus.textContent = "Voice finished. Use the player to replay."; });
            audio.addEventListener("error", function () { speak.textContent="Use device voice"; fallbackToDeviceVoice(); });
            row.appendChild(audio); speak.textContent="▶ Play voice";
            speechStatus.textContent="Natural voice ready. Tap ▶ Play voice to start playback.";
            speak.textContent="▶ Play voice";
          }).catch(function () {
            speechFailed=true; speak.textContent = "🔊 Listen again";
            fallbackToDeviceVoice();
          }).finally(function () { speak.disabled = false; });
          return;
        }
        deviceSpeak(text, messageLanguage);
      });
      row.appendChild(speak);
    }
    function deviceSpeak(value, language) {
      var locale = String(language || detectLanguageCode(value, "en")).toLowerCase();
      var targetLang = ({hi:"hi-IN",or:"or-IN",od:"or-IN",bn:"bn-IN",ta:"ta-IN",te:"te-IN"})[locale] || "en-IN";
      if (window.DBestNativeSaathi && typeof window.DBestNativeSaathi.speak === "function") {
        speechStatus.textContent = "Speaking reply…";
        try { window.DBestNativeSaathi.speak(value, targetLang); return true; }
        catch (_) { speechStatus.textContent = "Your phone could not start voice playback. Check media volume and try Listen again."; return false; }
      }
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
        speechStatus.textContent = "Voice playback isn’t supported here. Open Genie in Chrome or enable Natural voice.";
        return false;
      }
      var synth = window.speechSynthesis;
      synth.cancel();
      var utterance = new SpeechSynthesisUtterance(value);
      utterance.lang = targetLang; utterance.rate = 0.94; utterance.volume = 1;
      var started = false;
      function chooseVoice() {
        var voices = synth.getVoices ? synth.getVoices() : [];
        var prefix = targetLang.split("-")[0].toLowerCase();
        var matches = voices.filter(function (voice) { return String(voice.lang || "").toLowerCase().indexOf(prefix) === 0; });
        matches.sort(function (x, y) {
          function score(v) { var n=String(v.name||"").toLowerCase(); return (/natural|enhanced|premium/.test(n)?4:0)+(/google/.test(n)?2:0)+(/network/.test(n)?1:0); }
          return score(y)-score(x);
        });
        if (matches.length) utterance.voice = matches[0];
      }
      function startSpeech() {
        if (started) return; started = true;
        try { chooseVoice(); synth.resume(); synth.speak(utterance); }
        catch (_) { speechStatus.textContent = "Your phone could not start voice playback. Check media volume and try Listen again."; }
      }
      utterance.onstart = function () { speechStatus.textContent = "Speaking reply…"; };
      utterance.onend = function () { speechStatus.textContent = "Voice finished. Tap Listen to replay."; };
      utterance.onerror = function (event) {
        var reason = event && event.error ? String(event.error) : "";
        speechStatus.textContent = reason === "not-allowed"
          ? "Allow audio playback in your browser, then tap Listen again."
          : "Your phone could not play this voice. Check media volume or enable Natural voice.";
      };
      var loaded = synth.getVoices ? synth.getVoices() : [];
      if (loaded.length) { startSpeech(); return true; }
      speechStatus.textContent = "Loading your phone’s voice…";
      var timer = setTimeout(startSpeech, 900);
      if (typeof synth.addEventListener === "function") {
        var onVoices = function () { clearTimeout(timer); synth.removeEventListener("voiceschanged", onVoices); startSpeech(); };
        synth.addEventListener("voiceschanged", onVoices);
      } else startSpeech();
      return true;
    }
  function requestTranscription(audio, mediaType) {
    var auth=currentSessionToken(); if(!auth)return Promise.reject(Error("session_required"));
    var headers={"Content-Type":"application/json"}; headers[auth[0]]=auth[1];
    return fetch("/api/runtime-config?mode=saathi-assist",{method:"POST",headers:headers,credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(30000),body:JSON.stringify({action:"transcribe",audio:audio,mediaType:mediaType,language:"auto",aiConsent:true})})
      .then(function(res){return res.json().then(function(data){if(!res.ok||typeof data.text!=="string")throw Error(data.error||"transcription_failed");return {text:data.text.trim(),language:/^(en|hi|or|od|bn|ta|te)$/i.test(data.language||"")?String(data.language).toLowerCase():""};});});
  }
  function requestLocalization(userText, replyText, actionLabel, language) {
    var auth=currentSessionToken(); if(!auth)return Promise.reject(Error("session_required"));
    var headers={"Content-Type":"application/json"}; headers[auth[0]]=auth[1];
    return fetch("/api/runtime-config?mode=saathi-assist",{method:"POST",headers:headers,credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(15000),body:JSON.stringify({action:"localize",message:userText,text:replyText,actionLabel:actionLabel||"",language:language||detectLanguageCode(userText,"auto"),aiConsent:true})})
      .then(function(res){return res.json().then(function(data){if(!res.ok||typeof data.reply!=="string")throw Error(data.error||"localization_failed");return data;});});
  }
  function requestSpeech(text, language) {
    var auth = currentSessionToken(); if (!auth) return Promise.reject(Error("session_required"));
    var headers = { "Content-Type": "application/json" }; headers[auth[0]] = auth[1];
    var locale = String(language || detectLanguageCode(text, "en")).toLowerCase();
    return fetch("/api/runtime-config?mode=saathi-assist", { method:"POST", headers:headers, credentials:"same-origin", cache:"no-store", signal:AbortSignal.timeout(33000), body:JSON.stringify({ action:"speech", text:text, language:locale, aiConsent:true }) })
      .then(function (res) { if (!res.ok || !/^audio\//i.test(res.headers.get("content-type") || "")) throw Error("voice_unavailable"); return res.blob(); })
      .then(function (blob) { if (!blob.size) throw Error("empty_audio"); var audio=document.createElement("audio"); audio.src=URL.createObjectURL(blob); return audio; });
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
    updateMicLabel();
    launcher.setAttribute("aria-expanded", "true");
    document.body.classList.add("dbest-saathi-open");
    launcher.hidden = true;
    if (!messages.childElementCount) {
      var greetingLanguage = (localStorage.getItem("d2_lang") || "en").toLowerCase();
      var greetings = { en: "Namaste! How can I help you with DBest today?", hi: "Namaste! DBest mein aapko kis cheez mein madad chahiye?", or: "ନମସ୍କାର! DBest ବିଷୟରେ କେଉଁ ସାହାଯ୍ୟ ଦରକାର?", bn: "নমস্কার! DBest নিয়ে কীভাবে সাহায্য করতে পারি?", ta: "வணக்கம்! DBest-ல் என்ன உதவி வேண்டும்?", te: "నమస్కారం! DBest‌లో ఏ సహాయం కావాలి?" };
      addMessage(greetings[greetingLanguage] || greetings.en, "assistant", null, greetingLanguage);
    }
  }
  function shut() {
    panel.hidden = true;
    document.body.classList.remove("dbest-saathi-open");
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
  function openSectionHandoff(service) {
    shut();
    if (typeof window.openService !== "function") return false;
    window.openService(service);
    return true;
  }
  function normalizeSellerName(value) {
    return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }
  function openMarketplaceHandoff(type, search, items, vendorHint) {
    shut();
    if (typeof window.openService !== "function") return;
    window.openService("store");
    setTimeout(function () {
      if (typeof window.DBEST_SAATHI_OPEN_MARKETPLACE !== "function") return;
      window.DBEST_SAATHI_OPEN_MARKETPLACE(type, search);
      var requestedVendor = normalizeSellerName(vendorHint);
      if (requestedVendor) {
        var chips = Array.from(document.querySelectorAll(".vendorStrip .vendorChip"));
        var selected = chips.find(function (chip) {
          var label = normalizeSellerName(chip.textContent);
          return label !== "all vendors" && label.includes(requestedVendor);
        });
        if (!selected) {
          if (typeof window.toast === "function") window.toast("I couldn’t find the requested seller in this section. No different seller was added.");
          return;
        }
        selected.click();
      }
      if (!Array.isArray(items) || !items.length || typeof window.DBEST_SAATHI_PREPARE_CHECKOUT !== "function") return;
      var attempts = 0, timer = setInterval(function () {
        attempts++;
        var state = window.DBEST_SAATHI_VENDOR_OFFER_STATE;
        if (!state || state.type !== type || state.loading) {
          if (attempts >= 36) { clearInterval(timer); if (typeof window.toast === "function") window.toast("Nearby offers are still loading. Review the seller results and add a match to your cart."); }
          return;
        }
        clearInterval(timer);
        if (requestedVendor) {
          state.items = (Array.isArray(state.items) ? state.items : []).filter(function (offer) {
            return normalizeSellerName(offer.vendorName).includes(requestedVendor);
          });
          if (!state.items.length) {
            if (typeof window.toast === "function") window.toast("No nearby offer from the requested seller matches this item. No different seller was added.");
            return;
          }
        }
        Promise.resolve(window.DBEST_SAATHI_PREPARE_CHECKOUT(type, items)).then(function (ok) {
          if (!ok && typeof window.toast === "function") window.toast("I couldn’t match every requested item nearby. No partial order was added; review the results and try checkout.");
        }).catch(function (error) { console.warn("Genie marketplace handoff failed", error); });
      }, 300);
    }, 80);
  }
  function parseMarketItems(text) {
    var parts = String(text || "")
      .replace(/^\s*(?:(?:do you have|is there|are there|find(?: me)?|show(?: me)?|search(?: for)?|what is the price of|price of|available)\s+)/i, "")
      .replace(/\bchawal\b|चावल/giu,"rice").replace(/\bchini\b|चीनी/giu,"sugar")
      .replace(/\bdoodh\b|दूध/giu,"milk").replace(/\baata\b|आटा/giu,"atta")
      .replace(/\btel\b|तेल/giu,"oil").replace(/\bsabun\b|साबुन/giu,"soap")
      .split(/[,;+&]|\b(?:and|or|aur|evam)\b|और|तथा/giu);
    return parts.map(function (part) {
      var raw = String(part || "").trim();
      var vendorMatch = raw.match(/\s+\bfrom\b\s+(.+)$/i);
      var vendorHint = vendorMatch ? vendorMatch[1].trim().slice(0, 80) : "";
      var s = raw.replace(/\s+\bfrom\b\s+.+$/i, "")
        .replace(/\b(?:a|an|the|please|order|buy|purchase|get|deliver|send|i|we|want|need|some|my|home|grocery|groceries|marketplace|medicine|medicines|pharmacy|food|restaurant|electronics|checkout|cart|payment|mujhe|main|mere|ghar|ke|liye|karni|karna|hai|he|chahiye|dena|bhejo|mangwana|mangao|ऑर्डर|किराना|दवा|दवाइयाँ|दवाइयां|खरीदना|मंगवाना|मुझे|चाहिए|करनी|करना|है|घर|के लिए)\b/giu, " ")
        .replace(/:/g, " ").replace(/^[\s,-]+|[\s,-]+$/g, "").replace(/\s+/g, " ").trim(), qty = 1, m;
      m = s.match(/^\s*(\d+)\s*(?:x|×)\s*/i);
      if (m) { qty = Math.max(1, Math.min(50, Number(m[1]) || 1)); s = s.slice(m[0].length); }
      else {
        m = s.match(/^\s*(\d+)\s*(?:kg|kgs|l|ltr|litre|liter)\b\s*/i);
        if (m) { qty = Math.max(1, Math.min(50, Number(m[1]) || 1)); s = s.slice(m[0].length); }
        else {
          m = s.match(/^\s*(\d+)\s+/);
          if (m) { qty = Math.max(1, Math.min(50, Number(m[1]) || 1)); s = s.slice(m[0].length); }
          else {
            m = s.match(/\s+(\d+)\s*(?:kg|kgs|l|ltr|litre|liter)?\s*$/i);
            if (m) { qty = Math.max(1, Math.min(50, Number(m[1]) || 1)); s = s.slice(0, m.index); }
          }
        }
      }
      s = s
        .replace(/\b(?:i|we|please|mujhe|main|mere|ghar|ke|liye|want|need|to|order|buy|purchase|get|deliver|send|a|an|the|some|my|home|grocery|groceries|marketplace|of|medicine|medicines|pharmacy|food|restaurant|electronics|checkout|cart|payment|karni|karna|hai|he|chahiye|dena|bhejo|mangwana|mangao|item|items|product|products|thoda|kuch)\b/giu, " ")
        .replace(/(?:किराना|दवा|दवाइयाँ|दवाइयां|ऑर्डर|खरीदना|मंगवाना|मुझे|चाहिए|करनी|करना|है|घर|के लिए)/gu, " ")
        .replace(/\b\d+(?:\.\d+)?\s*(?:g|gm|gram|grams|ml|pcs?|pieces?|packs?|packets?|boxes?)\b/giu, " ")
        .replace(/\b(?:kg|kgs|g|gm|gram|grams|l|ltr|litre|liter|ml|pcs?|pieces?|packs?|packets?|boxes?)\b/giu, " ")
        .replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim();
      if (!s || s.length < 2 || /^(?:please|items?|products?)$/i.test(s)) return null;
      return { query: s.slice(0, 80), qty: qty, vendorHint: vendorHint };
    }).filter(Boolean).slice(0, 10);
  }
  function localizedCabText(language, key, pickup, drop, date, time) {
    var phrases = {
      route: { en: "Where should the cab pick you up, and where should it drop you?", hi: "कैब कहाँ से ले और कहाँ छोड़े?", bn: "ক্যাব কোথা থেকে নেবে এবং কোথায় নামাবে?", or: "କ୍ୟାବ୍ କେଉଁଠାରୁ ନେବ ଓ କେଉଁଠାରେ ଛାଡ଼ିବ?", ta: "கேப் எங்கிருந்து அழைத்துச் சென்று எங்கே இறக்க வேண்டும்?", te: "క్యాబ్ ఎక్కడి నుంచి తీసుకుని ఎక్కడ దించాలి?" },
      time: { en: "What pickup time should I use?", hi: "पिकअप का समय क्या रखें?", bn: "পিকআপের সময় কত রাখব?", or: "ପିକଅପ୍ ସମୟ କେତେ ରଖିବି?", ta: "பிக்-அப் நேரம் என்ன?", te: "పికప్ సమయం ఎంత?" },
      date: { en: "What date should I schedule it for? You can say today, tomorrow, or give a date.", hi: "किस तारीख़ के लिए बुक करूँ? आज, कल या तारीख़ बताएँ।", bn: "কোন তারিখে বুক করব? আজ, আগামীকাল বা একটি তারিখ বলুন।", or: "କେଉଁ ତାରିଖ ପାଇଁ ବୁକ୍ କରିବି? ଆଜି, ଆସନ୍ତାକାଲି କିମ୍ବା ତାରିଖ କୁହନ୍ତୁ।", ta: "எந்த தேதிக்கு திட்டமிட வேண்டும்? இன்று, நாளை அல்லது தேதியைச் சொல்லுங்கள்.", te: "ఏ తేదీకి షెడ్యూల్ చేయాలి? ఈరోజు, రేపు లేదా తేదీ చెప్పండి." },
      ready: { en: "I’ve prepared {pickup} to {drop} for {date} at {time}. The route and fare are being calculated. Review the vehicle and estimate in DBest before confirming.", hi: "मैंने {date} को {time} के लिए {pickup} से {drop} तक की कैब तैयार की है। DBest में रूट और किराया देखकर पुष्टि करें।", bn: "{date} তারিখে {time}-এর জন্য {pickup} থেকে {drop} পর্যন্ত ক্যাবের অনুরোধ তৈরি করেছি। DBest-এ রুট ও ভাড়া দেখে নিশ্চিত করুন।", or: "{date} ଦିନ {time} ପାଇଁ {pickup} ରୁ {drop} ପର୍ଯ୍ୟନ୍ତ କ୍ୟାବ୍ ଅନୁରୋଧ ପ୍ରସ୍ତୁତ। DBest ରେ ରୁଟ୍ ଓ ଭଡ଼ା ଯାଞ୍ଚ କରି ନିଶ୍ଚିତ କରନ୍ତୁ।", ta: "{date} அன்று {time}-க்கு {pickup} முதல் {drop} வரை கேப் கோரிக்கையைத் தயார் செய்துள்ளேன். DBest-ல் வழி மற்றும் கட்டணத்தைப் பார்த்து உறுதிப்படுத்துங்கள்.", te: "{date} తేదీ {time}కు {pickup} నుంచి {drop} వరకు క్యాబ్ అభ్యర్థన సిద్ధం చేశాను. DBestలో మార్గం, ఛార్జీ చూసి నిర్ధారించండి." }
    };
    var text = (phrases[key] && (phrases[key][language] || phrases[key].en)) || "";
    return text.replace("{pickup}", pickup || "").replace("{drop}", drop || "").replace("{date}", date || "").replace("{time}", time || "");
  }
  function openCabReview(pickup, drop, date, time) {
    shut();
    var draft = window.rideDraft || (window.rideDraft = { pickup: "", pickupCoords: null, drop: "", dropCoords: null, stops: [], distance: 0, schedule: "Now", selected: "" });
    draft.pickup = pickup; draft.pickupCoords = null; draft.drop = drop; draft.dropCoords = null;
    draft.scheduledDate = date; draft.scheduledTime = time;
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time)) {
      var scheduled = new Date(date + "T" + time);
      if (Number.isFinite(scheduled.getTime())) { draft.schedule = "Schedule Later"; draft.scheduledAt = scheduled.toISOString(); }
    }
    var target = new URL(makeUrl("car", { saathiPickup: pickup, saathiDrop: drop, saathiDate: date, saathiTime: time, saathiFindRides: "1" }), location.href);
    if (target.origin === location.origin && window.history && typeof window.history.replaceState === "function") window.history.replaceState(window.history.state, "", target.pathname + target.search + target.hash);
    var entry = window.DBEST_CAB_ENTRY_CAPTURE;
    if (!entry || typeof entry.open !== "function") { if (typeof window.toast === "function") window.toast("Cab booking could not open. Please retry."); return; }
    // The cab screen resolves both locations, calculates the real road route and fares,
    // then shows the available vehicle options. Never auto-select or confirm a vehicle.
    entry.open();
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
  function marketOrderAction(type, items, language) {
    var queries = items.map(function (item) { return item.query; });
    var total = items.map(function (item) { return (item.qty > 1 ? item.qty + " × " : "") + item.query; }).join(", ");
    var replies = {
      en: "I’ll look for " + total + " from eligible nearby sellers and prepare the DBest checkout. Review the matched items, quantities, address, delivery charge, and total; then continue to secure payment yourself.",
      hi: total + " ko paas ke eligible sellers mein dhoondhkar DBest checkout taiyar karunga. Mile hue items, quantity, address, delivery charge aur total check karke payment aap khud karein.",
      bn: total + " কাছাকাছি উপযুক্ত বিক্রেতাদের কাছে খুঁজে DBest checkout প্রস্তুত করব। পাওয়া পণ্য, পরিমাণ, ঠিকানা, delivery charge ও মোট দেখে payment আপনি নিজে সম্পন্ন করুন।",
      or: total + " ପାଇଁ ନିକଟସ୍ଥ ଉପଯୁକ୍ତ ବିକ୍ରେତା ଖୋଜି DBest checkout ପ୍ରସ୍ତୁତ କରିବି। ମିଳିଥିବା ସାମଗ୍ରୀ, ପରିମାଣ, ଠିକଣା, delivery charge ଓ ମୋଟ ଦେଖି payment ଆପଣ ନିଜେ କରନ୍ତୁ।",
      ta: total + " பொருட்களை அருகிலுள்ள விற்பனையாளர்களிடம் தேடி DBest checkout தயார் செய்கிறேன். கிடைத்த பொருட்கள், அளவு, முகவரி, delivery charge, மொத்தத்தை சரிபார்த்து payment-ஐ நீங்களே செய்யுங்கள்.",
      te: total + " కోసం సమీపంలోని విక్రేతల వద్ద వెతికి DBest checkout సిద్ధం చేస్తాను. దొరికిన వస్తువులు, పరిమాణం, చిరునామా, delivery charge, మొత్తం చూసి payment మీరు స్వయంగా చేయండి."
    };
    var labels = { en: "Find items & prepare checkout", hi: "Items dhoondhein aur checkout taiyar karein", bn: "পণ্য খুঁজুন ও checkout প্রস্তুত করুন", or: "ସାମଗ୍ରୀ ଖୋଜନ୍ତୁ ଓ checkout ପ୍ରସ୍ତୁତ କରନ୍ତୁ", ta: "பொருட்களைத் தேடி checkout தயார் செய்யவும்", te: "వస్తువులు వెతికి checkout సిద్ధం చేయండి" };
    language = language || "en";
    return {
      reply: replies[language] || replies.en,
      action: { autoStart: true, label: labels[language] || labels.en, run: function () {
        openMarketplaceHandoff(type, queries.join(" "), items, items.map(function (item) { return item.vendorHint || ""; }).find(Boolean) || "");
      } }
    };
  }
  function isCab(text) { return /\b(cab|taxi|ride|book\s+(?:me\s+)?(?:a\s+)?car)\b|कैब|टैक्सी|ସାଥୀ|ক্যাব|டாக்ஸி|క్యాబ్/iu.test(text); }
  function partnerHomeUrl(id) {
    try {
      var link = window.DBEST_UNIVERSAL_DEEPLINKS && window.DBEST_UNIVERSAL_DEEPLINKS.linkFor
        ? window.DBEST_UNIVERSAL_DEEPLINKS.linkFor(id, 0) : null;
      if (!link || !link.url) return "";
      var url = new URL(link.url, location.origin);
      url.pathname = "/";
      url.hash = "";
      return url.toString();
    } catch (_) { return ""; }
  }
  function openPartnerHomepage(id) {
    var url = partnerHomeUrl(id);
    if (url) window.open(url, "_blank", "noopener");
  }
  function prefillServiceForm(values) {
    var form = document.querySelector(".serviceFormPage form.serviceFormCard");
    if (!form || !values) return;
    Object.keys(values).forEach(function (name) {
      var field = form.elements.namedItem(name), value = values[name];
      if (!field || field.type === "file" || value === undefined || value === null || value === "") return;
      if (field.tagName === "SELECT") {
        var wanted = String(value).toLowerCase();
        var option = Array.from(field.options).find(function (item) {
          return String(item.value || item.textContent || "").trim().toLowerCase() === wanted ||
            String(item.textContent || "").trim().toLowerCase() === wanted;
        });
        if (option) field.value = option.value;
      } else field.value = String(value);
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
  function partnerHandoff(kind, language) {
    var copy = {
      insurance: {
        en: ["I’m opening InsuranceDekho. Review the available policies, coverage, exclusions, waiting periods, and premiums there.", "Continue to InsuranceDekho"],
        hi: ["मैं InsuranceDekho खोल रहा हूँ। वहाँ उपलब्ध पॉलिसियाँ, कवरेज, अपवाद, प्रतीक्षा अवधि और प्रीमियम देखें।", "InsuranceDekho खोलें"],
        bn: ["InsuranceDekho খুলছি। সেখানে উপলব্ধ পলিসি, কভারেজ, বর্জন, অপেক্ষার সময় এবং প্রিমিয়াম দেখে নিন।", "InsuranceDekho খুলুন"],
        or: ["InsuranceDekho ଖୋଲୁଛି। ସେଠାରେ ଉପଲବ୍ଧ ପଲିସି, କଭରେଜ୍, ବାଦ, ଅପେକ୍ଷା ସମୟ ଓ ପ୍ରିମିୟମ୍ ଦେଖନ୍ତୁ।", "InsuranceDekho ଖୋଲନ୍ତୁ"],
        ta: ["InsuranceDekho-ஐத் திறக்கிறேன். அங்கு உள்ள பாலிசிகள், கவரேஜ், விலக்குகள், காத்திருப்பு காலம், பிரீமியம் ஆகியவற்றைப் பாருங்கள்.", "InsuranceDekho திறக்கவும்"],
        te: ["InsuranceDekho తెరుస్తున్నాను. అక్కడ పాలసీలు, కవరేజ్, మినహాయింపులు, వేచిచూడాల్సిన కాలం, ప్రీమియం చూడండి.", "InsuranceDekho తెరవండి"]
      },
      mf: {
        en: ["I’m opening NJ Wealth. Review the available mutual fund information and official documents there; Genie won’t choose or place an investment.", "Continue to NJ Wealth"],
        hi: ["मैं NJ Wealth खोल रहा हूँ। वहाँ म्यूचुअल फंड की जानकारी और आधिकारिक दस्तावेज़ देखें। Genie आपके लिए निवेश नहीं चुनेगा या करेगा।", "NJ Wealth खोलें"],
        bn: ["NJ Wealth খুলছি। সেখানে মিউচুয়াল ফান্ডের তথ্য ও নথি দেখুন। Genie আপনার হয়ে বিনিয়োগ বেছে নেবে বা করবে না।", "NJ Wealth খুলুন"],
        or: ["NJ Wealth ଖୋଲୁଛି। ସେଠାରେ ମ୍ୟୁଚୁଆଲ୍ ଫଣ୍ଡ ସୂଚନା ଓ ଅଧିକାରିକ ଦଲିଲ ଦେଖନ୍ତୁ। Genie ଆପଣଙ୍କ ପାଇଁ ନିବେଶ ବାଛିବ ନାହିଁ କିମ୍ବା କରିବ ନାହିଁ।", "NJ Wealth ଖୋଲନ୍ତୁ"],
        ta: ["NJ Wealth-ஐத் திறக்கிறேன். அங்கு மியூச்சுவல் ஃபண்ட் தகவல் மற்றும் அதிகாரப்பூர்வ ஆவணங்களைப் பாருங்கள். Genie உங்களுக்காக முதலீட்டைத் தேர்வு செய்யாது.", "NJ Wealth திறக்கவும்"],
        te: ["NJ Wealth తెరుస్తున్నాను. అక్కడ మ్యూచువల్ ఫండ్ సమాచారం, అధికారిక పత్రాలను పరిశీలించండి. Genie మీ తరఫున పెట్టుబడిని ఎంచుకోదు.", "NJ Wealth తెరవండి"]
      },
      flights: {
        en: ["I’m opening DBestfly for flights, hotels, and holiday packages. Review live availability and prices there before continuing.", "Continue to DBestfly"],
        hi: ["मैं उड़ानों, होटलों और हॉलिडे पैकेज के लिए DBestfly खोल रहा हूँ। आगे बढ़ने से पहले वहाँ उपलब्धता और कीमतें देखें।", "DBestfly खोलें"],
        bn: ["ফ্লাইট, হোটেল ও হলিডে প্যাকেজের জন্য DBestfly খুলছি। এগোনোর আগে সেখানে উপলভ্যতা ও দাম দেখে নিন।", "DBestfly খুলুন"],
        or: ["ବିମାନ, ହୋଟେଲ୍ ଓ ଛୁଟି ପ୍ୟାକେଜ୍ ପାଇଁ DBestfly ଖୋଲୁଛି। ଆଗକୁ ବଢ଼ିବା ପୂର୍ବରୁ ଉପଲବ୍ଧତା ଓ ଦାମ ଦେଖନ୍ତୁ।", "DBestfly ଖୋଲନ୍ତୁ"],
        ta: ["விமானம், ஹோட்டல், விடுமுறைப் பேக்கேஜ்களுக்கு DBestfly-ஐத் திறக்கிறேன். தொடரும் முன் கிடைக்கும் வசதிகளையும் விலையையும் பாருங்கள்.", "DBestfly திறக்கவும்"],
        te: ["విమానాలు, హోటళ్లు, హాలిడే ప్యాకేజీల కోసం DBestfly తెరుస్తున్నాను. కొనసాగించే ముందు అందుబాటు, ధరలను చూడండి.", "DBestfly తెరవండి"]
      }
    };
    var entry = copy[kind], chosen = entry && (entry[language] || entry.en);
    if (!chosen) return { reply: "", action: null };
    var id = kind === "insurance" ? "insurance" : kind === "mf" ? "mf" : "flights";
    return { reply: chosen[0], action: { autoStart: true, label: chosen[1], run: function () { shut(); if (typeof window.externalGo === "function") window.externalGo(id, "/"); else openPartnerHomepage(id); } } };
  }
  function serviceFormHandoff(id, index, title, values, language) {
    return {
      reply: language === "hi" ? title + " फॉर्म DBest में खुला है। विवरण और दस्तावेज़ भरें, शुल्क और आवेदन की समीक्षा करें। भुगतान की पुष्टि आप करेंगे।" : language === "bn" ? title + " ফর্ম DBest-এ খুলেছে। তথ্য ও নথি যোগ করে ফি এবং আবেদন দেখে নিন। পেমেন্ট আপনি নিশ্চিত করবেন।" : language === "or" ? title + " ଫର୍ମ DBest ରେ ଖୋଲିଛି। ବିବରଣୀ ଓ ଦଲିଲ ଯୋଡ଼ି ଶୁଳ୍କ ଏବଂ ଆବେଦନ ଯାଞ୍ଚ କରନ୍ତୁ। ପେମେଣ୍ଟ ଆପଣ ନିଶ୍ଚିତ କରିବେ।" : language === "ta" ? title + " படிவம் DBest-ல் திறக்கப்பட்டுள்ளது. விவரங்கள், ஆவணங்கள் சேர்த்து கட்டணம் மற்றும் விண்ணப்பத்தைச் சரிபார்க்கவும். கட்டணத்தை நீங்களே உறுதிப்படுத்துங்கள்." : language === "te" ? title + " ఫారమ్ DBestలో తెరవబడింది. వివరాలు, పత్రాలు జోడించి ఫీజు, దరఖాస్తు పరిశీలించండి. చెల్లింపును మీరే నిర్ధారించండి." : "I’ve opened the " + title + " form in DBest. Add any required details and documents, review the displayed fee and application, then submit to reach secure payment. You decide whether to pay.",
      action: {
        autoStart: true,
        label: language === "hi" ? title + " फॉर्म देखें" : language === "bn" ? title + " ফর্ম দেখুন" : language === "or" ? title + " ଫର୍ମ ଦେଖନ୍ତୁ" : language === "ta" ? title + " படிவத்தைப் பாருங்கள்" : language === "te" ? title + " ఫారమ్ చూడండి" : "Review " + title + " form",
        run: function () {
          shut();
          if (typeof window.openContentForm === "function") {
            window.openContentForm(id, index);
            setTimeout(function () { prefillServiceForm(values || {}); }, 40);
          } else if (typeof window.openService === "function") {
            window.openService(id);
            setTimeout(function () {
              if (typeof window.openContentForm === "function") {
                window.openContentForm(id, index);
                setTimeout(function () { prefillServiceForm(values || {}); }, 40);
              }
            }, 300);
          }
        }
      }
    };
  }
  function homeServiceMatch(text) {
    var s = String(text || "").toLowerCase();
    if (/\b(maid|house ?help|cleaner|cleaning|cook|cooking help)\b|कामवाली|सफाई/u.test(s)) return { index: 0, request: /regular|daily|रोज/u.test(s) ? "Regular House Help" : /utensil|बर्तन/u.test(s) ? "Utensils / Cleaning" : /cook|cooking|रसोइ/u.test(s) ? "Cooking Assistance" : /clean|सफाई/u.test(s) ? "One-time House Cleaning" : "Other" };
    if (/\b(electrician|electrical work|wiring|mcb|socket|switch|fan repair)\b|इलेक्ट्रीशियन|बिजली/u.test(s)) return { index: 1, request: /power|mcb|बिजली/u.test(s) ? "Power / MCB Issue" : /switch|socket/u.test(s) ? "Switch / Socket Repair" : /fan|light/u.test(s) ? "Fan / Light Repair" : /wiring/u.test(s) ? "New Wiring" : /install/u.test(s) ? "Installation Work" : "Other" };
    if (/\b(plumber|plumbing|pipe leak|tap repair|drain)\b|प्लंबर|नल|पाइप/u.test(s)) return { index: 2, request: /leak|leaking|लीक/u.test(s) ? "Water Leakage" : /tap|shower/u.test(s) ? "Tap / Shower Repair" : /toilet/u.test(s) ? "Toilet Repair" : /drain|block/u.test(s) ? "Drain Blockage" : /tank|motor/u.test(s) ? "Water Tank / Motor Line" : /install|fitting/u.test(s) ? "Pipe Fitting" : "Other" };
    if (/\b(refrigerator|fridge)\b|फ्रिज|रेफ्रिजरेटर/u.test(s)) return { index: 3, request: /not cooling|cooling issue|ठंडा/u.test(s) ? "Not Cooling" : /ice|frost/u.test(s) ? "Excess Ice / Frost" : /leak/u.test(s) ? "Water Leakage" : /compressor|noise/u.test(s) ? "Compressor / Noise Issue" : /gas/u.test(s) ? "Gas / Cooling Check" : "General Service" };
    if (/\b(ac service|ac repair|air conditioner|ac mechanic|air conditioning)\b|एसी|एयर कंडीशन/u.test(s)) return { index: 4, request: /install/u.test(s) ? "Installation" : /uninstall/u.test(s) ? "Uninstallation" : /not cooling|cooling issue|ठंडा/u.test(s) ? "Not Cooling" : /leak/u.test(s) ? "Water Leakage" : /gas/u.test(s) ? "Gas / Cooling Check" : /noise|electrical/u.test(s) ? "Noise / Electrical Issue" : "AC General Service" };
    return null;
  }
  function homeServiceHandoff(match, language) {
    var names = {
      en: ["Maid / House Help", "Electrician", "Plumber", "Refrigerator Mechanic", "AC Mechanic"],
      hi: ["घरेलू सहायक", "इलेक्ट्रीशियन", "प्लंबर", "फ्रिज मैकेनिक", "AC मैकेनिक"],
      bn: ["গৃহসহায়ক", "ইলেকট্রিশিয়ান", "প্লাম্বার", "ফ্রিজ মেকানিক", "এসি মেকানিক"],
      or: ["ଘରୋଇ ସହାୟକ", "ଇଲେକ୍ଟ୍ରିସିଆନ୍", "ପ୍ଲମ୍ବର୍", "ଫ୍ରିଜ୍ ମେକାନିକ୍", "ଏସି ମେକାନିକ୍"],
      ta: ["வீட்டு உதவியாளர்", "எலக்ட்ரீஷியன்", "பிளம்பர்", "குளிர்சாதனப் பெட்டி மெக்கானிக்", "ஏசி மெக்கானிக்"],
      te: ["గృహ సహాయకుడు", "ఎలక్ట్రీషియన్", "ప్లంబర్", "ఫ్రిజ్ మెకానిక్", "ఏసీ మెకానిక్"]
    };
    var copy = {
      en: ["I’ve opened the {service} request. There is no upfront service charge. Review the address, visit time, issue, and any applicable charge before submitting.", "Open {service} request"],
      hi: ["मैंने {service} सेवा अनुरोध खोला है। पहले से कोई सेवा शुल्क नहीं है। भेजने से पहले पता, समय, समस्या और लागू शुल्क जाँचें।", "{service} अनुरोध खोलें"],
      bn: ["আমি {service} পরিষেবার অনুরোধ খুলেছি। আগে থেকে কোনো পরিষেবা চার্জ নেই। জমা দেওয়ার আগে ঠিকানা, সময়, সমস্যা ও প্রযোজ্য চার্জ দেখে নিন।", "{service} অনুরোধ খুলুন"],
      or: ["ମୁଁ {service} ସେବା ଅନୁରୋଧ ଖୋଲିଛି। ପୂର୍ବରୁ କୌଣସି ସେବା ଶୁଳ୍କ ନାହିଁ। ଦାଖଲ ପୂର୍ବରୁ ଠିକଣା, ସମୟ, ସମସ୍ୟା ଓ ଲାଗୁ ଶୁଳ୍କ ଯାଞ୍ଚ କରନ୍ତୁ।", "{service} ଅନୁରୋଧ ଖୋଲନ୍ତୁ"],
      ta: ["{service} சேவை கோரிக்கையைத் திறந்துள்ளேன். முன்பணம் சேவை கட்டணம் இல்லை. சமர்ப்பிக்கும் முன் முகவரி, வருகை நேரம், பிரச்சினை மற்றும் பொருந்தும் கட்டணத்தைச் சரிபார்க்கவும்.", "{service} கோரிக்கையைத் திறக்கவும்"],
      te: ["{service} సేవా అభ్యర్థనను తెరిచాను. ముందస్తు సేవా ఛార్జీ లేదు. సమర్పించే ముందు చిరునామా, సమయం, సమస్య, వర్తించే ఛార్జీని పరిశీలించండి.", "{service} అభ్యర్థన తెరవండి"]
    };
    var service = (names[language] || names.en)[match.index], text = (copy[language] || copy.en);
    return {
      reply: text[0].replace("{service}", service),
      action: {
        autoStart: true,
        label: text[1].replace("{service}", service),
        run: function () {
          shut();
          var openForm = function () {
            var controller = window.DBEST_HYPERLOCAL_HOME;
            if (controller && typeof controller.open === "function") {
              controller.open(match.index);
              setTimeout(function () {
                var serviceForm = document.querySelector(".serviceFormPage form.serviceFormCard");
                var request = serviceForm && serviceForm.elements.namedItem("requestType");
                if (request) {
                  request.value = match.request;
                  request.dispatchEvent(new Event("change", { bubbles: true }));
                }
              }, 40);
            }
          };
          openForm();
        }
      }
    };
  }
  function internalFormMatch(text, formHint) {
    var s = String(text || "").toLowerCase();
    if (/\b(pan)\b|पैन/u.test(s)) return { id: "govt", index: 0, title: "PAN Application", values: { applicationType: /correct|update|correction/u.test(s) ? "Correction / Update" : /reprint/u.test(s) ? "Reprint" : "New PAN" } };
    if (/\b(driving licen[cs]e|learner.?s? licen[cs]e|dl application)\b|ड्राइविंग लाइसेंस|लर्नर लाइसेंस/u.test(s)) return { id: "govt", index: 1, title: "Driving Licence", values: { serviceType: /renew/u.test(s) ? "Renewal" : /duplicate/u.test(s) ? "Duplicate" : /address change/u.test(s) ? "Address Change" : /learner/u.test(s) ? "Learner Licence" : "New Permanent DL" } };
    if (/\b(itr|income tax return|tax return)\b|आईटीआर/u.test(s)) return { id: "govt", index: 2, title: "ITR Filing", values: {} };
    if (/\b(certificate|caste certificate|income certificate|residence certificate|ews certificate)\b|प्रमाणपत्र/u.test(s)) return { id: "govt", index: 3, title: "Certificates", values: { certificateType: /caste/u.test(s) ? "Caste" : /income/u.test(s) ? "Income" : /residence/u.test(s) ? "Residence" : /ews/u.test(s) ? "EWS" : "Other" } };
    if (/\b(personal loan|business loan|home loan|loan application|loan)\b|लोन/u.test(s)) return { id: "loans", index: /business/u.test(s) ? 1 : /home/u.test(s) ? 2 : 0, title: /business/u.test(s) ? "Business Loan" : /home/u.test(s) ? "Home Loan" : "Personal Loan", values: {} };
    if (/\b(job application|apply for a job|apply for job)\b|नौकरी के लिए आवेदन/u.test(s)) return { id: "jobs", index: 1, title: "Job Application", values: {} };
    if (/\b(job search|find (?:me )?a job|looking for (?:a )?job)\b|नौकरी ढूंढ/u.test(s)) return { id: "jobs", index: 0, title: "Job Search", values: {} };
    if (/\b(pnr|train booking|book (?:me )?(?:a )?train|rail booking|rail ticket)\b|पीएनआर|ट्रेन टिकट/u.test(s)) return { id: "rail", index: /pnr/u.test(s) ? 1 : 0, title: /pnr/u.test(s) ? "PNR Assistance" : "Rail Booking", values: {} };
    if (/\b(mobile repair|phone repair|repair my phone)\b|मोबाइल रिपेयर|फोन रिपेयर/u.test(s)) return { id: "repair", index: 0, title: "Mobile Repair", values: {} };
    if (/\b(appliance repair|washing machine repair|repair my washing machine)\b|वॉशिंग मशीन/u.test(s)) return { id: "repair", index: 2, title: "Appliance Repair", values: {} };
    if (/\b(ac repair|ac service)\b|एसी सर्विस/u.test(s)) return { id: "repair", index: 1, title: "AC Service", values: {} };
    if (/\b(forms?|applications?)\b|फॉर्म/u.test(s)) return { id: "govt", index: null, title: "DBest Forms", values: null };
    // Resolve any active first-party application form from the DBest service catalogue.
    // External partner portals remain deliberate handoffs and are excluded here.
    var hints = [String(formHint || ""), String(text || "")].map(function (v) {
      return v.toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^\\p{L}\\p{N}]+/gu, " ").trim();
    }).filter(Boolean);
    var catalogue = typeof services !== "undefined" && Array.isArray(services) ? services : [];
    for (var si = 0; si < catalogue.length; si++) {
      var item = catalogue[si], id = String(item && item[0] || "");
      if (!id || ["insurance", "flights", "travel", "mf"].indexOf(id) >= 0) continue;
      try { if (typeof serviceVisible === "function" && !serviceVisible(id)) continue; } catch (_) {}
      var options = Array.isArray(item && item[5]) ? item[5] : [];
      for (var oi = 0; oi < options.length; oi++) {
        var label = String(options[oi] || ""), normalized = label.toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^\\p{L}\\p{N}]+/gu, " ").trim();
        if (!normalized) continue;
        var matched = hints.some(function (hint) {
          return hint === normalized || hint.indexOf(normalized) >= 0 || normalized.indexOf(hint) >= 0;
        });
        if (matched) return { id: id, index: oi, title: label, values: {} };
      }
    }
    return null;
  }
  function handoff(text, context) {
    var lower = text.toLowerCase();
    if ((context.role === "customer" || context.role === "visitor") && pendingMarket) {
      var followupItems = parseMarketItems(text);
      if (followupItems.length) { var marketType = pendingMarket.type; pendingMarket = null; return marketOrderAction(marketType, followupItems, detectLanguageCode(text, "en")); }
    }
    if (context.role === "customer" || context.role === "visitor") {
      var requestLanguage = detectLanguageCode(text, String(localStorage.getItem("d2_lang") || "en").toLowerCase());
      if (/\b(membership|member(?:ship)? plans?|member details|membership details|membership benefits|membership fee|membership price|membership cost)\b|सदস্যতা|सदस्यता|உறுப்பினர்|సభ్యత్వం|ಸದಸ್ಯತ್ವ|sadasyata/iu.test(lower)) {
        var membershipReplies = {
          hi: "DBest में Starter मुफ़्त है (बिना KYC और शुल्क; इसमें वॉलेट, कैशबैक या भुगतान नहीं हैं)। Guest ₹49/वर्ष, Promoter ₹299/वर्ष, Prime ₹599 आजीवन और Leader ₹999 आजीवन है। Promoter promotion और earning के लिए, Prime growth और team के लिए, तथा Leader network leadership के लिए है; कमाई की गारंटी नहीं है। नीचे पूरी तुलना देखें।",
          en: "Starter is free (no KYC or fee; no wallet, cashback, or payouts). Guest is ₹49/year, Promoter ₹299/year, Prime ₹599 lifetime, and Leader ₹999 lifetime. Promoter is for promoting and earning, Prime for growth and team, and Leader for network leadership; earnings are not guaranteed. Tap below for the full comparison.",
          bn: "DBest-এ Starter বিনামূল্যে (KYC বা ফি নেই; wallet, cashback বা payout নেই)। Guest ₹49/বছর, Promoter ₹299/বছর, Prime ₹599 আজীবন এবং Leader ₹999 আজীবন। Promoter promotion ও earning-এর জন্য, Prime growth ও team-এর জন্য এবং Leader network leadership-এর জন্য; আয়ের নিশ্চয়তা নেই। বিস্তারিত তুলনা দেখতে নিচে ট্যাপ করুন।",
          or: "DBest ରେ Starter ମାଗଣା (KYC କିମ୍ବା ଶୁଳ୍କ ନାହିଁ; wallet, cashback କିମ୍ବା payout ନାହିଁ)। Guest ₹49/ବର୍ଷ, Promoter ₹299/ବର୍ଷ, Prime ₹599 ଆଜୀବନ ଏବଂ Leader ₹999 ଆଜୀବନ। Promoter promotion ଓ earning ପାଇଁ, Prime growth ଓ team ପାଇଁ ଏବଂ Leader network leadership ପାଇଁ; ଆୟର ନିଶ୍ଚିତତା ନାହିଁ। ପୂରା ତୁଳନା ପାଇଁ ତଳେ ଟାପ୍ କରନ୍ତୁ।",
          ta: "DBest-இல் Starter இலவசம் (KYC அல்லது கட்டணம் இல்லை; wallet, cashback, payout இல்லை). Guest ₹49/ஆண்டு, Promoter ₹299/ஆண்டு, Prime ₹599 வாழ்நாள், Leader ₹999 வாழ்நாள். Promoter promotion மற்றும் earning-க்கு, Prime growth மற்றும் team-க்கு, Leader network leadership-க்கு; வருமானம் உறுதி செய்யப்படாது. முழு ஒப்பீட்டிற்கு கீழே தட்டவும்.",
          te: "DBestలో Starter ఉచితం (KYC లేదా ఫీజు లేదు; wallet, cashback, payouts లేవు). Guest ₹49/సంవత్సరం, Promoter ₹299/సంవత్సరం, Prime ₹599 జీవితకాలం, Leader ₹999 జీవితకాలం. Promoter promotion, earning కోసం; Prime growth, team కోసం; Leader network leadership కోసం. ఆదాయం హామీ కాదు. పూర్తి పోలిక కోసం కింద నొక్కండి."
        };
        var membershipLabels = { hi: "Membership plans dekhein", en: "View membership plans", bn: "সদস্যতার প্ল্যান দেখুন", or: "ସଦସ୍ୟତା ଯୋଜନା ଦେଖନ୍ତୁ", ta: "உறுப்பினர் திட்டங்களைப் பார்க்கவும்", te: "సభ్యత్వ ప్లాన్లు చూడండి" };
        var membershipAdviceReplies = {
          hi: "अगर आप DBest में नए हैं, तो मुफ़्त Starter से शुरुआत करें। केवल सेवाओं के लिए Guest ₹49/वर्ष है। प्रचार के लिए Promoter ₹299/वर्ष, टीम और विकास के लिए Prime ₹599 आजीवन, और नेटवर्क नेतृत्व के लिए Leader ₹999 आजीवन है। कमाई की गारंटी नहीं है।",
          en: "If you’re new to DBest, start with free Starter. For services only, Guest is ₹49/year. Choose Promoter ₹299/year for promotion, Prime ₹599 lifetime for growth/team, or Leader ₹999 lifetime for network leadership. Earnings aren’t guaranteed.",
          bn: "DBest-এ নতুন হলে বিনামূল্যের Starter দিয়ে শুরু করুন। শুধু পরিষেবার জন্য Guest ₹49/বছর। প্রচারের জন্য Promoter ₹299/বছর, growth/team-এর জন্য Prime ₹599 আজীবন, network leadership-এর জন্য Leader ₹999 আজীবন। আয় নিশ্চিত নয়।",
          or: "DBest ରେ ନୂଆ ହେଲେ ମାଗଣା Starter ରୁ ଆରମ୍ଭ କରନ୍ତୁ। କେବଳ ସେବା ପାଇଁ Guest ₹49/ବର୍ଷ। promotion ପାଇଁ Promoter ₹299/ବର୍ଷ, growth/team ପାଇଁ Prime ₹599 ଆଜୀବନ, network leadership ପାଇଁ Leader ₹999 ଆଜୀବନ। ଆୟ ନିଶ୍ଚିତ ନୁହେଁ।",
          ta: "DBest-க்கு புதியவர் என்றால் இலவச Starter-ல் தொடங்குங்கள். சேவைகள் மட்டும் வேண்டுமெனில் Guest ₹49/ஆண்டு. Promotion-க்கு Promoter ₹299/ஆண்டு, growth/team-க்கு Prime ₹599 வாழ்நாள், network leadership-க்கு Leader ₹999 வாழ்நாள். வருமானம் உறுதி இல்லை.",
          te: "DBest‌కు కొత్తవారైతే ఉచిత Starter‌తో ప్రారంభించండి. సేవలకే Guest ₹49/సంవత్సరం. promotion కోసం Promoter ₹299/సంవత్సరం, growth/team కోసం Prime ₹599 జీవితకాలం, network leadership కోసం Leader ₹999 జీవితకాలం. ఆదాయం హామీ కాదు."
        };
        var wantsAdvice = /\b(which|what|best|right|suit|for me|beneficial|recommend)\b|kaun|kaunsa|kaunsi|mere liye|achha|accha|achchi|faydemand|faaydemand|fayda|faayda|sujhav|कौन|मेरे लिए|मेरे लिये|लाभदायक|कौन सा|कौनसी|किसके लिए|कौन सा प्लान|কোনটি|எது|ఏది/u.test(lower);
        var membershipReply = wantsAdvice ? (membershipAdviceReplies[requestLanguage] || membershipAdviceReplies.en) : (membershipReplies[requestLanguage] || membershipReplies.en);
        return { reply: membershipReply, action: { autoStart: true, label: membershipLabels[requestLanguage] || membershipLabels.en, url: "/membership-choose-final.html?lang=" + encodeURIComponent(requestLanguage) } };
      }
      if (/\b(hotel|hotels|accommodation|stay|room booking)\b|होटल|हॉटेल/u.test(lower)) return partnerHandoff("flights", requestLanguage);
      if (/\b(tour packages?|holiday packages?|travel packages?|holiday)\b|टूर पैकेज|छुट्टी पैकेज/u.test(lower)) return partnerHandoff("flights", requestLanguage);
      if (/\b(flight|air ticket|book.{0,18}flight)\b|उड़ान|हवाई जहाज़|விமானம்|విమాన/u.test(lower)) return partnerHandoff("flights", requestLanguage);
      if (isCab(text) || pendingRide) {
        var route = routeFrom(text) || pendingRide;
        var time = parseTime(text) || pendingRide && pendingRide.time || "";
        var date = parseDate(text) || pendingRide && pendingRide.date || "";
        if (!route) { pendingRide = { time: time, date: date }; return { reply: localizedCabText(requestLanguage, "route") }; }
        if (!time) { pendingRide = { pickup: route.pickup, drop: route.drop, date: date }; return { reply: localizedCabText(requestLanguage, "time") }; }
        if (!date) { pendingRide = { pickup: route.pickup, drop: route.drop, time: time }; return { reply: localizedCabText(requestLanguage, "date") }; }
        pendingRide = null;
        return { reply: localizedCabText(requestLanguage, "ready", route.pickup, route.drop, date, time), action: { autoStart: true, label: ({en:"Review cab options",hi:"कैब विकल्प देखें",bn:"ক্যাবের বিকল্প দেখুন",or:"କ୍ୟାବ୍ ବିକଳ୍ପ ଦେଖନ୍ତୁ",ta:"கேப் விருப்பங்களைப் பாருங்கள்",te:"క్యాబ్ ఎంపికలు చూడండి"})[requestLanguage] || "Review cab options", run: function () { openCabReview(route.pickup, route.drop, date, time); } } };
      }
      if (/\b(order|buy|purchase|get|want|need)\b/i.test(lower) && /\b(biryani|pizza|burger|chow mein|noodles|fried rice|momos|dosa|idli|thali|paneer|chicken curry)\b/i.test(lower)) {
        var mealItems = parseMarketItems(text);
        if (mealItems.length) return marketOrderAction("restaurant", mealItems, requestLanguage);
      }
      if (/\b(mutual\s+funds?|sip|investment|invest|nj\s*wealth)\b|म्यूचुअल फंड|एसआईपी|सिप/u.test(lower)) return partnerHandoff("mf", requestLanguage);
      if (/\b(insurance|insurance\s+dekho|policy|claim)\b|बीमा|पॉलिसी/u.test(lower)) return partnerHandoff("insurance", requestLanguage);
      var homeTask = homeServiceMatch(text);
      if (homeTask) return homeServiceHandoff(homeTask, requestLanguage);
      var formTask = internalFormMatch(text);
      if (formTask && formTask.index !== null) return serviceFormHandoff(formTask.id, formTask.index, formTask.title, formTask.values, requestLanguage);
      if (formTask && formTask.index === null) {
        var formPrompts = {
          en: ["Which DBest form do you need? I can open PAN, Driving Licence, ITR, Certificates, Loans, Rail, Repair, or Job forms.", "Browse DBest forms"],
          hi: ["आपको कौन-सा DBest फॉर्म चाहिए? मैं PAN, Driving Licence, ITR, Certificates, Loans, Rail, Repair या Job फॉर्म खोल सकता हूँ।", "DBest फॉर्म देखें"],
          bn: ["আপনার কোন DBest ফর্মটি দরকার? PAN, Driving Licence, ITR, Certificates, Loans, Rail, Repair বা Job ফর্ম খুলতে পারি।", "DBest ফর্ম দেখুন"],
          or: ["ଆପଣଙ୍କୁ କେଉଁ DBest ଫର୍ମ ଦରକାର? PAN, Driving Licence, ITR, Certificates, Loans, Rail, Repair କିମ୍ବା Job ଫର୍ମ ଖୋଲିପାରିବି।", "DBest ଫର୍ମ ଦେଖନ୍ତୁ"],
          ta: ["எந்த DBest படிவம் தேவை? PAN, Driving Licence, ITR, Certificates, Loans, Rail, Repair அல்லது Job படிவத்தைத் திறக்கலாம்.", "DBest படிவங்களைப் பாருங்கள்"],
          te: ["మీకు ఏ DBest ఫారం కావాలి? PAN, Driving Licence, ITR, Certificates, Loans, Rail, Repair లేదా Job ఫారాన్ని తెరవగలను.", "DBest ఫారాలు చూడండి"]
        };
        var formPrompt = formPrompts[requestLanguage] || formPrompts.en;
        return { reply: formPrompt[0], action: { autoStart: true, label: formPrompt[1], run: function () { shut(); if (typeof window.openService === "function") window.openService("govt"); } } };
      }
      if (/\b(home job|home service|local service|electrician|plumber|maid|house help|refrigerator repair|ac repair)\b|बिजली|प्लंबर|कामवाली/u.test(lower)) {
        var jobPrompts = {
          en: ["Which local service do you need—electrician, plumber, maid / house help, refrigerator mechanic, or AC mechanic?", "Browse Home Jobs & Local Services"],
          hi: ["आपको कौन-सी स्थानीय सेवा चाहिए—इलेक्ट्रीशियन, प्लंबर, घरेलू सहायक, फ्रिज मैकेनिक या AC मैकेनिक?", "होम जॉब और स्थानीय सेवाएँ देखें"],
          bn: ["কোন স্থানীয় পরিষেবা দরকার—ইলেকট্রিশিয়ান, প্লাম্বার, গৃহসহায়ক, ফ্রিজ মেকানিক না এসি মেকানিক?", "হোম জব ও স্থানীয় পরিষেবা দেখুন"],
          or: ["ଆପଣଙ୍କୁ କେଉଁ ସ୍ଥାନୀୟ ସେବା ଦରକାର—ଇଲେକ୍ଟ୍ରିସିଆନ୍, ପ୍ଲମ୍ବର୍, ଘରୋଇ ସହାୟକ, ଫ୍ରିଜ୍ କିମ୍ବା ଏସି ମେକାନିକ୍?", "ହୋମ୍ ଜବ୍ ଓ ସ୍ଥାନୀୟ ସେବା ଦେଖନ୍ତୁ"],
          ta: ["எந்த உள்ளூர் சேவை தேவை—எலக்ட்ரீஷியன், பிளம்பர், வீட்டு உதவியாளர், ஃபிரிட்ஜ் மெக்கானிக் அல்லது ஏசி மெக்கானிக்?", "Home Jobs மற்றும் உள்ளூர் சேவைகளைப் பாருங்கள்"],
          te: ["ఏ స్థానిక సేవ కావాలి—ఎలక్ట్రీషియన్, ప్లంబర్, గృహ సహాయకుడు, ఫ్రిజ్ మెకానిక్ లేదా ఏసీ మెకానిక్?", "హోమ్ జాబ్స్, స్థానిక సేవలు చూడండి"]
        };
        var jobPrompt = jobPrompts[requestLanguage] || jobPrompts.en;
        return { reply: jobPrompt[0], action: { autoStart: true, label: jobPrompt[1], run: function () { shut(); if (typeof window.openService === "function") window.openService("jobs"); } } };
      }
      if (/\b(?:what|which|show|list|browse)\b.{0,24}\b(?:products?|catalogue|catalog)\b|\b(?:products?|catalogue|catalog)\b.{0,20}\bavailable\b/u.test(lower) && !/\b(iphone|samsung|xiaomi|redmi|oneplus|laptop|camera|headphones?|earbuds?|tablet)\b/i.test(lower)) {
        var storeReplies = { en: "I’m opening DBest Store so you can browse the current grocery, food, and digital-product catalogue.", hi: "DBest Store khol raha hoon. Wahan current kirana, food aur digital product catalogue browse karein.", bn: "DBest Store খুলছি। সেখানে বর্তমান grocery, food এবং digital-product catalogue দেখুন।", or: "DBest Store ଖୋଲୁଛି। ସେଠାରେ ଏବେର grocery, food ଓ digital-product catalogue ଦେଖନ୍ତୁ।", ta: "DBest Store-ஐத் திறக்கிறேன். அங்கு தற்போதைய grocery, food, digital product பட்டியலைப் பாருங்கள்.", te: "DBest Store తెరుస్తున్నాను. అక్కడ ప్రస్తుతం ఉన్న grocery, food, digital-product జాబితాను చూడండి." };
        var storeLabels = { en: "Browse DBest Store", hi: "DBest Store dekhein", bn: "DBest Store দেখুন", or: "DBest Store ଦେଖନ୍ତୁ", ta: "DBest Store பார்க்கவும்", te: "DBest Store చూడండి" };
        return { reply: storeReplies[requestLanguage] || storeReplies.en, action: { autoStart: true, label: storeLabels[requestLanguage] || storeLabels.en, run: function () { openSectionHandoff("store"); } } };
      }
      if (/\b(order|buy|purchase|grocery|groceries|medicine|medicines|pharmacy|food|marketplace|shop|checkout|cart|payment|available|availability|in stock|find|search|price of|do you have|iphone|samsung|laptop|headphones|earbuds|mobile)\b|ऑर्डर|खरीद|दवा|किराना/u.test(lower)) {
        var type = /\b(medicine|medicines|pharmacy|crocin|dolo|tablet|prescription)\b|दवा/u.test(lower) ? "medicine" : /\b(iphone|phone|laptop|electronics|headphones|earbuds|mobile|samsung|xiaomi|redmi|oneplus|tablet|camera)\b/i.test(lower) ? "electronics" : /\b(restaurant|food|meal|pizza)\b/i.test(lower) ? "restaurant" : "grocery";
        var items = parseMarketItems(text);
        if (!items.length) {
          pendingMarket = { type: type };
          return { reply: "Which exact items and quantities should I find? For example: “2 kg rice, 1 kg sugar, and 1 litre milk.” I’ll match available nearby sellers and take you to checkout for review." };
        }
        pendingMarket = null;
        return marketOrderAction(type, items, requestLanguage);
      }
      if (/\b(what is dbest|about dbest|dbest super platform|dbest services|what services|which services|products and services|what can genie|what can you do|dbest products?|product list|platform features)\b|डीबेस्ट क्या|डीबेस्ट की सेवाएं|डीबेस्ट की सेवाएँ/u.test(lower)) {
        var platformReplies = {
          hi: "DBest Super Platform में Cab bookings, Store (किराना, भोजन और डिजिटल उत्पाद), PAN/DL/ITR व प्रमाणपत्र, लोन सहायता, Rail, Repair, Community, Jobs, VAHAN, Wallet, Mutual Funds और अन्य सेवाएँ हैं। Insurance, Mutual Funds, Flights, Hotels और Holiday Packages के लिए partner page खुलता है। बताइए किस सेवा में मदद चाहिए।",
          en: "DBest Super Platform brings together cab bookings; Store (groceries, food, digital products); PAN/DL/ITR and certificates; loan assistance; rail; repairs; community; jobs; VAHAN; wallet; mutual funds; and more. Insurance, Mutual Funds, Flights, Hotels, and Holiday Packages open partner pages. Tell me which service you want help with.",
          bn: "DBest Super Platform-এ cab booking, Store (মুদিখানা, খাবার ও digital product), PAN/DL/ITR ও certificate, loan সহায়তা, rail, repair, community, jobs, VAHAN, wallet, mutual funds এবং আরও পরিষেবা রয়েছে। Insurance, Mutual Funds, Flights, Hotels ও Holiday Packages-এর জন্য partner page খোলে। কোন পরিষেবায় সাহায্য চান বলুন।",
          or: "DBest Super Platform ରେ cab booking, Store (କିରାଣା, ଖାଦ୍ୟ ଓ digital product), PAN/DL/ITR ଓ certificate, loan ସହାୟତା, rail, repair, community, jobs, VAHAN, wallet, mutual funds ଏବଂ ଅନ୍ୟ ସେବା ରହିଛି। Insurance, Mutual Funds, Flights, Hotels ଓ Holiday Packages ପାଇଁ partner page ଖୋଲେ। କେଉଁ ସେବାରେ ସାହାଯ୍ୟ ଚାହୁଁଛନ୍ତି କୁହନ୍ତୁ।",
          ta: "DBest Super Platform-ல் cab booking, Store (மளிகை, உணவு, digital products), PAN/DL/ITR மற்றும் certificates, loan உதவி, rail, repair, community, jobs, VAHAN, wallet, mutual funds மற்றும் பல சேவைகள் உள்ளன. Insurance, Mutual Funds, Flights, Hotels, Holiday Packages ஆகியவை partner page-ஐ திறக்கும். எந்த சேவையில் உதவி வேண்டும் என்று சொல்லுங்கள்.",
          te: "DBest Super Platformలో cab booking, Store (కిరాణా, ఆహారం, digital products), PAN/DL/ITR మరియు certificates, loan సహాయం, rail, repair, community, jobs, VAHAN, wallet, mutual funds వంటి సేవలు ఉన్నాయి. Insurance, Mutual Funds, Flights, Hotels, Holiday Packages కోసం partner page తెరుచుకుంటుంది. ఏ సేవలో సహాయం కావాలో చెప్పండి."
        };
        return { reply: platformReplies[requestLanguage] || platformReplies.en };
      }
      var sectionMap = [
        { re: /\b(wallet|cashback|rewards?|wallet balance)\b|वॉलेट|कैशबैक|इनाम/u, id: "wallet", label: "Wallet", hindi: "Wallet", desc: "DBest wallet section has rewards and cashback options; check your account for your current balance and eligibility.", descHi: "DBest Wallet mein rewards aur cashback ke options hain; current balance aur eligibility apne account mein dekhein." },
        { re: /\b(vahan|vehicle registration|vehicle documentation|rc transfer|rc renewal)\b|वाहन|आरसी|गाड़ी के कागज़/u, id: "vahan", label: "VAHAN services", hindi: "VAHAN services", desc: "DBest VAHAN section is for vehicle registration and RC/documentation assistance.", descHi: "DBest VAHAN section vehicle registration aur RC/documentation assistance ke liye hai." },
        { re: /\b(friendz|community|local partner network)\b|कम्युनिटी|समुदाय/u, id: "friends", label: "Friendz Network", hindi: "Friendz Network", desc: "Friendz Network connects users with DBest community and local-network options.", descHi: "Friendz Network DBest community aur local network ke options deta hai." },
        { re: /\b(repair shop|repairing shop|repair service|appliance repair)\b|रिपेयरिंग शॉप|मरम्मत सेवा/u, id: "repair", label: "Repairing Shop", hindi: "Repairing Shop", desc: "DBest Repairing Shop offers phone, AC, and appliance repair request flows.", descHi: "DBest Repairing Shop phone, AC aur appliance repair requests ke liye hai." },
        { re: /\b(rail service|confirm rail|rail booking|train ticket|pnr assistance)\b|रेल सेवा|रेल टिकट/u, id: "rail", label: "Confirm Rail", hindi: "Confirm Rail", desc: "Confirm Rail opens rail enquiry, booking assistance, and PNR assistance options.", descHi: "Confirm Rail mein rail enquiry, booking assistance aur PNR madad ke options hain." },
        { re: /\b(browse store|open store|store section|digital products|product catalogue|product catalog|store catalog|store catalogue|browse products|available products|products available|what products|which products|product list)\b|स्टोर खोल|डिजिटल उत्पाद/u, id: "store", label: "Store", hindi: "Store", desc: "DBest Store includes grocery, food, and digital-product shopping.", descHi: "DBest Store mein kirana, food aur digital product shopping hai." },
        { re: /\b(browse travel|travel section|travel services)\b|यात्रा सेवाएं|यात्रा सेवा/u, id: "travel", label: "Travel services", hindi: "Travel services", desc: "DBest travel section helps users open hotel, holiday, and itinerary options.", descHi: "DBest travel section mein hotel, holiday aur itinerary options dekhein." },
        { re: /\b(browse services|other services|real estate|add my business)\b|अन्य सेवाएं|व्यवसाय जोड़/u, id: "other", label: "Other Services", hindi: "Other Services", desc: "DBest Other Services covers additional business, real-estate, and service requests.", descHi: "DBest Other Services mein business, real estate aur anya service requests hain." }
      ];
      for (var sectionIndex = 0; sectionIndex < sectionMap.length; sectionIndex++) {
        var sectionItem = sectionMap[sectionIndex];
        if (!sectionItem.re.test(lower)) continue;
        var sectionReply = requestLanguage === "hi"
          ? "Main " + sectionItem.hindi + " khol raha hoon. " + sectionItem.descHi
          : requestLanguage === "bn" ? "DBest-এর " + sectionItem.label + " বিভাগ খুলছি। সেখানে বর্তমান বিকল্পগুলি দেখুন।"
          : requestLanguage === "or" ? "DBest ର " + sectionItem.label + " ବିଭାଗ ଖୋଲୁଛି। ସେଠାରେ ଥିବା ବିକଳ୍ପ ଦେଖନ୍ତୁ।"
          : requestLanguage === "ta" ? "DBest " + sectionItem.label + " பகுதியைத் திறக்கிறேன். அங்குள்ள விருப்பங்களைப் பாருங்கள்."
          : requestLanguage === "te" ? "DBest " + sectionItem.label + " విభాగాన్ని తెరుస్తున్నాను. అక్కడి ఎంపికలను చూడండి."
          : sectionItem.desc + " I’m opening this section now.";
        var sectionLabel = requestLanguage === "hi" ? sectionItem.hindi + " kholen"
          : requestLanguage === "bn" ? sectionItem.label + " খুলুন"
          : requestLanguage === "or" ? sectionItem.label + " ଖୋଲନ୍ତୁ"
          : requestLanguage === "ta" ? sectionItem.label + " திறக்கவும்"
          : requestLanguage === "te" ? sectionItem.label + " తెరవండి"
          : "Open " + sectionItem.label;
        return { reply: sectionReply, action: { autoStart: true, label: sectionLabel, run: function () { openSectionHandoff(sectionItem.id); } } };
      }
            var genericReplies = {
        en: "I can answer questions about DBest services, products, and membership, or help start a task. What would you like to know or do?",
        hi: "Main DBest ki services, products aur membership ke baare mein bata sakta hoon, ya koi kaam shuru karne mein madad kar sakta hoon. Aap kya jaanna ya karna chahte hain?",
        bn: "আমি DBest-এর পরিষেবা, পণ্য ও সদস্যতা সম্পর্কে বলতে পারি, অথবা কোনো কাজ শুরু করতে সাহায্য করতে পারি। আপনি কী জানতে বা করতে চান?",
        or: "ମୁଁ DBest ସେବା, ଉତ୍ପାଦ ଓ ସଦସ୍ୟତା ବିଷୟରେ କହିପାରିବି କିମ୍ବା କାମ ଆରମ୍ଭରେ ସାହାଯ୍ୟ କରିପାରିବି। ଆପଣ କ'ଣ ଜାଣିବା କିମ୍ବା କରିବାକୁ ଚାହାନ୍ତି?",
        ta: "DBest சேவைகள், தயாரிப்புகள், உறுப்பினர் திட்டங்கள் பற்றி சொல்லவும் ஒரு பணியைத் தொடங்க உதவவும் முடியும். நீங்கள் என்ன தெரிந்துகொள்ள அல்லது செய்ய விரும்புகிறீர்கள்?",
        te: "DBest సేవలు, ఉత్పత్తులు, సభ్యత్వం గురించి చెప్పగలను లేదా పని ప్రారంభించడంలో సహాయం చేయగలను. మీరు ఏమి తెలుసుకోవాలి లేదా చేయాలి?"
      };
      return { reply: genericReplies[detectLanguageCode(text, "en")] || genericReplies.en };
    }
    if (context.role === "partner") return { reply: "I can help with your partner work. Tell me whether you need Vendor Orders or Catalogue, Vaahak rides or earnings, or Service Partner jobs." };
    if (context.role === "owner") return { reply: "Your signed-in Owner workspace is verified. Open Owner Console to review the current controls and reports. Genie will not change live settings without your confirmation in that console.", action: { label: "Open Owner Console", url: "/owner" } };
    return { reply: "Sign in to your DBest account, then open Genie again so I can verify the correct workspace." };
  }

  async function requestIntentPlan(text, language) {
    var auth = currentSessionToken(); if (!auth) throw Error("session_required");
    var headers = { "Content-Type": "application/json" }; headers[auth[0]] = auth[1];
    var response = await fetch("/api/runtime-config?mode=saathi-assist", { method: "POST", headers: headers, credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(15000), body: JSON.stringify({ action: "plan", message: text, history: conversationHistory.slice(-6), aiConsent: true, language: language || detectLanguageCode(text, "en") }) });
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok || !data.plan) throw Error(data.error || "intent_plan_unavailable");
    return data.plan;
  }
  function plannedHandoff(plan, text, context) {
    if (!plan || typeof plan !== "object") return null;
    var task = String(plan.task || "clarify").toLowerCase(), reply = String(plan.reply || "").trim();
    if (task === "clarify" || task === "unsupported") return { reply: reply || "Tell me what you want to do, and I’ll guide you to the right DBest task." };
    if (context.role === "partner" && task === "partner_section") {
      var kinds = Array.isArray(context.partnerKind) ? context.partnerKind.map(function (x) { return String(x).toLowerCase().replace(/[ -]/g, "_"); }) : [String(context.partnerKind || "").toLowerCase().replace(/[ -]/g, "_")];
      var section = String(plan.section || "").toLowerCase();
      var labels = { orders: "Open Vendor Orders", catalogue: "Open Catalogue & Stock", history: "Open Order History", store: "Open Store & Profile", assigned_work: "Open Assigned Work", dashboard: "Open Dashboard", earnings: "Open Earnings", profile: "Open Profile" };
      var run = function () {
        shut();
        if (kinds.indexOf("vendor") >= 0 && typeof window.showSection === "function") { window.showSection(({ orders: "current", catalogue: "catalogue", history: "history", store: "account" })[section] || "current"); return; }
        if (kinds.indexOf("vaahak") >= 0 && window.DBEST_VAAHAK_DASH_TABS && typeof window.DBEST_VAAHAK_DASH_TABS.render === "function") { window.DBEST_VAAHAK_DASH_TABS.render(({ assigned_work: "dashboard", dashboard: "dashboard", earnings: "earnings", history: "history", profile: "profile" })[section] || "dashboard"); return; }
        if ((kinds.indexOf("service_partner") >= 0 || kinds.indexOf("servicepartner") >= 0) && section === "assigned_work" && window.DBEST_SERVICE_JOB_EXECUTION && typeof window.DBEST_SERVICE_JOB_EXECUTION.render === "function") { window.DBEST_SERVICE_JOB_EXECUTION.render(); return; }
        if (kinds.indexOf("vendor") >= 0) location.href = "/Vendor";
        else if (kinds.indexOf("vaahak") >= 0) location.href = "/vaahak";
        else location.href = "/ServicePartnerDashboard";
      };
      return { reply: reply || "I’ve identified the relevant area in your partner workspace. Review the records and use the workspace’s controls to confirm any updates.", action: { label: labels[section] || "Open Partner Workspace", run: run } };
    }
    if (context.role === "customer" || context.role === "visitor") {
      if (task === "platform_question") return { reply: reply || "I can answer questions about DBest and guide you to its services. Tell me what you’d like to know." };
      if (task === "marketplace_order") {
        var type = ["grocery", "medicine", "restaurant", "electronics"].indexOf(String(plan.marketType || "").toLowerCase()) >= 0 ? String(plan.marketType).toLowerCase() : "grocery";
        var items = Array.isArray(plan.items) ? plan.items.map(function (item) { return { query: String(item.query || "").trim().slice(0, 80), qty: Math.max(1, Math.min(50, Number(item.qty) || 1)) }; }).filter(function (item) { return item.query.length >= 2; }).slice(0, 10) : [];
        if (!items.length) { pendingMarket = { type: type }; return { reply: reply || "Which exact products and quantities should I find? For example: 2 kg rice and 1 litre milk." }; }
        pendingMarket = null; return marketOrderAction(type, items, detectLanguageCode(text, "en"));
      }
      if (task === "cab_booking") {
        var prior = pendingRide || {}, parsedRoute = routeFrom(text) || {};
        var pickup = String(plan.pickup || parsedRoute.pickup || prior.pickup || "").trim().slice(0, 100);
        var drop = String(plan.drop || parsedRoute.drop || prior.drop || "").trim().slice(0, 100);
        var date = String(plan.date || parseDate(text) || prior.date || "").trim();
        var time = String(plan.time || parseTime(text) || prior.time || "").trim();
        if (!pickup || !drop || !time || !date) { pendingRide = { pickup: pickup, drop: drop, time: time, date: date }; return { reply: reply || (!pickup || !drop ? "Where should the cab pick you up and drop you?" : !time ? "What pickup time should I use?" : "What date should I schedule it for? You can say today, tomorrow, or give a date.") }; }
        pendingRide = null; return { reply: reply || "Your route is ready. Review the available vehicle and fare before continuing to secure payment.", action: { autoStart: true, label: "Review cab options", run: function () { openCabReview(pickup, drop, date, time); } } };
      }
      if (task === "home_service") { var home = homeServiceMatch(text) || homeServiceMatch(String(plan.service || "")); if (home) return homeServiceHandoff(home, detectLanguageCode(text, String(localStorage.getItem("d2_lang") || "en").toLowerCase())); }
      if (task === "dbest_form") {
        // The language planner can confuse a general service request with a
        // form. Only honor that plan when the user's own words name a DBest
        // form or explicitly ask to browse forms; never infer it from the plan.
        var form = internalFormMatch(text);
        if (!form) return null;
        if (form.index !== null) return serviceFormHandoff(form.id, form.index, form.title, form.values, detectLanguageCode(text, String(localStorage.getItem("d2_lang") || "en").toLowerCase()));
        return { reply: reply || "Which DBest form do you need?", action: { label: "Browse DBest forms", run: function () { shut(); if (typeof window.openService === "function") window.openService("govt"); } } };
      }
      if (task === "external_home") {
        var service = String(plan.service || "").toLowerCase(), ext = { flights: "flights", hotels: "flights", insurance: "insurance", mutual_funds: "mf", mf: "mf" }[service];
        if (ext) return { reply: reply || "I’ll open the configured DBest partner home page. Review its live options and complete the next steps there.", action: { autoStart: true, label: "Open partner home page", run: function () { shut(); if (typeof window.externalGo === "function") window.externalGo(ext, "/"); else openPartnerHomepage(ext); } } };
      }
    }
    return { reply: reply || "I understand the request, but need one more detail to open the correct DBest flow. What item or service should I use?" };
  }

  var busy = false;
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (busy) return;
    var text = input.value.trim();
    if (!text || text.length > 500) return;
    var userLanguage = detectLanguageCode(text, pendingVoiceLanguage || String(localStorage.getItem("d2_lang") || "en").toLowerCase());
    pendingVoiceLanguage = "";
    if (recognition && microphone.classList.contains("listening")) recognition.stop();
    input.value = "";
    speechStatus.textContent = "";
    addMessage(text, "user");
    busy = true; send.disabled = true;
    try {
      var context = await verifiedContext();
      var out = handoff(text, context), reply = out.reply, plannerGeneratedReply = false;
      // Preserve specific cab and marketplace follow-ups instead of letting a generic plan override them.
      if (consent.checked && context.role !== "visitor" && !out.action && !pendingRide && !pendingMarket) {
        var planned = false;
        try {
          var plan = await requestIntentPlan(text, userLanguage), plannedOut = plannedHandoff(plan, text, context);
          if (plannedOut) { out = plannedOut; reply = plannedOut.reply; planned = true; plannerGeneratedReply = true; }
        } catch (_) {}
        if (!planned) {
          try {
            var auth=currentSessionToken(), headers={"Content-Type":"application/json"}; if(auth)headers[auth[0]]=auth[1];
            var response=await fetch("/api/runtime-config?mode=saathi-assist",{method:"POST",headers:headers,credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(15000),body:JSON.stringify({action:"chat",message:text,history:conversationHistory.slice(-6),aiConsent:true})});
            var data=await response.json().catch(function(){return {}});
            if(response.ok&&typeof data.reply==="string"&&data.reply.trim())reply=data.reply.trim();
            else if(data.error==="rate_limit_reached")reply="I’m receiving requests too quickly. Please wait a moment and try again. " + reply;
          } catch (_) {}
        }
      }
      if (consent.checked && context.role !== "visitor" && userLanguage !== "en" && !plannerGeneratedReply) {
        try {
          var localized = await requestLocalization(text, reply, out.action && out.action.label, userLanguage);
          reply = localized.reply;
          if (out.action && localized.actionLabel) out.action.label = localized.actionLabel;
        } catch (_) {}
      }
      conversationHistory.push({role:"user",content:text},{role:"assistant",content:reply});
      conversationHistory=conversationHistory.slice(-6);
      addMessage(reply, "assistant", out.action, userLanguage);
      if (out.action && out.action.autoStart) {
        try {
          if (typeof out.action.run === "function") out.action.run();
          else if (typeof out.action.url === "string") {
            var target = new URL(out.action.url, location.href);
            if (target.origin === location.origin) {
              shut();
              if (window.DBestNativeSaathi && typeof window.DBestNativeSaathi.navigate === "function") {
                window.DBestNativeSaathi.navigate(target.href);
              } else {
                location.assign(target.href);
              }
            }
          }
        } catch (error) { console.warn("Genie handoff failed", error); }
      }
    } catch (_) {
      addMessage("I couldn’t verify the signed-in DBest workspace. Refresh your session and try again.", "assistant");
    } finally { busy = false; send.disabled = false; input.focus(); }
  });

  window.DBEST_AI_SAATHI = Object.freeze({ open: open, close: shut });
})();
