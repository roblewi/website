/* the suggestion box on /contact. a suggestion goes to the same cloudflare worker as the visitor map
 * (worker/src/index.js, POST /suggestions) and only the admin page shows it: nothing sent here is
 * public. the worker keeps the text, the optional name, the page it came from, and the country;
 * the address is only used, as a salted daily hash, to limit how many one person can send. */
(function () {
  "use strict";
  const form = document.getElementById("suggest");
  if (!form) return;
  const API = window.RL_HOME_API || "https://home-cities.robertlewison.workers.dev";
  const text = form.querySelector("textarea"), by = form.querySelector("input[name=by]"), btn = form.querySelector("button"), out = form.querySelector(".suggest-out");
  const left = form.querySelector(".suggest-left"), MAX = +text.getAttribute("maxlength") || 280;
  const count = () => { left.textContent = MAX - [...text.value].length; };
  text.addEventListener("input", count); count();
  // where the visitor came from, if it was this site: tells me which page the idea is about
  let from = "";
  try { const r = new URL(document.referrer); if (r.origin === location.origin && r.pathname !== location.pathname) from = r.pathname; } catch (e) {}
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!text.value.trim()) { out.textContent = "write something first."; return; }
    btn.disabled = true; out.textContent = "sending…";
    try {
      const r = await fetch(API + "/suggestions", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.value, by: by.value, page: from }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) { text.value = ""; count(); out.textContent = "got it. thanks."; }
      else out.textContent = j.error || "that didn't go through. try again later.";
    } catch (err) { out.textContent = "couldn't reach the box. try again later."; }
    btn.disabled = false;
  });
})();
