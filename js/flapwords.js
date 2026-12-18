/* everything flap can put on the board, with what it means. the lists are plain text, so they can be
 * edited without touching code: data/flap/words.txt (words and phrases, by language) and
 * data/flap/math.txt (equations; their svg comes from js/scenes/tex.js). the format is explained at
 * the top of each file. this reads them once per page and sets
 *   window.RLFlap      [text, gloss, tier, section, romanization, meaning]   (gloss.js, scenes.js, words.js)
 *   window.RLFlapMath  [tex, gloss, tier]
 * then fires "rl-flapwords" on window; window.RLFlapReady is a promise for the same moment. */
(function () {
  "use strict";
  const S = (s) => s.replace(/`/g, "\u0301");          // a backtick after a vowel marks the stress
  // a line split on |, with an optional tier (1, 2, or 3) as the last field
  function fields(line) {
    const f = line.split("|");
    let t = 1;
    if (f.length > 2 && /^\s*[123]\s*$/.test(f[f.length - 1])) t = +f.pop().trim();
    return { f, t };
  }
  const lines = (txt) => String(txt || "").replace(/^\uFEFF/, "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && l[0] !== "#");

  function words(txt) {
    const out = [], seen = new Set();
    let sec = "english";
    for (const line of lines(txt)) {
      const h = /^\[(.+)\]$/.exec(line);
      if (h) { sec = h[1].trim().toLowerCase(); continue; }
      const { f: raw, t } = fields(line), f = raw.map((x) => x.trim());
      const m = f[f.length - 1], ro = f.length > 2 ? f[1] : "";
      if (f.length < 2 || !f[0] || !m) { console.warn("flap: skipped a line with no meaning:", line); continue; }
      let k = f[0], g;
      if (sec === "russian") { k = f[0].replace(/`/g, ""); g = [S(f[0]), ro, m].filter(Boolean).join(" · "); }
      else if (ro) g = ro + " · " + (sec === "english" ? "" : sec + " · ") + m;
      else g = sec === "english" ? m : sec + " · " + m;
      if (seen.has(k)) { console.warn("flap: listed twice, kept the first:", k); continue; }
      seen.add(k); out.push([k, g, t, sec, ro, m]);
    }
    return out;
  }
  // tex can hold a | of its own (|x|), so the meaning is the last field and the tex is everything before it
  function math(txt) {
    const out = [], seen = new Set();
    for (const line of lines(txt)) {
      const { f, t } = fields(line);
      if (f.length < 2) continue;
      const g = f.pop().trim(), tex = f.join("|").trim();
      if (!tex || !g || seen.has(tex)) continue;
      seen.add(tex); out.push([tex, g, t]);
    }
    return out;
  }
  window.RLFlapParse = { words, math };
  if (typeof fetch !== "function" || typeof document === "undefined") return;

  window.RLFlap = window.RLFlap || [];
  const get = (u) => fetch(u).then((r) => (r.ok ? r.text() : "")).catch(() => "");
  window.RLFlapReady = Promise.all([get("/data/flap/words.txt"), get("/data/flap/math.txt")]).then(([w, m]) => {
    window.RLFlap = words(w);
    window.RLFlapMath = m ? math(m) : null;            // no list: the board shows everything in tex.js
    window.dispatchEvent(new Event("rl-flapwords"));
  });
})();
