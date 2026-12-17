/* keyboard shortcuts, local word definitions and easter eggs */
(function () {
  "use strict";
  const toastEl = document.createElement("div");
  toastEl.className = "toast"; toastEl.setAttribute("role", "status"); toastEl.setAttribute("aria-live", "polite");
  document.body.appendChild(toastEl);
  let hideTimer = 0;
  function toast(html, ms) {
    toastEl.innerHTML = html; toastEl.classList.add("on");
    clearTimeout(hideTimer); hideTimer = setTimeout(() => toastEl.classList.remove("on"), ms || 5000);
  }

  console.log("hello. try hello()");

  // words that explain themselves
  const WORDS = {
    anfractuous: "full of windings and intricate turnings", metanoia: "a change of mind or heart; a turning about",
    hobnailed: "studded with short, heavy-headed nails, as boots are", quincunx: "five points arranged like the five on a die",
    petrichor: "the smell of rain on dry earth", apricity: "the warmth of the sun in winter", susurrus: "a whispering or rustling sound",
    palimpsest: "a page written over an earlier text that was scraped away", lacuna: "a gap; a missing part",
    zugzwang: "having to move, when every move makes things worse", gloaming: "twilight; dusk", gelid: "icy; extremely cold",
    ossuary: "a place where bones are kept", liminal: "at a threshold; between one state and the next",
  };
  // Typing on the board never sends what was typed anywhere.
  let fbuf = "", fTimer = 0, pend = 0;
  const onFlap = () => document.documentElement.dataset.bg === "flap" && window.RLScenes && RLScenes.flap && RLScenes.flap.say;
  const esc = (v) => v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // only a whole word that is on file goes on the board: flap's own list, the glossary, the rare words
  // above, or one english word from data/words.txt (12dicts with slurs and obscenities taken out; see
  // scripts/build-words.cjs). the list is fetched whole, once, the first time someone types on flap
  const onFile = (w) => !!((window.RLGloss && RLGloss.get(w)) || WORDS[w]);
  let dict = null;
  const loadDict = () => dict || (dict = fetch("/data/words.txt").then((r) => (r.ok ? r.text() : "")).catch(() => "")
    .then((t) => new Set(t.split("\n"))));
  // what a dictionary word means, for the hover tip: data/defs/<first letter>.json (wordnet; see
  // scripts/build-defs.cjs), fetched once per letter when a word starting with it goes on the board
  const defs = new Map(), shards = {};
  const define = (w) => (shards[w[0]] = shards[w[0]] || fetch("/data/defs/" + w[0] + ".json").then((r) => (r.ok ? r.json() : {})).catch(() => ({})))
    .then((o) => { if (o[w]) defs.set(w, o[w]); });
  const allowed = (w) => onFile(w) ? Promise.resolve(true) : !/^[a-z][a-z'-]*[a-z]$/.test(w) ? Promise.resolve(false) : loadDict().then((D) => D.has(w));
  function commit() {
    const w = fbuf.trim().toLowerCase().replace(/\s+/g, " "); fbuf = "";
    if (w.length < 2 || !onFlap()) return Promise.resolve(false);
    return allowed(w).then((ok) => {
      if (!ok || !onFlap()) return false;
      RLScenes.flap.say(w);
      if (!onFile(w) && /^[a-z]/.test(w)) define(w);
      const own = (window.RLGloss && RLGloss.get(w)) || WORDS[w];
      if (own) { toast(/^[а-яё]/.test(w) ? own : `<i>${esc(w)}</i> · ${own}`, 7000); if (window.RLAch) RLAch.word(w); }
      return true;
    });
  }
  // "?" lists the keys; on a phone it says what to tap instead
  const touchy = matchMedia("(hover: none), (pointer: coarse)").matches;
  function help() {
    toast(touchy
      ? "<b>on a phone</b><br>tap or drag a background · try the corner button<br>hold a finger on the background to write a word, or a background's name<br><small><a href=\"/achievements\">what else is there?</a></small>"
      : "<b>keys</b><br>b / shift+b · next / previous background<br>m · motion on or off<br><small>and type a background's name to jump to it. <a href=\"/achievements\">what else is there?</a></small>", 8000);
    if (window.RLAch) RLAch.unlock("keys");
  }
  const typed = () => Array.from(new Set(Object.keys(WORDS).concat(window.RLGloss ? RLGloss.typeable() : [])));
  const SKIP = new Set(["flap", "life", "flow"]);   // too short or common to trigger by accident
  let buf = "", lastKey = 0;
  // capture phase, so that the b and m shortcuts don't fire in the middle of a word being typed
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.key === "?") { help(); return; }
    if (onFlap()) {
      if (e.key === "Enter" && fbuf.trim()) { e.preventDefault(); clearTimeout(fTimer); commit(); return; }
      if (e.key === "Backspace" && fbuf) { fbuf = fbuf.slice(0, -1); clearTimeout(fTimer); fTimer = setTimeout(commit, 1400); return; }
    }
    if (e.key.length !== 1) return;
    const now = performance.now(); if (now - lastKey > 1500) buf = ""; lastKey = now;
    if (onFlap() && /[\p{L}'’ -]/u.test(e.key)) {
      // on flap, typing writes on the board. b and m still work as shortcuts when pressed on their own
      e.stopImmediatePropagation(); loadDict();
      clearTimeout(pend);
      const k = e.key.toLowerCase();
      if (!fbuf && (k === "b" || k === "m") && !e.repeat) {
        const back = e.shiftKey;
        pend = setTimeout(() => {
          fbuf = ""; clearTimeout(fTimer);
          if (k === "b" && window.RLStepBg) RLStepBg(back ? -1 : 1);
          else if (k === "m") { const t = document.getElementById("motion-toggle"); if (t) t.click(); }
        }, 450);
      }
      fbuf = (fbuf + e.key).slice(-28); clearTimeout(fTimer); fTimer = setTimeout(commit, 1400);
    }
    buf = (buf + e.key.toLowerCase()).slice(-24);
    const targets = typed().concat((window.RLModes || []).filter((m) => m.length >= 4 && !SKIP.has(m)));
    for (let k = Math.min(buf.length, 24); k >= 2; k--) {
      const tail = buf.slice(-k);
      if (targets.some((w) => w.startsWith(tail))) { e.stopImmediatePropagation(); break; }
    }
    for (const w of typed()) if (buf.endsWith(w)) {
      const g = (window.RLGloss && RLGloss.get(w)) || WORDS[w], ru = /[а-яё]/.test(w);
      toast(ru ? g : `<i>${w}</i> · ${g}`, 6000); buf = "";
      if (onFlap()) { clearTimeout(fTimer); clearTimeout(pend); fbuf = ""; RLScenes.flap.say(w); }
      if (window.RLAch) RLAch.word(w);
      return;
    }
    const modes = window.RLModes || [];
    for (const m of modes) {
      if (m.length < 4 || SKIP.has(m) || !buf.endsWith(m.replace(/-/g, ""))) continue;
      if (window.RLSetBg && window.RLSetBg(m)) { toast(`bg: ${m}`, 1800); if (window.RLAch) RLAch.unlock("summon"); }
      buf = ""; fbuf = ""; clearTimeout(fTimer); clearTimeout(pend); return;
    }
  }, true);

  // hover (or tap) what's on the board: a tip says what it is
  const tip = document.createElement("div");
  tip.className = "gloss-tip"; tip.setAttribute("role", "tooltip"); tip.hidden = true;
  document.body.appendChild(tip);
  let tipKey = null, tipTimer = 0;
  function lookup(x, y) {
    const root = document.documentElement, S = window.RLScenes && RLScenes[root.dataset.bg];
    if (!S || !S.hit) return null;
    const K = window.RLK || 1, k = S.hit(x / K, y / K); if (!k) return null;   // scenes lay out in logical px (innerWidth / RLK)
    if (typeof k === "object") return { key: k.text, html: k.text, kind: "shape" };
    const g = (window.RLGloss && RLGloss.get(k)) || defs.get(k); if (!g) return null;
    const tex = RLGloss.isTex(k);
    return { key: k, html: tex || /^[а-яё]/.test(g) ? g : `<i>${k}</i> · ${g}`, kind: tex ? "tex" : /[^\x00-\x7f]/.test(k) ? "foreign" : "word" };
  }
  function showTip(x, y, ms) {
    const L = lookup(x, y);
    if (!L) { if (!ms) { tip.hidden = true; tipKey = null; } return; }
    if (L.key !== tipKey) { tip.innerHTML = L.html; tipKey = L.key; }
    tip.hidden = false;
    const r = tip.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
    tip.style.left = Math.max(8, Math.min(W - r.width - 8, x + 14)) + "px";
    tip.style.top = Math.max(8, Math.min(H - r.height - 8, y + 18)) + "px";
    if (window.RLAch) { if (L.kind === "tex") RLAch.unlock("qed"); else if (L.kind === "foreign") RLAch.unlock("rosetta"); }
    clearTimeout(tipTimer); if (ms) tipTimer = setTimeout(() => { tip.hidden = true; tipKey = null; }, ms);
  }
  const blocked = (e) => !e.target.closest || e.target.closest("a,button,input,textarea,select,label,.panel,header,.scene-ctl,#scene-act,.toast");
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    if (blocked(e)) { tip.hidden = true; tipKey = null; return; }
    showTip(e.clientX, e.clientY, 0);
  }, { passive: true });
  window.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" && !blocked(e)) showTip(e.clientX, e.clientY, 3500); });

  // ---------- no keyboard: a small box does what typing does ----------
  // on phones, holding a finger on the background (or flap's corner button) opens it. a background's
  // name jumps there, hello says hello, ? lists what to tap, and anything else is written on flap
  // or, elsewhere, defined if it's one of the rare words.
  const box = document.createElement("form");
  box.id = "type-box"; box.hidden = true; box.setAttribute("autocomplete", "off");
  box.innerHTML = '<input type="text" aria-label="a word, or a background\'s name" placeholder="a word, or a name" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" maxlength="28">' +
    '<button type="submit">go</button><button type="button" data-q aria-label="what can i do here?">?</button><button type="button" data-x aria-label="close">×</button>';
  document.body.appendChild(box);
  const field = box.querySelector("input");
  function openBox() { box.hidden = false; field.value = ""; field.focus({ preventScroll: true }); }
  function closeBox() { box.hidden = true; field.blur(); }
  function sayText(raw) {
    const w = raw.trim().toLowerCase().replace(/\s+/g, " ");
    if (!w) return false;
    if (w === "?") { help(); return false; }
    if (/^hello(\(\))?[.!]?$/.test(w) && window.hello) { toast(esc(window.hello()), 6000); return true; }
    const squash = (v) => v.replace(/[\s-]/g, "");
    const m = (window.RLModes || []).find((n) => squash(n) === squash(w));
    if (m) {
      if (window.RLSetBg && window.RLSetBg(m)) { toast(`bg: ${m}`, 1800); if (window.RLAch) RLAch.unlock("summon"); }
      else toast(`bg: ${m} · <small>already here</small>`, 1800);
      return true;
    }
    if (onFlap()) {                                    // keep the box open for more words
      clearTimeout(fTimer); clearTimeout(pend); fbuf = w;
      commit().then((ok) => { if (!ok) toast(`<small>flap only writes words in its dictionary</small>`, 3000); });
      return false;
    }
    const g = (window.RLGloss && RLGloss.get(w)) || WORDS[w];
    if (g) { toast(/[а-яё]/.test(w) ? g : `<i>${esc(w)}</i> · ${g}`, 7000); if (window.RLAch) RLAch.word(w); return true; }
    toast(`<i>${esc(w)}</i> · <small>not a background, or a word on file.</small>`, 5000);
    return false;
  }
  box.addEventListener("submit", (e) => { e.preventDefault(); const done = sayText(field.value); field.value = ""; if (done) closeBox(); });
  box.addEventListener("click", (e) => {
    if (e.target.closest("[data-x]")) closeBox();
    else if (e.target.closest("[data-q]")) { help(); field.focus({ preventScroll: true }); }
  });
  field.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); closeBox(); } });
  window.RLType = { open: openBox, close: closeBox };

  if (touchy) {
    // flap's corner button writes on the board
    if (window.RLScenes && RLScenes.flap && !RLScenes.flap.action) {
      RLScenes.flap.action = { label: () => "write ✎", run: openBox, title: "write a word on the board" };
      if (window.RLSyncAction) RLSyncAction();
    }
    // a long press on the background opens the box. it opens on lift, so the phone's keyboard comes up with it
    let lp = 0, armed = false, sx = 0, sy = 0;
    const cancel = () => { clearTimeout(lp); lp = 0; armed = false; };
    window.addEventListener("pointerdown", (e) => {
      cancel();
      if (e.pointerType === "mouse" || !e.isPrimary || blocked(e) || e.target.closest("#type-box,#picker,#explore-pill")) return;
      sx = e.clientX; sy = e.clientY; lp = setTimeout(() => { armed = true; if (navigator.vibrate) navigator.vibrate(8); }, 550);
    });
    window.addEventListener("pointermove", (e) => { if (lp && Math.hypot(e.clientX - sx, e.clientY - sy) > 12) cancel(); }, { passive: true });
    window.addEventListener("pointerup", () => { const go = armed; cancel(); if (go) openBox(); });
    window.addEventListener("pointercancel", cancel);
  }
})();
