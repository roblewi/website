/*
 * picker.js: the "bg:" button opens a small picker of every background, grouped, each with a
 * thumbnail (img/bg/<name>.webp, fetched only when the picker first opens; the scenes themselves load
 * only when picked) and one line on what you can do in it (both from js/scenes/registry.js). a star keeps favorites at the top (localStorage "rl-fav").
 *
 * it also holds "explore": the page panels fade away so the background has the whole screen,
 * with a pill at the top that gives one cue and leads back. esc, the pill, or the picker
 * button end it. ?bg=name in a link opens on that scene (glitch.js reads it); the picker's
 * "copy link" makes one, with &at= for the scenes that can say which matrix, curve, or attractor is up.
 */
(function () {
  "use strict";
  const btn = document.getElementById("bg-toggle"), bar = document.querySelector("header.bar");
  if (!btn || !bar || !window.RLModes) return;

  // groups and one-line hints come from js/scenes/registry.js; anything else lands in "more" with no hint
  const GROUPS = [];
  (window.RLRegistry || []).forEach((r) => {
    let g = GROUPS.find((x) => x[0] === r.group);
    if (!g) GROUPS.push(g = [r.group, []]);
    g[1].push([r.name, r.hint || ""]);
  });
  const HINT = {};
  GROUPS.forEach((g) => g[1].forEach(([n, h]) => { if (h) HINT[n] = h; }));
  const listed = new Set(Object.keys(HINT));
  const extra = window.RLModes.filter((n) => !listed.has(n));
  if (extra.length) GROUPS.push(["more", extra.map((n) => [n, ""])]);
  const known = (n) => window.RLModes.includes(n);

  let favs = [];
  try { favs = JSON.parse(RLStore.get("rl-fav") || "[]").filter(known); } catch (e) { favs = []; }
  const saveFavs = () => RLStore.set("rl-fav", JSON.stringify(favs));
  const current = () => document.documentElement.dataset.bg;

  // ---------- the panel ----------
  const pk = document.createElement("div");
  pk.id = "picker"; pk.hidden = true;
  pk.setAttribute("role", "dialog"); pk.setAttribute("aria-label", "backgrounds");
  bar.appendChild(pk);
  btn.setAttribute("aria-haspopup", "dialog"); btn.setAttribute("aria-expanded", "false");

  function tile(n) {
    const on = n === current(), fav = favs.includes(n);
    return `<li class="pk-tile${on ? " on" : ""}"><button type="button" class="pk-go" data-bg="${n}" aria-current="${on}">` +
      `<span class="pk-thumb"><img alt="" loading="lazy" decoding="async" width="160" height="100" data-src="img/bg/${n}.webp"></span>` +
      `<span class="pk-name">${n}</span></button>` +
      `<button type="button" class="pk-fav" data-fav="${n}" aria-pressed="${fav}" title="${fav ? "unfavorite" : "favorite"}" aria-label="favorite ${n}">${fav ? "★" : "☆"}</button></li>`;
  }
  function render() {
    let h = `<div class="pk-top"><span class="pk-title">// backgrounds <small>${window.RLModes.length}</small></span>` +
      `<span class="pk-acts"><button type="button" class="linkish" data-do="explore">explore this one</button>` +
      `<button type="button" class="linkish" data-do="link">copy link</button>` +
      `<button type="button" class="linkish pk-x" data-do="close" aria-label="close">×</button></span></div>`;
    if (favs.length) h += `<h3>favorites</h3><ul class="pk-grid">${favs.map(tile).join("")}</ul>`;
    for (const [g, items] of GROUPS) {
      const names = items.map((i) => i[0]).filter(known);
      if (names.length) h += `<h3>${g}</h3><ul class="pk-grid">${names.map(tile).join("")}</ul>`;
    }
    h += `<p class="pk-keys">b next · shift+b back · m motion · esc close · or type a background's name · <a href="/this-or-that">this or that?</a></p>`;
    pk.innerHTML = h;
    pk.querySelectorAll("img[data-src]").forEach((im) => {
      im.onerror = () => { im.remove(); };
      im.src = im.dataset.src;
    });
  }

  // redraw the open picker in place: keep its scroll and put focus back on the same control
  function rerender() {
    const a = document.activeElement, had = pk.contains(a) && a;
    const key = had && (had.dataset.fav ? `.pk-fav[data-fav="${had.dataset.fav}"]` : had.dataset.bg ? `.pk-go[data-bg="${had.dataset.bg}"]` : had.dataset.do ? `[data-do="${had.dataset.do}"]` : null);
    const y = pk.scrollTop; render(); pk.scrollTop = y;
    if (had) { const again = (key && pk.querySelector(key)) || pk.querySelector(".pk-tile.on .pk-go") || pk.querySelector(".pk-go"); if (again) again.focus({ preventScroll: true }); }
  }
  let lastFocus = null;
  function open() {
    render(); pk.hidden = false; btn.setAttribute("aria-expanded", "true");
    lastFocus = document.activeElement;
    const on = pk.querySelector(".pk-tile.on .pk-go") || pk.querySelector(".pk-go");
    if (on) { on.focus({ preventScroll: true }); on.scrollIntoView({ block: "nearest" }); }
  }
  function close(back) {
    if (pk.hidden) return;
    pk.hidden = true; btn.setAttribute("aria-expanded", "false");
    if (window.RLAch) RLAch.unlock("picker");            // after, so the toast doesn't cover the tiles
    if (back !== false && lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  const isOpen = () => !pk.hidden;

  pk.addEventListener("click", (e) => {
    const go = e.target.closest(".pk-go"), fav = e.target.closest(".pk-fav"), act = e.target.closest("[data-do]");
    if (go) { window.RLSetBg(go.dataset.bg); close(); return; }
    if (fav) {
      const n = fav.dataset.fav, i = favs.indexOf(n);
      if (i < 0) favs.push(n); else favs.splice(i, 1);
      saveFavs(); rerender();
      return;
    }
    if (!act) return;
    if (act.dataset.do === "close") close();
    else if (act.dataset.do === "explore") { close(false); explore(true); }
    else if (act.dataset.do === "link") {
      const sc = (window.RLScenes || {})[current()], at = sc && sc.share ? sc.share() : "";   // the matrix or the attractor on screen, not just the name
      const url = location.origin + location.pathname + "?bg=" + encodeURIComponent(current()) + (at ? "&at=" + encodeURIComponent(at) : "");
      const done = () => { act.textContent = "copied"; setTimeout(() => { act.textContent = "copy link"; }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => { act.textContent = url; });
      else act.textContent = url;
    }
  });
  document.addEventListener("pointerdown", (e) => { if (isOpen() && !pk.contains(e.target) && e.target !== btn) close(false); });

  // ---------- explore: the background alone ----------
  const pill = document.createElement("div");
  pill.id = "explore-pill"; pill.hidden = true;
  pill.innerHTML = `<button type="button" class="pk-back">← back to the page</button><span class="pk-what"></span>`;
  const nav = document.querySelector("header.bar nav");
  if (nav) nav.after(pill); else document.body.appendChild(pill);   // in the header, in the nav's place: nothing sits on the scene
  const root = document.documentElement;
  // The picker already shows the name. Keep one cue beside the back button.
  const cues = {
    "1-0": "click for next game",
    squares: "tap to start a tour",
    flap: "type a word",
    crossword: "click an empty entry",
    verse: "click to finish the line",
    anagram: "click to flip",
    numerals: "ten number systems",
    eigen: "click for a new matrix",
    fourier: "adjust the circle count",
    zeta: "the critical line",
    penrose: "nonrepeating tiles",
    tonnetz: "click a triangle",
    pendulums: "drag through the minute",
    foucault: "drag the globe",
    dragon: "click for next curve",
    sand: "hold to pour",
    domino: "click to start over",
    ulam: "click to switch spirals",
    pi: "seven ways to find pi",
    galton: "hold the corner button",
    shuffle: "click to speed up",
    ruin: "tap a line",
    contour: "move to raise a hill",
    perlin: "click to inspect a point",
    flow: "one point in 3D",
    attractor: "click for another",
    strata: "click to release gas",
    life: "drag to add cells",
    thermal: "click to change colors",
    earth: "drag to spin",
    palimpsest: "drag to reveal drafts"
  };
  function syncPill() {
    const n = current();
    pill.querySelector(".pk-what").textContent = cues[n] || "";
  }
  let keptY = 0, cameFrom = null;
  function explore(on) {
    if (on === root.classList.contains("exploring")) return;
    if (on) { keptY = window.scrollY; window.scrollTo(0, 0); cameFrom = document.activeElement; }   // the header and the pill sit at the top
    root.classList.toggle("exploring", on);
    if (window.RLRelayout) window.RLRelayout();          // gutter scenes recompose for the whole screen
    if (!on) window.scrollTo(0, keptY);
    pill.hidden = !on; syncPill();
    if (window.RLShutter) window.RLShutter.drop();
    else if (on && !pill.dataset.shutter) { pill.dataset.shutter = "1"; const s = document.createElement("script"); s.src = "/js/shutter.js?v=1"; document.head.appendChild(s); }
    if (on) pill.querySelector("button").focus({ preventScroll: true });
    else {
      // focus goes back where explore was started; from inside the closed picker, that's the bg button
      const back = cameFrom && cameFrom.isConnected && !cameFrom.closest("#picker") ? cameFrom : btn;
      back.focus({ preventScroll: true }); cameFrom = null;
      if (window.RLAch) RLAch.unlock("explore");         // on the way back, so the toast doesn't sit on the scene
    }
  }
  pill.querySelector("button").addEventListener("click", () => explore(false));
  document.querySelectorAll("[data-explore]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); explore(true); }));

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (isOpen()) { e.preventDefault(); close(); }
    else if (root.classList.contains("exploring")) { e.preventDefault(); if (!(window.RLShutter && window.RLShutter.drop())) explore(false); }   // a print goes first
  });

  window.RLPicker = {
    star(list) { list.forEach((n) => { if (known(n) && !favs.includes(n)) favs.push(n); }); saveFavs(); if (isOpen()) rerender(); },
    toggle() { if (isOpen()) close(); else open(); },
    explore,
    sync() { if (window.RLShutter && window.RLShutter.of() !== current()) window.RLShutter.drop(); if (isOpen()) rerender(); if (!pill.hidden) syncPill(); },
    hints: HINT,
  };
})();
