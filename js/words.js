// words page: what the flap board has shown this visitor (js/scenes.js keeps the list, "flap-seen"),
// sorted by language, with a filter, a search, and one entry for the day that every visitor gets on
// the same date. the entries themselves come from data/flap/words.txt (js/flapwords.js reads it)
(function () {
  "use strict";
  const list = document.getElementById("words-list");
  if (!list) return;

  const key = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const coll = new Intl.Collator("en", { sensitivity: "base" });
  const chars = (t) => (window.Intl && Intl.Segmenter ? [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(t)].map((x) => x.segment) : [...t]);
  // an entry as the page shows it: its language, a headword (russian with its stress marks), how it's said, what it means
  const entry = ([k, g, t, sec, ro, m]) => {
    let l = sec || "english", r = ro || "", head = k;
    if (l === "russian") head = g.split(" · ")[0];
    else if (l === "british") { l = "english"; r = "british"; }
    else { const p = /^(.+?) \((.+)\)$/.exec(l); if (p) { l = p[1]; r = r ? r + " · " + p[2] : p[2]; } }
    return { k, head, t: t || 1, l, r, m: m || g, plain: key(head) };
  };

  function start() {
    const all = (window.RLFlap || []).map(entry);
    if (!all.length) return;
    all.sort((a, b) => coll.compare(a.plain, b.plain));
    const Seen = window.RLFlapSeen;

    // the entry for the day: same for everyone on a date, short enough for the tiles. it's shown, so it counts as seen
    const now = new Date(), day = Math.floor((now.getTime() - now.getTimezoneOffset() * 6e4) / 864e5);
    const pool = all.filter((w) => w.t < 3 && chars(w.head).length <= 14);
    let h = day * 2654435761 >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13;
    const today = pool[(h >>> 0) % pool.length];
    const tiles = document.getElementById("words-today");
    if (tiles && today) {
      const d = document.createElement("p"); d.className = "today-d";
      const tm = document.createElement("time");
      tm.dateTime = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      tm.textContent = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }).toLowerCase();
      d.append(tm);
      const row = document.createElement("p"); row.className = "flaps"; row.setAttribute("aria-label", today.head);
      chars(today.head).forEach((c, i) => {
        const b = document.createElement("span"); b.className = c === " " ? "flap gap" : "flap"; b.textContent = c;
        b.style.animationDelay = (i * 55) + "ms"; b.setAttribute("aria-hidden", "true"); row.append(b);
      });
      const g = document.createElement("p"); g.className = "today-g";
      g.textContent = [today.l === "english" ? "" : today.l, today.r, today.m].filter(Boolean).join(" · ");
      tiles.append(d, row, g);
      if (Seen) Seen.add(today.k);
    }

    const chips = document.getElementById("words-langs"), q = document.getElementById("words-q"), meta = document.getElementById("words-count");
    let on = "all", words = [], langs = [];
    // only what this visitor has seen; the list grows while the board runs behind the page
    function collect() {
      const s = Seen ? Seen.all() : new Set(today ? [today.k] : []);
      words = all.filter((w) => s.has(w.k));
      const counts = new Map();
      for (const w of words) counts.set(w.l, (counts.get(w.l) || 0) + 1);
      langs = [...counts.entries()].sort((a, b) => b[1] - a[1] || coll.compare(a[0], b[0]));
      if (on !== "all" && !counts.has(on)) on = "all";
      if (meta) meta.textContent = `${words.length} of ${all.length}, in ${langs.length} ${langs.length === 1 ? "language" : "languages"}`;
      chips.textContent = "";
      chips.append(chip("all", words.length), ...langs.map(([l, n]) => chip(l, n)));
    }
    function chip(l, n) {
      const b = document.createElement("button"); b.type = "button"; b.dataset.l = l;
      b.append(l + " "); const c = document.createElement("small"); c.textContent = n; b.append(c);
      b.setAttribute("aria-pressed", l === on ? "true" : "false");
      b.addEventListener("click", () => { on = l; for (const c of chips.children) c.setAttribute("aria-pressed", c.dataset.l === on ? "true" : "false"); draw(); });
      return b;
    }
    function draw() {
      const s = key(q.value.trim());
      const show = words.filter((w) => (on === "all" || w.l === on) && (!s || key(w.head + " " + w.r + " " + w.m).includes(s)));
      const groups = new Map();
      for (const w of show) { if (!groups.has(w.l)) groups.set(w.l, []); groups.get(w.l).push(w); }
      list.textContent = "";
      for (const [l] of langs) {
        const g = groups.get(l); if (!g) continue;
        const sec = document.createElement("section"); sec.className = "words-group";
        const h2 = document.createElement("h2"); h2.textContent = l; sec.append(h2);
        const dl = document.createElement("dl");
        for (const w of g) {
          const d = document.createElement("div"); d.className = "w" + (w.t === 3 ? " long" : "");
          const dt = document.createElement("dt"); dt.textContent = w.head;
          if (l === "russian") dt.lang = "ru"; else if (l === "japanese") dt.lang = "ja"; else if (l === "mandarin") dt.lang = "zh";
          const dd = document.createElement("dd");
          if (w.r) { const r = document.createElement("span"); r.className = "w-r"; r.textContent = w.r; dd.append(r, " · "); }
          dd.append(w.m);
          d.append(dt, dd); dl.append(d);
        }
        sec.append(dl); list.append(sec);
      }
      if (!show.length) { const p = document.createElement("p"); p.className = "meta"; p.textContent = "nothing on the board by that name."; list.append(p); }
    }
    let soon = 0;
    window.addEventListener("rl-flapseen", () => { clearTimeout(soon); soon = setTimeout(() => { collect(); draw(); }, 250); });
    q.addEventListener("input", draw);
    collect(); draw();
  }
  if (window.RLFlap && window.RLFlap.length) start();
  else window.addEventListener("rl-flapwords", start, { once: true });
})();
