/*
 * anagram: letter tiles that rearrange themselves into a second phrase with exactly the same
 * letters (dormitory, dirty room). three rows run at their own pace; each tile flies along an
 * arc to its new place, and above each row its letters sit sorted, the same for both phrases.
 * a couple are russian, one spanish. click or tap to make every row turn over now.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "anagram", BG = "#0d0a0b";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const PAIRS = [["listen", "silent"], ["the eyes", "they see"], ["dormitory", "dirty room"], ["astronomer", "moon starer"],
    ["the morse code", "here come dots"], ["a gentleman", "elegant man"], ["conversation", "voices rant on"],
    ["eleven plus two", "twelve plus one"], ["clint eastwood", "old west action"], ["debit card", "bad credit"],
    ["schoolmaster", "the classroom"], ["slot machines", "cash lost in me"], ["апельсин", "спаниель"], ["funeral", "real fun"],
    ["a decimal point", "i'm a dot in place"], ["william shakespeare", "i am a weakish speller"],
    ["fourth of july", "joyful fourth"], ["a telescope", "to see place"],
    ["the detectives", "detect thieves"], ["election results", "lies, let's recount"], ["evangelist", "evil's agent"],
    ["a shoplifter", "has to pilfer"], ["postmaster", "stamp store"], ["punishment", "nine thumps"], ["astronomers", "no more stars"],
    ["the meaning of life", "the fine game of nil"], ["statue of liberty", "built to stay free"], ["snooze alarms", "alas, no more z's"],
    ["the countryside", "no city dust here"], ["the public art galleries", "large picture halls, i bet"], ["elvis", "lives"],
    ["кабан", "банка"], ["amor", "roma"]];
  const NOTE = { "апельсин": "an orange, a spaniel", "кабан": "a boar, a jar", "amor": "spanish: love, rome" };
  const ROSE = [255, 159, 178];
  // x offset of every character, in tile widths: letters take a tile, a space takes most of one, and
  // punctuation (apostrophes, commas) takes a sliver, so it sits snugly between tiles instead of leaving a hole
  function lay(str) {
    const at = []; let x = 0;
    for (const ch of str) { at.push(x); x += /\p{L}/u.test(ch) ? 1 : ch === " " ? 0.6 : 0.22; }
    return { at, n: x };
  }
  const scene = {
    preview: true,   // parked (rob, 2026-12-14): only ?bg=anagram reaches it
    accent: "#ff9fb2", bg: BG,
    // a new window size: the same phrases mid-flight, their rows re-spaced (a switch between wide and
    // narrow changes how many rows there are, so that one starts over)
    resize(x, w, h) {
      if (!this.rows || (w / h > 1.1) !== this.wide) return this.setup(x, w, h);
      this.x = x; this.w = w; this.h = h;
      const n = this.rows.length; this.rows.forEach((R, i) => (R.y = h * (0.18 + (0.7 * i) / (n - 1))));
    },
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h; this.wide = w / h > 1.1;
      const n = this.wide ? 3 : 4; this.rows = [];
      const order = RLShuffle(PAIRS.map((_, i) => i));
      for (let i = 0; i < n; i++) this.rows.push({ y: h * (0.18 + (0.7 * i) / (n - 1)), q: order.slice(i * 6, i * 6 + 6), k: 0, t0: null, delay: i * 2.3, side: i % 2 });
      this.rows.forEach((R) => this.load(R));
    },
    load(R) {
      const [a, b] = PAIRS[R.q[R.k % R.q.length]], flip = Math.random() < 0.5;
      R.from = flip ? b : a; R.to = flip ? a : b; R.A = lay(R.from); R.B = lay(R.to);
      // punctuation marks, drawn as small hanging marks once their phrase has settled
      R.marks = (str, P) => [...str].map((c, i) => [c, P.at[i]]).filter(([c]) => !/\p{L}/u.test(c) && c !== " ");
      // pair each tile of the first phrase with a tile of the second carrying the same letter
      const src = [...R.from].map((c, i) => [c, i]).filter(([c]) => /\p{L}/u.test(c));
      const dst = [...R.to].map((c, i) => [c, i]).filter(([c]) => /\p{L}/u.test(c));
      const used = new Set();
      R.tiles = src.map(([c, i]) => {
        let best = -1, bd = Infinity;
        dst.forEach(([d, j], k) => { if (d === c && !used.has(k) && Math.abs(j - i) < bd) { bd = Math.abs(j - i); best = k; } });
        used.add(best); return { c, i, j: dst[best][1], up: Math.random() < 0.5 };
      });
    },
    frame(t) {
      for (const R of this.rows) {
        if (R.t0 === null) R.t0 = t + R.delay;
        if (this.flipAll) { R.t0 = Math.min(R.t0, t - 2.5); }
        if (t - R.t0 > 9) { R.k++; this.load(R); R.t0 = t; }
      }
      this.flipAll = false;
      this.draw(t);
    },
    draw(t) {
      const { x, w, h } = this;
      x.fillStyle = BG; x.fillRect(0, 0, w, h);
      for (const R of this.rows) {
        const L = Math.max(R.A.n, R.B.n), s = Math.min(this.wide ? w * 0.034 : w * 0.06, (w * 0.94) / L), gap = s * 0.14;
        const width = (n) => n * s, e = t - R.t0, u = Math.min(1, Math.max(0, (e - 2.5) / 2.2));
        const ox0 = this.wide ? (R.side ? w - width(R.A.n) - w * 0.03 : w * 0.03) : (w - width(R.A.n)) / 2;
        const ox1 = this.wide ? (R.side ? w - width(R.B.n) - w * 0.03 : w * 0.03) : (w - width(R.B.n)) / 2;
        for (const T of R.tiles) {
          const lag = (R.A.at[T.i] / L) * 0.35, v = Math.min(1, Math.max(0, (u - lag) / (1 - 0.35))), m = v * v * (3 - 2 * v);
          const a0 = ox0 + R.A.at[T.i] * s, a1 = ox1 + R.B.at[T.j] * s, px = a0 + (a1 - a0) * m;
          const py = R.y + Math.sin(m * Math.PI) * s * 1.1 * (T.up ? -1 : 1) - s / 2;
          const moving = m > 0 && m < 1;
          x.fillStyle = moving ? "#2a1f22" : "#1b1517"; x.fillRect(px + gap / 2, py, s - gap, s);
          x.strokeStyle = moving ? `rgba(${ROSE},0.8)` : "rgba(255,220,226,0.18)"; x.lineWidth = 1; x.strokeRect(px + gap / 2 + 0.5, py + 0.5, s - gap - 1, s - 1);
          x.fillStyle = moving ? `rgb(${ROSE})` : "rgba(248,238,232,0.88)";
          x.font = `${Math.round(s * 0.56)}px ${SERIF}`; x.textAlign = "center"; x.textBaseline = "middle";
          x.fillText(T.c, px + s / 2, py + s * 0.54);
        }
        if (u <= 0 || u >= 1) {
          const [str, P, ox] = u >= 1 ? [R.to, R.B, ox1] : [R.from, R.A, ox0];
          x.fillStyle = "rgba(248,238,232,0.88)"; x.font = `${Math.round(s * 0.56)}px ${SERIF}`; x.textAlign = "center"; x.textBaseline = "middle";
          for (const [c, at] of R.marks(str, P)) x.fillText(c, ox + (at + 0.11) * s, R.y + (c === "'" || c === "’" ? -s * 0.3 : s * 0.3));
        }
        // the phrase it is, once settled, in small type under the tiles
        const settled = u >= 1 ? R.to : u <= 0 ? R.from : "";
        if (settled) {
          x.font = `${Math.max(11, Math.round(s * 0.24))}px ${MONO}`; x.fillStyle = "rgba(255,220,226,0.45)"; x.textAlign = "left"; x.textBaseline = "top";
          const ox = u >= 1 ? ox1 : ox0;
          x.fillText(`“${settled}”` + (NOTE[R.from] || NOTE[R.to] ? `  ${NOTE[R.from] || NOTE[R.to]}` : ""), ox + gap / 2, R.y + s * 0.62);
        }
        // the working: both phrases sort to the same letters (their "alphagram")
        const ag = R.tiles.map((T) => T.c).sort((a, b) => a.localeCompare(b)).join("");
        x.font = `${Math.max(10, Math.round(s * 0.2))}px ${MONO}`; x.fillStyle = `rgba(${ROSE},${(0.25 + 0.3 * Math.sin(Math.min(1, u) * Math.PI)).toFixed(3)})`;
        x.textBaseline = "top"; x.textAlign = "left";
        const ox = u >= 0.5 ? ox1 : ox0;
        x.fillText(`${ag} · ${ag.length} letters`, ox + gap / 2, R.y - s * 1.0);
      }
    },
    still() { this.rows.forEach((R) => (R.t0 = -100)); this.draw(0); },
  };
  window.addEventListener("pointerdown", (e) => {
    const r = document.documentElement;
    if (r.dataset.bg !== NAME || r.classList.contains("still") || e.target.closest("a,button,input,textarea,select,label,.panel,header")) return;
    scene.flipAll = true;
  });
  window.RLScenes[NAME] = scene;
})();
