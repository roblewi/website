/*
 * penrose: an endless zoom into a penrose tiling. two rhombs, a fat one and a thin one, cover the
 * plane without ever repeating. the zoom is the tiling's own rule: every tile splits into smaller
 * fat and thin tiles (robinson triangles, deflated by the golden ratio), so as the view grows by φ
 * the new edges fade in and the picture looks the same again, but never identical. count the tiles
 * on screen and fat ÷ thin tends to φ. the corner button colors the tiles by which of their ten
 * directions they point in, which shows the five-fold stars.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "penrose", BG = "#080a0c";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const PHI = (1 + Math.sqrt(5)) / 2, GROW = 6.5;     // seconds per factor of φ
  // children are kept if they are on screen at scale KEEP, a fifth of the way into the step. zooming
  // in only pushes tiles outward, so that covers the screen from then to the end of the step; pruning
  // at the end (scale φ) left the outer fifth of the screen without new edges while they faded in
  const KEEP = Math.pow(PHI, 0.2);
  const FAT = [79, 179, 191], THIN = [224, 122, 95];
  const DIRS = [[79, 179, 191], [98, 145, 214], [146, 120, 200], [203, 111, 150], [224, 122, 95], [222, 164, 84], [196, 196, 92], [128, 192, 110], [80, 186, 150], [64, 160, 170]];
  // a triangle: [kind, ax, ay, bx, by, cx, cy]; kind 0 = half a thin rhomb, 1 = half a fat one
  function split(T) {
    const out = [];
    for (const [k, ax, ay, bx, by, cx, cy] of T) {
      if (k === 0) {
        const px = ax + (bx - ax) / PHI, py = ay + (by - ay) / PHI;
        out.push([0, cx, cy, px, py, bx, by], [1, px, py, cx, cy, ax, ay]);
      } else {
        const qx = bx + (ax - bx) / PHI, qy = by + (ay - by) / PHI, rx = bx + (cx - bx) / PHI, ry = by + (cy - by) / PHI;
        out.push([1, rx, ry, cx, cy, ax, ay], [1, qx, qy, rx, ry, bx, by], [0, rx, ry, qx, qy, ax, ay]);
      }
    }
    return out;
  }
  const scene = {
    accent: "#4fb3bf", bg: BG, dirs: false,
    // a new window size: tiles off screen were dropped as it zoomed, so a smaller window carries on
    // and a larger one (which would show the holes) starts a new sun
    resize(x, w, h) {
      if (!this.T || w > this.w + 1 || h > this.h + 1) return this.setup(x, w, h);
      this.x = x; this.w = w; this.h = h; this.count();
    },
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h;
      this.edge = w < 700 ? 26 : 38;                 // tile edge in px at the start of each φ step
      // a sun of ten thin halves, split until the tiles are the right size for this screen
      const R = Math.hypot(w, h) * 0.75;
      let T = [];
      for (let i = 0; i < 10; i++) {
        let b = [Math.cos((2 * i - 1) * Math.PI / 10) * R, Math.sin((2 * i - 1) * Math.PI / 10) * R];
        let c = [Math.cos((2 * i + 1) * Math.PI / 10) * R, Math.sin((2 * i + 1) * Math.PI / 10) * R];
        if (i % 2) [b, c] = [c, b];
        T.push([0, 0, 0, b[0], b[1], c[0], c[1]]);
      }
      // keep the zoom center off the middle so the gutters show the new tiles arriving. on phones too:
      // zooming into the sun's exact center repeats the same picture every four steps
      this.cx = -w * 0.06; this.cy = 0;
      while (Math.hypot(T[0][3] - T[0][1], T[0][4] - T[0][2]) > this.edge * PHI) T = this.prune(split(T), 1);
      this.T = T; this.C = this.prune(split(T), KEEP); this.count(); this.t0 = null; this.f = 0;
    },
    // fat and thin halves whose centroid is on screen. counting every half that touches the screen
    // would favor fat ones (they are bigger, so more of them poke in from outside) and read high
    count() {
      const hw = this.w / 2, hh = this.h / 2; let fat = 0, n = 0;
      for (const t of this.T) {
        const X = (t[1] + t[3] + t[5]) / 3, Y = (t[2] + t[4] + t[6]) / 3;
        if (Math.abs(X) < hw && Math.abs(Y) < hh) { n++; if (t[0]) fat++; }
      }
      this.fat = fat; this.thin = n - fat;
    },
    prune(T, s) {                                    // drop triangles that will stay off screen for this step
      const hw = this.w / 2 + 60, hh = this.h / 2 + 60;
      return T.filter((t) => {
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (let i = 1; i < 7; i += 2) { const X = (t[i] - this.cx) * s + this.cx, Y = (t[i + 1] - this.cy) * s + this.cy; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
        return x1 > -hw && x0 < hw && y1 > -hh && y0 < hh;
      });
    },
    color(t) {
      if (!this.dirs) return t[0] ? FAT : THIN;
      const a = Math.atan2(t[2] - (t[4] + t[6]) / 2, t[1] - (t[3] + t[5]) / 2);   // apex direction, one of ten
      return DIRS[((Math.round(a / (Math.PI / 5)) % 10) + 10) % 10];
    },
    // the geometry only changes once per φ step, so each tiling is turned into paths once, in its own
    // coordinates, and every frame just draws them through a canvas transform. k is the extra scale a
    // cache is drawn at: when the children become the tiles they are rescaled by φ, and the children's
    // paths are reused with k = φ instead of being rebuilt
    cache(T, k) {
      // one path per color. two halves of the same color that share their b-c diagonal are one rhomb,
      // filled as a single quad, which halves the edges the canvas has to rasterize
      const fill = new Map(), q = (v) => Math.round(v * 64), half = new Map();
      for (const t of T) {
        const c = this.color(t), b = q(t[3]) + "," + q(t[4]), d = q(t[5]) + "," + q(t[6]), key = (b < d ? b + " " + d : d + " " + b) + " " + c.join();
        const u = half.get(key);
        if (u) half.delete(key); else { half.set(key, t); continue; }
        let p = fill.get(c); if (!p) fill.set(c, p = new Path2D());
        p.moveTo(t[1], t[2]); p.lineTo(t[3], t[4]); p.lineTo(u[1], u[2]); p.lineTo(t[5], t[6]); p.closePath();
      }
      for (const t of half.values()) {                 // halves whose partner was pruned off screen
        const c = this.color(t); let p = fill.get(c); if (!p) fill.set(c, p = new Path2D());
        p.moveTo(t[1], t[2]); p.lineTo(t[3], t[4]); p.lineTo(t[5], t[6]); p.closePath();
      }
      // the rhomb outlines: c-a and a-b of every half, leaving the shared b-c diagonal out. neighbors
      // share each side, so each is drawn once (overlaps in one stroke never add up, so this looks the same)
      const line = new Path2D(), seen = new Set();
      const seg = (x0, y0, x1, y1) => {
        const a = q(x0) + "," + q(y0), b = q(x1) + "," + q(y1), key = a < b ? a + " " + b : b + " " + a;
        if (seen.has(key)) return; seen.add(key); line.moveTo(x0, y0); line.lineTo(x1, y1);
      };
      for (const t of T) { seg(t[5], t[6], t[1], t[2]); seg(t[1], t[2], t[3], t[4]); }
      return { T, k, dirs: this.dirs, fill, line };
    },
    paths(which) {                                     // the cache for this.T or this.C, rebuilt only when stale
      const T = this[which], c = this["p" + which];
      if (c && c.T === T && c.dirs === this.dirs) return c;
      return (this["p" + which] = this.cache(T, 1));
    },
    layer(P, s, fillA, lineA) {
      const { x, w, h, cx, cy } = this, S = s * P.k, ox = w / 2 + cx, oy = h / 2 + cy;
      x.save(); x.transform(S, 0, 0, S, ox - cx * S, oy - cy * S);
      if (fillA > 0) for (const [c, p] of P.fill) { x.fillStyle = `rgba(${c},${fillA})`; x.fill(p); }
      if (lineA > 0) { x.strokeStyle = `rgba(236,232,220,${lineA})`; x.lineWidth = 1 / S; x.lineJoin = "round"; x.stroke(P.line); }
      x.restore();
    },
    draw() {
      const { x, w, h, f } = this, s = Math.pow(PHI, f);
      x.fillStyle = BG; x.fillRect(0, 0, w, h);
      // the current tiles, and their children fading in as the view nears the next factor of φ
      const e = f * f * (3 - 2 * f), pT = this.paths("T");
      this.layer(pT, s, 0.2 * (1 - e), 0);
      if (e > 0) { const pC = this.paths("C"); this.layer(pC, s, 0.2 * e, 0.32 * e); }
      this.layer(pT, s, 0, 0.32);
      // fat ÷ thin on screen, counted when the tiles change (see count)
      const fs = Math.max(11, Math.min(13, h * 0.015)), lx = Math.max(14, w * 0.02);
      x.fillStyle = "rgba(8,10,12,0.85)"; x.fillRect(lx - 10, h - fs * 5.6, fs * 15, fs * 5.6); x.fillRect(w - 190, h - 56, 190, 56);
      x.textAlign = "left"; x.font = `italic ${Math.round(fs * 1.6)}px ${SERIF}`; x.fillStyle = "rgba(236,232,220,0.9)";
      x.fillText("penrose", lx, h - fs * 3.6);
      x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(236,232,220,0.55)";
      x.fillText(`fat ÷ thin  ${(this.fat / Math.max(1, this.thin)).toFixed(4)}`, lx, h - fs * 2.2);
      x.fillText(`golden φ    1.6180`, lx, h - fs * 0.8);
    },
    frame(t) {
      if (this.t0 === null) this.t0 = t;
      this.f = (t - this.t0) / GROW;
      if (this.f >= 1) {                             // one φ step done: the children become the tiles, rescaled
        const { cx, cy } = this;
        this.T = this.C.map((q) => { const r = q.slice(); for (let i = 1; i < 7; i += 2) { r[i] = (r[i] - cx) * PHI + cx; r[i + 1] = (r[i + 1] - cy) * PHI + cy; } return r; });
        // some children have left the screen by now and are dropped; if none have, their paths serve as
        // the new tiles' paths, drawn φ larger
        const pC = this.pC && this.pC.T === this.C && this.pC.dirs === this.dirs ? this.pC : null;
        this.T = this.prune(this.T, 1); this.C = this.prune(split(this.T), KEEP); this.count();
        this.pT = pC && pC.T.length === this.T.length ? { ...pC, T: this.T, k: pC.k * PHI } : null; this.pC = null;
        this.t0 = t; this.f = 0;
      }
      this.draw();
    },
    still() { this.f = 0; this.draw(); },
    action: {
      label: () => (scene.dirs ? "color: direction" : "color: shape"),
      title: "color the tiles by shape, or by which of ten directions they point",
      run: () => { scene.dirs = !scene.dirs; if (scene.dirs && window.RLAch) RLAch.unlock("penrose"); },
    },
  };
  window.RLScenes[NAME] = scene;
})();
