(function () {
  "use strict";
  if (window.DBEST_PROFESSIONAL_DIALOGS) return;

  var style = document.createElement("style");
  style.id = "dbest-professional-dialog-style";
  style.textContent = `
    .dbest-pro-dialog-backdrop{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:18px;background:rgba(12,25,48,.58);backdrop-filter:blur(5px);font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
    .dbest-pro-dialog{width:min(460px,100%);max-height:min(88dvh,700px);overflow:auto;background:#fff;border:1px solid #e2eaf5;border-radius:22px;box-shadow:0 24px 70px rgba(4,22,54,.3);padding:22px;color:#14223a}
    .dbest-pro-dialog-head{display:flex;align-items:flex-start;gap:13px}
    .dbest-pro-dialog-icon{flex:none;width:42px;height:42px;display:grid;place-items:center;border-radius:14px;background:#edf4ff;color:#1456c2;font-size:21px;font-weight:900}
    .dbest-pro-dialog-title{margin:1px 0 5px;font-size:19px;line-height:1.25;font-weight:850;color:#142b50}
    .dbest-pro-dialog-copy{margin:0;color:#5d6c83;font-size:14px;line-height:1.5}
    .dbest-pro-dialog-x{margin-left:auto;flex:none;border:0;border-radius:10px;width:36px;height:36px;background:#f3f6fa;color:#516178;font-size:21px;cursor:pointer}
    .dbest-pro-dialog-field{display:block;margin-top:19px;color:#253754;font-size:13px;font-weight:750}
    .dbest-pro-dialog-textarea{display:block;width:100%;min-height:108px;margin-top:7px;padding:12px 13px;resize:vertical;border:1px solid #cbd7e7;border-radius:13px;background:#fbfdff;color:#17263f;font:500 15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;outline:none}
    .dbest-pro-dialog-textarea:focus{border-color:#3674dd;box-shadow:0 0 0 3px rgba(54,116,221,.14)}
    .dbest-pro-dialog-meta{display:flex;justify-content:space-between;gap:8px;margin-top:6px;color:#78869a;font-size:11px}
    .dbest-pro-dialog-error{min-height:18px;margin-top:5px;color:#b42318;font-size:12px}
    .dbest-pro-dialog-actions{display:flex;justify-content:flex-end;gap:9px;margin-top:13px}
    .dbest-pro-dialog-button{min-height:44px;padding:10px 15px;border:1px solid #d4deeb;border-radius:12px;background:#fff;color:#29415f;font:750 14px system-ui,-apple-system,"Segoe UI",sans-serif;cursor:pointer}
    .dbest-pro-dialog-button:focus-visible,.dbest-pro-dialog-x:focus-visible{outline:3px solid #78a9ff;outline-offset:2px}
    .dbest-pro-dialog-button.primary{border-color:#2459c7;background:#2459c7;color:#fff}
    .dbest-pro-dialog-button.danger{border-color:#b42318;background:#b42318;color:#fff}
    @media(max-width:520px){.dbest-pro-dialog-backdrop{align-items:end;padding:12px}.dbest-pro-dialog{width:100%;max-height:88dvh;border-radius:22px 22px 16px 16px;padding:20px}.dbest-pro-dialog-actions{display:grid;grid-template-columns:1fr 1fr}.dbest-pro-dialog-button{width:100%}}
  `;
  document.head.appendChild(style);

  function dialog(options, withReason) {
    options = options || {};
    return new Promise(function (resolve) {
      var previousFocus = document.activeElement;
      var overlay = document.createElement("div");
      overlay.className = "dbest-pro-dialog-backdrop";
      var box = document.createElement("section");
      box.className = "dbest-pro-dialog";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      box.setAttribute("aria-labelledby", "dbestProDialogTitle");
      var head = document.createElement("div");
      head.className = "dbest-pro-dialog-head";
      var icon = document.createElement("div");
      icon.className = "dbest-pro-dialog-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = options.icon || (options.danger ? "!" : "✓");
      var headingWrap = document.createElement("div");
      headingWrap.style.flex = "1";
      var title = document.createElement("h2");
      title.id = "dbestProDialogTitle";
      title.className = "dbest-pro-dialog-title";
      title.textContent = options.title || (withReason ? "Please provide a reason" : "Please confirm");
      var copy = document.createElement("p");
      copy.className = "dbest-pro-dialog-copy";
      copy.textContent = options.message || "";
      headingWrap.append(title, copy);
      head.append(icon, headingWrap);
      var close = document.createElement("button");
      close.type = "button";
      close.className = "dbest-pro-dialog-x";
      close.setAttribute("aria-label", "Close dialog");
      close.textContent = "×";
      head.appendChild(close);
      box.appendChild(head);

      var textarea = null, error = null;
      if (withReason) {
        var label = document.createElement("label");
        label.className = "dbest-pro-dialog-field";
        label.textContent = options.label || "Reason";
        textarea = document.createElement("textarea");
        textarea.className = "dbest-pro-dialog-textarea";
        textarea.maxLength = options.maxLength || 300;
        textarea.placeholder = options.placeholder || "Enter a brief reason";
        textarea.value = options.initialValue || "";
        label.appendChild(textarea);
        box.appendChild(label);
        var meta = document.createElement("div");
        meta.className = "dbest-pro-dialog-meta";
        var hint = document.createElement("span");
        hint.textContent = options.hint || (options.required ? "A reason is required to continue." : "This field is optional.");
        var count = document.createElement("span");
        count.textContent = "0/" + textarea.maxLength;
        meta.append(hint, count);
        box.appendChild(meta);
        error = document.createElement("div");
        error.className = "dbest-pro-dialog-error";
        error.setAttribute("aria-live", "polite");
        box.appendChild(error);
        textarea.addEventListener("input", function () {
          count.textContent = textarea.value.length + "/" + textarea.maxLength;
          error.textContent = "";
        });
      }

      var actions = document.createElement("div");
      actions.className = "dbest-pro-dialog-actions";
      var cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "dbest-pro-dialog-button";
      cancel.textContent = options.cancelText || "Go back";
      var confirm = document.createElement("button");
      confirm.type = "button";
      confirm.className = "dbest-pro-dialog-button " + (options.danger ? "danger" : "primary");
      confirm.textContent = options.confirmText || (withReason ? "Continue" : "Confirm");
      actions.append(cancel, confirm);
      box.appendChild(actions);
      overlay.appendChild(box);
      document.body.appendChild(overlay);

      var settled = false;
      function finish(value) {
        if (settled) return;
        settled = true;
        document.removeEventListener("keydown", onKey);
        overlay.remove();
        if (previousFocus && previousFocus.focus) previousFocus.focus();
        resolve(value);
      }
      function onKey(event) {
        if (event.key === "Escape") { event.preventDefault(); finish(withReason ? null : false); }
        if (event.key === "Tab") {
          var focusables = [close, cancel, confirm];
          if (textarea) focusables.splice(1, 0, textarea);
          var first = focusables[0], last = focusables[focusables.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
      }
      cancel.onclick = close.onclick = function () { finish(withReason ? null : false); };
      overlay.addEventListener("click", function (event) {
        if (event.target === overlay) finish(withReason ? null : false);
      });
      confirm.onclick = function () {
        var value = textarea ? textarea.value.trim() : "";
        if (textarea && options.required && !value) {
          error.textContent = options.requiredMessage || "Please enter a reason to continue.";
          textarea.focus();
          return;
        }
        finish(withReason ? value : true);
      };
      document.addEventListener("keydown", onKey);
      setTimeout(function () { (textarea || confirm).focus(); }, 0);
    });
  }

  window.DBEST_PROFESSIONAL_DIALOGS = Object.freeze({
    reason: function (options) { return dialog(options, true); },
    confirm: function (options) { return dialog(options, false); }
  });
})();