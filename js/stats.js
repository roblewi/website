/* visit counts, no cookies. sends the page, the site you came from, and (when the page closes)
 * how long it was open and how far down you read. the browser keeps only two things: the date of
 * your last visit (rl-last, no id), so a visit can say "first time" or "back after n days" and the
 * site can count people rather than daily visits; and an opt-out: visit any page with ?notrack to
 * stop counting yourself (?track to undo, or the link on the contact page). browsers that send
 * do-not-track or global privacy control are never counted and nothing is stored. */
(function () {
  "use strict";
  var API = window.RL_STATS_API || "https://home-cities.robertlewison.workers.dev";
  try {
    var q = new URLSearchParams(location.search);
    if (q.has("notrack")) { localStorage.setItem("rl-notrack", "1"); localStorage.removeItem("rl-last"); }
    if (q.has("track")) localStorage.removeItem("rl-notrack");
    if (localStorage.getItem("rl-notrack")) {
      var mark = function () { var a = document.getElementById("notrack"); if (a) { a.textContent = "count me again"; a.href = "?track"; } };
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mark); else mark();
      return;
    }
  } catch (e) { q = new URLSearchParams(); }
  if (navigator.globalPrivacyControl || navigator.doNotTrack === "1" || navigator.webdriver) return;
  if (!/^(www\.)?roblewi\.com$|^roblewi\.github\.io$/.test(location.hostname) && !window.RL_STATS_API) return;
  if (!navigator.sendBeacon) return;

  var id = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  var send = function (o) { o.id = id; try { navigator.sendBeacon(API + "/v", JSON.stringify(o)); } catch (e) {} };
  var ref = "", via = "";
  try {
    var r = document.referrer && new URL(document.referrer);
    if (r && r.hostname === location.hostname) via = r.pathname; else if (r) ref = r.hostname;
  } catch (e) {}
  // days since this browser's last visit (utc days, like the worker), -1 for a first visit
  var back = null, today = new Date().toISOString().slice(0, 10);
  try {
    var last = localStorage.getItem("rl-last");
    back = /^\d{4}-\d\d-\d\d$/.test(last || "") ? Math.max(0, Math.round((Date.parse(today) - Date.parse(last)) / 864e5)) : -1;
    localStorage.setItem("rl-last", today);
  } catch (e) { back = null; }
  send({ t: "v", p: location.pathname, r: ref, via: via, tag: q.get("ref") || q.get("utm_source") || q.get("src") || "", b: back });

  // time with the tab visible, deepest scroll, and poems ([data-poem]) on screen for 8 s or more
  var shown = 0, since = document.hidden ? 0 : Date.now(), depth = 0, seen = {}, read = {}, done = false;
  var tick = function () { if (since) { shown += Date.now() - since; since = Date.now(); } };
  var measure = function () {
    var h = document.documentElement.scrollHeight - innerHeight;
    depth = Math.max(depth, h > 0 ? Math.round(100 * scrollY / h) : 100);
  };
  addEventListener("scroll", measure, { passive: true });
  measure();
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var k = e.target.getAttribute("data-poem");
        if (e.isIntersecting) seen[k] = document.hidden ? 0 : Date.now();
        else if (k in seen) { if (seen[k]) read[k] = (read[k] || 0) + Date.now() - seen[k]; delete seen[k]; }
      });
    }, { threshold: 0.5 });
    var watch = function () { document.querySelectorAll("[data-poem]").forEach(function (el) { io.observe(el); }); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch); else watch();
  }
  var finish = function () {
    tick();
    var now = Date.now(), poems = [];
    for (var k in seen) if (seen[k]) { read[k] = (read[k] || 0) + now - seen[k]; seen[k] = now; }
    for (k in read) if (read[k] >= 8000) poems.push(k);
    send({ t: "e", s: Math.round(shown / 1000), d: depth, poems: poems });
  };
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { finish(); since = 0; for (var k in seen) seen[k] = 0; }
    else { since = Date.now(); for (k in seen) seen[k] = since; }
  });
  addEventListener("pagehide", function () { if (!done && !document.hidden) finish(); done = true; });
})();
