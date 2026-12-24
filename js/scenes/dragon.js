/*
 * dragon: curves that grow by copying themselves. each generation the whole curve so far is copied
 * and the copy swings round a pivot, doubling (or tripling) it. three of them take turns:
 *   heighway dragon: fold a strip of paper in half again and again, open every fold to a right angle.
 *     here the copy is reversed and swings 90° about the end. its segments never cross.
 *   lévy c curve: the copy keeps its direction and swings 90° about the end; it overlaps itself.
 *   terdragon: two copies, the first swung 120°, the second carried along at the end of the first.
 *   twin dragon: two heighway dragons joined at both ends, the second the first turned half round.
 *     together they make a tile.
 *   fudgeflake: three terdragons around a triangle, each growing on its own side. also a tile.
 *   alternate folding: the paper strip again, but each fold goes the opposite way to the last.
 * the camera settles on a frame that holds the whole swing before it starts, so it doesn't chase
 * the curve. colored along its length. click or tap to grow the next one.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "dragon", BG = "#060809";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const SWING = 1.6, REST = 7;
  const PALS = [[[20, 120, 140], [122, 215, 240], [255, 200, 120]], [[150, 50, 40], [255, 140, 90], [255, 236, 190]], [[40, 90, 60], [150, 220, 120], [240, 250, 200]], [[30, 60, 150], [120, 170, 255], [250, 250, 255]]];
  const rot = (P, ox, oy, a, tx, ty) => { const c = Math.cos(a), s = Math.sin(a); return P.map(([x, y]) => [tx + (x - ox) * c - (y - oy) * s, ty + (x - ox) * s + (y - oy) * c]); };
  const heighway = (P, a) => { const [ex, ey] = P[P.length - 1]; return P.concat(rot(P.slice(0, -1).reverse(), ex, ey, a, ex, ey)); };
  const terdragon = (P, a) => {
    const [ex, ey] = P[P.length - 1], [sx, sy] = P[0], B = rot(P.slice(1), sx, sy, a, ex, ey), [fx, fy] = B[B.length - 1];
    return P.concat(B, P.slice(1).map(([x, y]) => [x - sx + fx, y - sy + fy]));
  };
  // a path made of k equal sides, each grown on its own (the rules don't care where a side sits or which way it points),
  // then laid end to end again, since growing a side moves its far end
  const sides = (P, k, f, a) => {
    const m = (P.length - 1) / k; let out = [P[0]];
    for (let i = 0; i < k; i++) {
      const G = f(P.slice(i * m, (i + 1) * m + 1), a), [lx, ly] = out[out.length - 1], dx = lx - G[0][0], dy = ly - G[0][1];
      for (let j = 1; j < G.length; j++) out.push([G[j][0] + dx, G[j][1] + dy]);
    }
    return out;
  };
  const tri = [0, 1, 2].map((i) => [Math.cos(Math.PI / 2 + i * 2 * Math.PI / 3), Math.sin(Math.PI / 2 + i * 2 * Math.PI / 3)]);
  const CURVES = [
    { name: "heighway dragon", gens: 14, angle: Math.PI / 2, rule: "copy it, reverse it, swing it 90° about the end", fact: "none crossing", grow: heighway },
    { name: "lévy c curve", gens: 14, angle: Math.PI / 2, rule: "copy it, swing the copy 90° about the end", fact: "many overlapping",
      grow(P, a) { const [ex, ey] = P[P.length - 1], [sx, sy] = P[0]; return P.concat(rot(P.slice(1), sx, sy, a, ex, ey)); } },
    { name: "terdragon", gens: 9, angle: 2 * Math.PI / 3, rule: "two copies: one swung 120°, one carried on its end", fact: "touching, never crossing", grow: terdragon },
    { name: "twin dragon", gens: 13, angle: Math.PI / 2, start: [[0, 0], [1, 0], [0, 0]], rule: "two heighway dragons end to end, one turned half round", fact: "a closed tile",
      grow: (P, a) => sides(P, 2, heighway, a) },
    { name: "fudgeflake", gens: 8, angle: 2 * Math.PI / 3, start: tri.concat([tri[0]]), sign: -1, rule: "three terdragons around a triangle, each growing on its side", fact: "a closed tile",
      grow: (P, a) => sides(P, 3, terdragon, a) },
    { name: "alternate folding", gens: 14, angle: Math.PI / 2, alt: true, rule: "fold the strip again, each fold the other way to the last", fact: "none crossing", grow: heighway },
  ];
  const bbox = (Q) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [a, b] of Q) { if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; } return [x0, x1, y0, y1]; };
  const slug = (n) => n.normalize("NFD").replace(/[^a-z ]/g, "").replace(/ /g, "-");
  const scene = {
    accent: "#7ad7f0", bg: BG,
    // a new window size: the same curve at the same generation, reframed
    resize(x, w, h) {
      if (!this.pts) return this.setup(x, w, h);
      this.x = x; this.w = w; this.h = h; this.view = null; this.plan();
    },
    setup(x, w, h) { this.x = x; this.w = w; this.h = h; this.pal = (Math.random() * PALS.length) | 0; this.ci = this.ci === undefined ? (Math.random() * CURVES.length) | 0 : this.ci; this.reset(null); },
    // a link to this curve, folded this way round
    share() { return this.C ? slug(this.C.name) + (this.C.sign ? "" : this.sign > 0 ? "_l" : "_r") : ""; },
    open(s) { const [n, side] = s.split("_"), i = CURVES.findIndex((c) => slug(c.name) === n); if (i >= 0) { this.ci = i; this.hand = side === "l" ? 1 : side === "r" ? -1 : 0; } },
    reset(t) {
      this.C = CURVES[this.ci];
      this.pts = (this.C.start || [[0, 0], [1, 0]]).map((p) => p.slice()); this.gen = 0; this.t0 = t; this.sign = this.C.sign || this.hand || (Math.random() < 0.5 ? 1 : -1); this.hand = 0;
      this.view = null; this.plan();
    },
    // the frame for this generation's swing: every pose from start to finish fits, decided once
    plan() {
      const fit = (b) => ({ s: Math.min(this.w * 0.86 / Math.max(1e-6, b[1] - b[0]), this.h * 0.78 / Math.max(1e-6, b[3] - b[2])), cx: (b[0] + b[1]) / 2, cy: (b[2] + b[3]) / 2 });
      let B = bbox(this.pts);
      if (this.gen < this.C.gens) for (let f = 0; f <= 1; f += 0.125) {
        const b = bbox(this.grown(f * this.C.angle));
        B = [Math.min(B[0], b[0]), Math.max(B[1], b[1]), Math.min(B[2], b[2]), Math.max(B[3], b[3])];
      }
      const V = this.view, b0 = this.gen < this.C.gens ? bbox(this.grown(0)) : B;
      // the terdragons' copies land in a straight line before they swing: if that already spills out of the
      // old frame, cut to the new one instead of easing
      const inside = V && b0[0] >= V.cx - this.w / 2 / V.s && b0[1] <= V.cx + this.w / 2 / V.s && b0[2] >= V.cy - this.h / 2 / V.s && b0[3] <= V.cy + this.h / 2 / V.s;
      this.to = fit(B); this.from = inside ? V : this.to;
    },
    grown(a) { return this.C.grow(this.pts, a * this.sign * (this.C.alt && this.gen % 2 ? -1 : 1)); },
    color(u) {
      const P = PALS[this.pal], k = Math.min(1, (u * 2) | 0), f = u * 2 - k;
      return P[k].map((v, i) => Math.round(v + (P[k + 1][i] - v) * f));
    },
    draw(Q, label, ease) {
      const { x, w, h, from: A, to: B } = this, e = ease * ease * (3 - 2 * ease);
      const V = this.view = { s: A.s * Math.pow(B.s / A.s, e), cx: A.cx + (B.cx - A.cx) * e, cy: A.cy + (B.cy - A.cy) * e };
      x.fillStyle = BG; x.fillRect(0, 0, w, h);
      x.lineCap = "round"; x.lineJoin = "round"; x.lineWidth = Math.max(1, Math.min(4, V.s * 0.35));
      const seg = 48, n = Q.length - 1;
      for (let k = 0; k < n; k += seg) {
        const c = this.color(k / n); x.strokeStyle = `rgb(${c})`; x.beginPath();
        for (let i = k; i <= Math.min(n, k + seg); i++) { const px = w / 2 + (Q[i][0] - V.cx) * V.s, py = h / 2 + (Q[i][1] - V.cy) * V.s; i === k ? x.moveTo(px, py) : x.lineTo(px, py); }
        x.stroke();
      }
      const lx = Math.max(14, w * 0.02), fs = Math.max(12, Math.min(14, h * 0.016));
      x.textAlign = "left";
      const facts = `${(Q.length - 1).toLocaleString("en-US")} segments, ${this.C.fact}`;
      x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(210,225,230,0.55)";
      // the lines stay in the left gutter while the page is up (wrapped, not run under the panel); a
      // phone or explore mode has the whole width, and shrinks the text only if a line still won't fit
      const G = window.RLGutter ? window.RLGutter(w) : 0, room = G >= 150 ? G - lx - 12 : w - 2 * lx;
      const wrap = (s) => {
        if (G < 150) return [s];
        const out = []; let cur = "";
        for (const wd of s.split(" ")) { const t = cur ? cur + " " + wd : wd; if (cur && x.measureText(t).width > room) { out.push(cur); cur = wd; } else cur = t; }
        return cur ? out.concat(cur) : out;
      };
      const lines = wrap(this.C.rule).concat(wrap(facts));
      const wide = Math.max(...lines.map((l) => x.measureText(l).width)) || 1;   // shrink to fit a phone
      if (wide > room) x.font = `${Math.max(8, fs * room / wide).toFixed(1)}px ${MONO}`;
      const gap = fs * 1.4;
      lines.forEach((l, i) => x.fillText(l, lx, h - fs - (lines.length - 1 - i) * gap));
      x.font = `italic ${Math.round(fs * 1.6)}px ${SERIF}`; x.fillStyle = "rgba(236,240,240,0.85)";
      const head = x.measureText(label).width > room ? label.split(" · ") : [label];   // name over generation, if need be
      head.forEach((l, i) => x.fillText(l, lx, h - fs - (lines.length - 1) * gap - fs * 1.5 - (head.length - 1 - i) * fs * 1.8));
    },
    frame(t) {
      if (this.t0 === null) this.t0 = t;
      if (this.again) { this.again = false; this.next(t); }
      const e = t - this.t0, G = this.C.gens;
      if (this.gen < G) {
        let u = Math.min(1, e / SWING);
        if (u >= 1) { this.pts = this.grown(this.C.angle); this.gen++; this.t0 = t; u = 0; this.plan(); }   // no frame of the finished swing first
        const m = u * u * (3 - 2 * u);
        this.draw(this.gen < G ? this.grown(m * this.C.angle) : this.pts, `${this.C.name} · generation ${Math.min(this.gen + 1, G)} of ${G}`, Math.min(1, u * 1.6));
      } else {
        if (e > REST) this.next(t);
        else this.draw(this.pts, this.C.name, 1);
      }
    },
    next(t) { this.pal = (this.pal + 1) % PALS.length; this.ci = (this.ci + 1) % CURVES.length; this.reset(t); this.draw(this.pts, this.C.name, 0); },
    still() { while (this.gen < this.C.gens) { this.pts = this.grown(this.C.angle); this.gen++; } this.view = null; this.plan(); this.draw(this.pts, this.C.name, 1); },
  };
  window.addEventListener("pointerdown", (e) => {
    const r = document.documentElement;
    if (r.dataset.bg !== NAME || r.classList.contains("still") || e.target.closest("a,button,input,textarea,select,label,.panel,header")) return;
    scene.again = true;
  });
  window.RLScenes[NAME] = scene;
})();
