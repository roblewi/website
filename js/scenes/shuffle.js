/*
 * shuffle: a deck of 52, laid out as 52 colored columns in new-deck order (suits as color
 * families, ranks as lightness). it is riffle-shuffled seven times, with the cut and the drop
 * modelled the way real hands do it (gilbert-shannon-reeds), and the color order dissolves; the
 * gutter counts rising sequences and quotes bayer and diaconis's distance from random. then a new
 * deck gets eight perfect out-faro shuffles, which put all 52 cards back where they started; twelve
 * overhand shuffles, which barely mix it (rising sequences would look nearly random by then, so the
 * readout is a rank correlation instead); and a pile shuffle, a fixed deal that never mixes it at all.
 * click or tap to hurry the next shuffle.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "shuffle", BG = "#08080a";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
  const HUE = [[86, 140, 255], [255, 84, 96], [255, 170, 60], [80, 210, 140]];   // spades, hearts, diamonds, clubs
  // bayer & diaconis (1992): total variation distance from uniform after k riffles of 52 cards
  const TV = [1, 1, 1, 1, 1, 0.924, 0.614, 0.334, 0.167, 0.085, 0.043];
  const SUIT = [                                      // small vector suits (glyphs turn into emoji on some phones)
    (g) => { g.moveTo(0, -1); g.bezierCurveTo(0.9, -0.2, 0.9, 0.5, 0.25, 0.45); g.lineTo(0.35, 0.9); g.lineTo(-0.35, 0.9); g.lineTo(-0.25, 0.45); g.bezierCurveTo(-0.9, 0.5, -0.9, -0.2, 0, -1); },
    (g) => { g.moveTo(0, 0.9); g.bezierCurveTo(-1.1, 0, -0.8, -1, 0, -0.45); g.bezierCurveTo(0.8, -1, 1.1, 0, 0, 0.9); },
    (g) => { g.moveTo(0, -1); g.lineTo(0.7, 0); g.lineTo(0, 1); g.lineTo(-0.7, 0); g.closePath(); },
    (g) => { g.arc(0, -0.45, 0.38, 0, 7); g.moveTo(-0.42, 0.15); g.arc(-0.42, 0.15, 0.38, 0, 7); g.moveTo(0.8, 0.15); g.arc(0.42, 0.15, 0.38, 0, 7); g.moveTo(0.18, 0.3); g.lineTo(0.3, 0.95); g.lineTo(-0.3, 0.95); g.lineTo(-0.18, 0.3); },
  ];
  const col = (c, a) => { const s = (c / 13) | 0, r = c % 13, k = 0.45 + 0.55 * (r / 12); return `rgba(${HUE[s].map((v) => Math.round(v * k + 20 * (1 - k)))},${a})`; };
  const rising = (d) => { const pos = []; d.forEach((c, i) => (pos[c] = i)); let n = 1; for (let c = 1; c < 52; c++) if (pos[c] < pos[c - 1]) n++; return n; };
  // how much of the starting order is left: |rank correlation| between where cards began and where they are
  // (each overhand roughly turns the deck over, so its sign flips every time)
  const left = (d) => { let s = 0; d.forEach((c, i) => (s += (c - 25.5) * (i - 25.5))); return Math.abs(s) / 11713; };   // 11713 = 52(52² − 1)/12
  function riffle(d) {                                 // gilbert-shannon-reeds
    let k = 0; for (let i = 0; i < 52; i++) if (Math.random() < 0.5) k++;
    const A = d.slice(0, k), B = d.slice(k), out = [];
    while (A.length || B.length) out.push(Math.random() * (A.length + B.length) < A.length ? A.shift() : B.shift());
    return { deck: out, cut: k };
  }
  const faro = (d) => { const out = []; for (let i = 0; i < 26; i++) out.push(d[i], d[26 + i]); return { deck: out, cut: 26 }; };
  function overhand(d) {                               // small packets slid off the top, each landing on the last
    const hand = d.slice(), group = []; let out = [], g = 0;
    while (hand.length) {
      const n = Math.min(hand.length, 1 + ((Math.random() * 8) | 0)), pk = hand.splice(0, n);
      pk.forEach((c) => (group[c] = g)); g++; out = pk.concat(out);
    }
    return { deck: out, group, packets: g };
  }
  function piles(d, p) {                               // deal round into p piles, then stack them
    const P = [...Array(p)].map(() => []), group = [];
    d.forEach((c, i) => { P[i % p].unshift(c); group[c] = i % p; });
    return { deck: [].concat(...P), group, packets: p };
  }
  // the routines, in turn: how many shuffles each gets, and what it's for
  const MODES = { riffle: 7, faro: 8, overhand: 12, piles: 4 };
  const ORDER = ["riffle", "faro", "overhand", "piles"];
  const STILL = { riffle: 3, faro: 3, overhand: 3, piles: 1 };   // shuffles a still frame shows of a new deck

  const scene = {
    accent: "#ff5460", bg: BG,
    // a new window size: the same deck mid-shuffle, the cards resized
    resize(x, w, h) {
      if (!this.deck) return this.setup(x, w, h);
      this.x = x; this.w = w; this.h = h; this.cw = w / 52;
    },
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h; this.cw = w / 52;
      this.deck = [...Array(52).keys()]; this.prev = this.deck.slice(); this.pos = this.deck.map((_, i) => i);
      this.order = RLShuffle(ORDER.slice()); this.mode = this.order[0]; this.k = 0; this.t0 = null; this.cut = 26; this.group = null; this.packets = 0; this.phase = "rest"; this.skip = false;
      this.p = 5;
    },
    begin(t) {
      if (this.k >= MODES[this.mode]) {
        let i = this.order.indexOf(this.mode) + 1;
        if (i >= this.order.length) { const last = this.mode; do RLShuffle(this.order); while (this.order[0] === last); i = 0; }   // each kind once, then a new order
        this.mode = this.order[i]; this.k = 0;
        this.deck = [...Array(52).keys()]; this.p = 4 + ((Math.random() * 4) | 0);
      }
      this.prev = this.deck.slice(); this.once(); this.t0 = t;
    },
    once() {                                           // one shuffle of the current kind, applied to the live deck
      const r = this.mode === "riffle" ? riffle(this.deck) : this.mode === "faro" ? faro(this.deck) : this.mode === "overhand" ? overhand(this.deck) : piles(this.deck, this.p);
      this.deck = r.deck; this.cut = r.cut; this.group = r.group || null; this.packets = r.packets || 2; this.k++;
    },
    frame(t) {
      if (this.t0 === null) this.t0 = t - 2;
      const e = t - this.t0, cycle = this.mode === "faro" ? 4.2 : this.mode === "overhand" ? 3.6 : 5.5, done = this.k >= MODES[this.mode];
      if (e > (done ? cycle + 5 : cycle) || this.skip) { this.skip = false; this.begin(t); }
      this.draw(t - this.t0);
    },
    draw(e) {
      const { x, w, h, cw } = this;
      x.fillStyle = BG; x.fillRect(0, 0, w, h);
      // where each card was, where it is going; the two packets lift apart, then fall together card by card
      const was = []; this.prev.forEach((c, i) => (was[c] = i));
      const now = []; this.deck.forEach((c, i) => (now[c] = i));
      const top = h * 0.12, bh = h * 0.8;
      for (let c = 0; c < 52; c++) {
        const i0 = was[c], i1 = now[c], packet = this.group ? this.group[c] % 2 : i0 < this.cut ? 0 : 1;
        const lift = Math.min(1, e / 0.8) * (1 - Math.min(1, Math.max(0, (e - 0.8 - i1 * 0.045) / 0.5)));
        const u = Math.min(1, Math.max(0, (e - 0.8 - i1 * 0.045) / 0.5)), s = u * u * (3 - 2 * u);
        const px = (i0 + (i1 - i0) * s) * cw, py = top + (packet ? 1 : -1) * lift * h * 0.035;
        x.fillStyle = col(c, 0.28); x.fillRect(px + 1, py, cw - 2, bh);
        x.fillStyle = col(c, 0.9); x.fillRect(px + 1, py, cw - 2, Math.max(3, cw * 0.12));
        if (cw > 14) {
          x.font = `${Math.round(Math.min(cw * 0.42, 15))}px ${MONO}`; x.textAlign = "center"; x.textBaseline = "top";
          x.fillStyle = col(c, 0.95); x.fillText(RANKS[c % 13], px + cw / 2, py + cw * 0.25);
          const ss = Math.min(cw * 0.26, 8); x.save(); x.translate(px + cw / 2, py + cw * 0.25 + Math.min(cw * 0.42, 15) + ss * 1.6); x.scale(ss, ss);
          x.beginPath(); SUIT[(c / 13) | 0](x); x.fill(); x.restore();
        }
      }
      // the readout, bottom left
      const lx = Math.max(14, w * 0.02), fs = Math.max(12, Math.min(14, h * 0.016)), y = h - fs * 5.6, rs = rising(this.deck);
      x.fillStyle = "rgba(8,8,10,0.85)"; x.fillRect(0, y - fs * 2.2, Math.min(w, 560), fs * 8);
      x.textAlign = "left"; x.textBaseline = "alphabetic";
      x.font = `italic ${Math.round(fs * 1.6)}px ${SERIF}`; x.fillStyle = "rgba(240,236,226,0.85)";
      const titles = { riffle: `riffle ${this.k} of 7`, faro: `perfect out-faro ${this.k} of 8`, overhand: `overhand ${this.k} of 12`, piles: `pile shuffle ${this.k} of 4, ${this.p} piles` };
      x.fillText(titles[this.mode], lx, y);
      x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(220,220,228,0.6)";
      const done = this.k >= MODES[this.mode], home = this.deck.filter((c, i) => c === i).length;
      let a, b;
      const fresh = this.k === 0;                      // a new deck, not shuffled yet
      if (this.mode === "riffle") {
        a = `rising sequences: ${rs} · distance from random: ${TV[this.k].toFixed(3)}`;
        b = fresh ? "a new deck, in order" : done ? "seven riffles is enough (bayer and diaconis, 1992)" : `cut at ${this.cut}`;
      } else if (this.mode === "faro") {
        a = `in their starting place: ${home} of 52`;
        b = fresh ? "a new deck, cut exactly in half each time" : home === 52 ? "new-deck order again" : "cut at 26";
      } else if (this.mode === "overhand") {
        a = `old order left: ${Math.round(100 * left(this.deck))}% · ${fresh ? "no packets yet" : this.packets + " packets"}`;
        b = fresh ? "a new deck, in order" : done ? "still far from random. packets this size need a hundred or more" : "packets slide off the top, one onto the next";
      } else {
        a = `in their starting place: ${home} of 52 · rising sequences: ${rs}`;
        b = "the same deal every time, so it never mixes the deck";
      }
      if (w < 560) { a = a.replace("rising sequences", "rising").replace("distance from random", "tv").replace("in their starting place", "in place"); b = b.replace(" (bayer and diaconis, 1992)", "").replace(". packets this size need a hundred or more", ", even now"); }
      x.fillText(a, lx, y + fs * 1.7);
      x.fillText(b, lx, y + fs * 3.3);
    },
    // reduced motion: the deck at rest where it is. a deck not yet shuffled gets a few real shuffles of
    // the current kind first (riffles, faros, overhands, or one pile deal), so the picture says something
    // and the counts stay true when motion comes back. calling it again changes nothing
    still() {
      if (this.k === 0) for (let i = Math.min(STILL[this.mode], MODES[this.mode]); i > 0; i--) this.once();
      this.prev = this.deck.slice(); this.draw(10);
    },
  };
  window.addEventListener("pointerdown", (e) => {
    const r = document.documentElement;
    if (r.dataset.bg !== NAME || r.classList.contains("still") || e.target.closest("a,button,input,textarea,select,label,.panel,header")) return;
    scene.skip = true;
  });
  window.RLScenes[NAME] = scene;
})();
