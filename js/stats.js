// One aggregate count per page load. No visit IDs, query strings or engagement events.
(function () {
  "use strict";
  const params = new URLSearchParams(location.search);
  const link = document.getElementById("notrack");
  let disabled;
  try {
    localStorage.removeItem("rl-last");
    if (params.has("notrack")) localStorage.setItem("rl-notrack", "1");
    else if (params.has("track")) localStorage.removeItem("rl-notrack");
    disabled = localStorage.getItem("rl-notrack");
  } catch {
    if (link) link.replaceWith("analytics off (browser storage unavailable)");
    return;
  }
  if (navigator.globalPrivacyControl || navigator.doNotTrack === "1") {
    if (link) link.replaceWith("analytics off by browser preference");
    return;
  }
  if (disabled) {
    if (link) { link.textContent = "count me again"; link.href = "?track"; }
    return;
  }
  if (params.has("track") || navigator.webdriver || !navigator.sendBeacon) return;
  if (!/^(www\.)?roblewi\.com$|^roblewi\.github\.io$/.test(location.hostname) && !window.RL_STATS_API) return;
  const page = location.pathname.replace(/\/index\.html$/, "/").replace(/\.html$/, "").replace(/\/$/, "") || "/";
  if (!["/", "/about", "/contact", "/projects", "/writing", "/achievements", "/crucible"].includes(page)) return;
  let source = "";
  try {
    const host = new URL(document.referrer).hostname;
    const sites = { "linkedin.com": "linkedin", "lnkd.in": "linkedin", "github.com": "github",
      "google.com": "google", "bing.com": "bing", "duckduckgo.com": "duckduckgo", "t.co": "x", "x.com": "x" };
    for (const [domain, label] of Object.entries(sites)) {
      if (host === domain || host === "www." + domain) { source = label; break; }
    }
  } catch { /* direct visit */ }
  const api = window.RL_STATS_API || "https://home-cities.robertlewison.workers.dev";
  navigator.sendBeacon(api + "/counts", JSON.stringify({ page, source }));
})();
