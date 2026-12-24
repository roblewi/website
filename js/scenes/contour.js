/*
 * contour: a slowly shifting landscape drawn only by its level sets, like a survey map.
 * the height field is a few drifting hills and hollows over long, slow waves; marching
 * squares traces each level, every fifth one heavier and labeled. each visit picks one of five map styles, each running through several hues from valleys to summits. every twenty
 * seconds or so the map moves on: the old hills sink while new ones rise and the colors slide to a new style,
 * so the lines flow into the next landscape rather than cutting to it. move the pointer (or tap) to
 * raise a hill that settles back down.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "contour", BG = "#07060a";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace';
  // map styles, one picked per visit. each runs through several hues from low to high ground, so
  // valleys, slopes and summits read as different places rather than shades of one color
  const RAMPS = [
    { name: "survey", accent: "#e6b45a", c: [[40, 90, 190], [70, 160, 220], [90, 200, 190], [110, 200, 120], [190, 205, 100], [235, 180, 80], [225, 110, 70], [240, 225, 220]] },
    { name: "dusk", accent: "#f0a07a", c: [[60, 60, 150], [110, 70, 170], [170, 80, 170], [220, 90, 130], [245, 130, 100], [250, 185, 110], [250, 230, 170]] },
    { name: "aurora", accent: "#8de0b0", c: [[30, 90, 80], [40, 150, 110], [80, 210, 160], [90, 190, 220], [120, 130, 235], [180, 100, 220], [240, 120, 190]] },
    { name: "desert", accent: "#e0a070", c: [[90, 110, 170], [120, 150, 150], [150, 170, 120], [215, 190, 130], [225, 150, 90], [200, 95, 70], [245, 225, 200]] },
    { name: "glacier", accent: "#9fd8e8", c: [[20, 70, 120], [30, 120, 160], [60, 175, 185], [150, 215, 200], [205, 225, 240], [190, 175, 235], [255, 250, 250]] },
  ];
  let RAMP = RAMPS[0].c, FROM = null, MIX = 1;   // while a new map rises, colors blend from FROM to RAMP
  const LEVELS = 22;
  const NEXT_MIN = 6, NEXT_SPAN = 8, MORPH = 10;   // a new map rises over 10 s, then holds 6-14 s: one every 16-24 s
  function ramp(R, u) {
    const p = Math.max(0, Math.min(1, u)) * (R.length - 1), i = Math.min(R.length - 2, p | 0), f = p - i;
    return R[i].map((v, k) => v + (R[i + 1][k] - v) * f);
  }
  function col(u) {
    const b = ramp(RAMP, u);
    if (!FROM || MIX >= 1) return b.map(Math.round);
    const a = ramp(FROM, u);
    return a.map((v, k) => Math.round(v + (b[k] - v) * MIX));
  }
  const ease = (m) => m * m * (3 - 2 * m);
  function newHills() {
    const hs = [];
    for (let k = 0; k < 7; k++) hs.push({
      x: Math.random(), y: Math.random(), vx: (Math.random() - 0.5) * 0.008, vy: (Math.random() - 0.5) * 0.008,
      a: (Math.random() < 0.3 ? -1 : 1) * (0.5 + Math.random() * 0.6), r: 0.1 + Math.random() * 0.14,
    });
    return hs;
  }

  const scene = {
    accent: "#e6b45a", bg: "#070a08",
    // a new window size: the same hills (they live in 0..1 coordinates) on a field grid of the new size
    resize(x, w, h) {
      if (!this.hills) return this.setup(x, w, h);
      this.x = x; this.w = w; this.h = h;
      this.cs = w < 700 ? 10 : 12;
      this.gw = Math.ceil(w / this.cs) + 1; this.gh = Math.ceil(h / this.cs) + 1;
      this.f = new Float32Array(this.gw * this.gh); this.col = new Float64Array(this.gw); this.row = new Float64Array(this.gh);
      this.tags = {};   // the height labels on screen, by level
    },
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h;
      this.pickStyle(); FROM = null; MIX = 1;
      this.cs = w < 700 ? 10 : 12;
      this.gw = Math.ceil(w / this.cs) + 1; this.gh = Math.ceil(h / this.cs) + 1;
      this.f = new Float32Array(this.gw * this.gh); this.col = new Float64Array(this.gw); this.row = new Float64Array(this.gh);
      this.tags = {};   // the height labels on screen, by level
      this.hills = newHills(); this.old = null; this.nextAt = null; this.morphAt = null;
      this.fmin = null; this.pokes = []; this.ph = Math.random() * 100; this.lastT = null;
      this.ptr = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, a: 0, ta: 0 };   // a hill that glides after the pointer
    },
    pickStyle() {
      let k; do { k = (Math.random() * RAMPS.length) | 0; } while (RAMPS.length > 1 && k === this.ramp);
      this.ramp = k; RAMP = RAMPS[k].c; this.accent = RAMPS[k].accent;
    },
    // the next map: today's hills start sinking, new ones start rising, the style changes underneath
    nextMap(t) {
      this.old = this.hills; this.hills = newHills(); this.morphAt = t;
      FROM = RAMP; MIX = 0; this.pickStyle();
      const r = document.documentElement;
      if (r.dataset.bg === NAME) r.style.setProperty("--hot", this.accent);   // the site accent follows (it eases over .6 s)
    },
    field(t) {
      const { gw, gh, cs, w, h, f } = this, asp = w / h;
      // the two maps are unrelated, so their squares add: weights on a circle keep the ground as rough all
      // the way through as it is at either end (straight weights flatten it to 71% halfway)
      const q = this.old ? ease(MIX) * Math.PI / 2 : 0, m = this.old ? Math.sin(q) : 1, n = Math.cos(q);
      const hs = this.hills.map((H) => ({ x: H.x, y: H.y, a: H.a * m, k: 1 / (2 * H.r * H.r) }));
      if (this.old) for (const H of this.old) hs.push({ x: H.x, y: H.y, a: H.a * n, k: 1 / (2 * H.r * H.r) });
      if (this.ptr.a > 0.01) hs.push({ x: this.ptr.x, y: this.ptr.y, a: this.ptr.a, k: 1 / (2 * 0.09 * 0.09) });
      for (const P of this.pokes) { const age = t - P.t; hs.push({ x: P.x, y: P.y, a: P.a * Math.exp(-age / 7) * Math.min(1, age * 2), k: 1 / (2 * 0.07 * 0.07) }); }
      // every term is a function of x times a function of y (or, for the slanted wave, a sum of two such
      // products), so the exponentials and sines are done once per column and once per row, not per cell
      const T = t * 0.02 + this.ph, col = this.col, row = this.row;
      f.fill(0);
      const add = (a) => { for (let j = 0, k = 0; j < gh; j++) { const r = a * row[j]; for (let i = 0; i < gw; i++, k++) f[k] += r * col[i]; } };
      const fill = (fx, fy) => { for (let i = 0; i < gw; i++) col[i] = fx((i * cs) / w); for (let j = 0; j < gh; j++) row[j] = fy((j * cs) / h); };
      fill((x) => Math.sin(x * asp * 3.1 + T), (y) => Math.cos(y * 2.7 - T * 0.7)); add(0.35);
      fill((x) => Math.sin(x * asp * 5.3 - T * 1.3), (y) => Math.cos(y * 5.3)); add(0.2);
      fill((x) => Math.cos(x * asp * 5.3 - T * 1.3), (y) => Math.sin(y * 5.3)); add(0.2);
      for (const H of hs) {
        fill((x) => Math.exp(-(((x - H.x) * asp) ** 2) * H.k), (y) => Math.exp(-((y - H.y) ** 2) * H.k));
        add(H.a);
      }
    },
    move(dt) {
      for (const H of this.old ? this.hills.concat(this.old) : this.hills) {
        H.x += H.vx * dt; H.y += H.vy * dt;
        if (H.x < -0.1 || H.x > 1.1) H.vx *= -1;
        if (H.y < -0.1 || H.y > 1.1) H.vy *= -1;
      }
    },
    // where the line at height iso crosses a label's column now, close to where it last did
    follow(g, iso) {
      const { f, gw, gh, cs } = this, j0 = Math.floor(g.y / cs);
      let best = null;
      for (let j = Math.max(0, j0 - 2); j <= Math.min(gh - 2, j0 + 2); j++) {
        const a = f[j * gw + g.i], d = f[(j + 1) * gw + g.i];
        if ((a > iso) === (d > iso)) continue;
        const y = (j + (iso - a) / (d - a)) * cs;
        if (Math.abs(y - g.y) < cs * 1.5 && (best === null || Math.abs(y - g.y) < Math.abs(best - g.y))) best = y;
      }
      return best !== null && best > this.h * 0.09 && best < this.h * 0.93 ? best : null;
    },
    // fade: how far a label's opacity may move this frame (all the way for a still)
    draw(fade = 1) {
      const { x, w, h, gw, gh, cs, f } = this;
      x.fillStyle = "#070a08"; x.fillRect(0, 0, w, h);
      const lo = -1.5, hi = 1.9;   // a fixed range, so levels never rescale (that was the jitter)
      // colors, though, stretch over the heights actually on screen, eased so they drift rather than jump
      let mn = Infinity, mx = -Infinity; for (let k = 0; k < f.length; k += 7) { if (f[k] < mn) mn = f[k]; if (f[k] > mx) mx = f[k]; }
      if (this.fmin == null || this.snap) { this.fmin = mn; this.fmax = mx; this.snap = false; }
      else { this.fmin += (mn - this.fmin) * 0.02; this.fmax += (mx - this.fmax) * 0.02; }
      if (this.fmax - this.fmin < 0.5) this.fmax = this.fmin + 0.5;
      const tight = (lx, ly) => Object.values(this.tags).some((g) => Math.abs(g.x - lx) < 44 && Math.abs(g.y - ly) < 20);
      const step = (hi - lo) / LEVELS, tags = this.tags, near = {};
      for (let L = 1; L < LEVELS; L++) {
        const iso = lo + L * step, major = L % 5 === 0, c = col((iso - this.fmin) / (this.fmax - this.fmin));
        x.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${major ? 0.85 : 0.5})`; x.lineWidth = major ? 1.6 : 1;
        x.beginPath();
        const tag = tags[L];
        for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
          const a = f[j * gw + i], b = f[j * gw + i + 1], c2 = f[(j + 1) * gw + i + 1], d = f[(j + 1) * gw + i];
          const idx = (a > iso ? 8 : 0) | (b > iso ? 4 : 0) | (c2 > iso ? 2 : 0) | (d > iso ? 1 : 0);
          if (idx === 0 || idx === 15) continue;
          const X = i * cs, Y = j * cs;
          const top = [X + cs * (iso - a) / (b - a), Y], right = [X + cs, Y + cs * (iso - b) / (c2 - b)];
          const bot = [X + cs * (iso - d) / (c2 - d), Y + cs], left = [X, Y + cs * (iso - a) / (d - a)];
          const seg = (p, q) => { x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); };
          switch (idx) {
            case 1: case 14: seg(left, bot); break;
            case 2: case 13: seg(bot, right); break;
            case 3: case 12: seg(left, right); break;
            case 4: case 11: seg(top, right); break;
            case 6: case 9: seg(top, bot); break;
            case 7: case 8: seg(left, top); break;
            case 5: seg(left, top); seg(bot, right); break;
            case 10: seg(top, right); seg(left, bot); break;
          }
          // one label per index contour, in a side gutter where it can be read. it keeps its column and
          // rides up and down with the line; when the line leaves that spot, it fades and finds another
          if (!major || tag || (idx !== 3 && idx !== 12) || X < 24 || X > w - 24 || !(X < w * 0.15 || X > w * 0.86) || Y < h * 0.12 || Y > h * 0.9) continue;
          const order = (i * 37 + j * 61 + L * 17) % 101;
          if ((!near[L] || order < near[L].order) && !tight(X, left[1])) near[L] = { i, x: X, y: left[1], order };
        }
        x.stroke();
      }
      x.font = `11px ${MONO}`; x.textAlign = "center"; x.textBaseline = "middle";
      for (let L = 5; L < LEVELS; L += 5) {
        const n = near[L], iso = lo + L * step;
        let g = tags[L];
        if (g && !g.lost) { const y = this.follow(g, iso); if (y === null) g.lost = true; else g.y = y; }
        else if (!g && n && !tight(n.x, n.y)) g = tags[L] = { i: n.i, x: n.x, y: n.y, a: 0, lost: false };
        if (!g) continue;
        g.a = Math.max(0, Math.min(1, g.a + (g.lost ? -1 : 1) * fade));
        if (g.lost && g.a === 0) { delete tags[L]; continue; }
        const c = col((iso - this.fmin) / (this.fmax - this.fmin)), v = String(Math.round((iso - lo) * 120)), tw = x.measureText(v).width + 6;
        x.globalAlpha = g.a;
        x.fillStyle = BG; x.fillRect(g.x - tw / 2, g.y - 7, tw, 14);
        x.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},0.85)`; x.fillText(v, g.x, g.y);
      }
      x.globalAlpha = 1;
    },
    frame(t) {
      const dt = this.lastT === null ? 0 : Math.min(0.1, Math.max(0, t - this.lastT)); this.lastT = t;
      this.move(dt);
      const P = this.ptr, e = 1 - Math.exp(-dt * 5);   // ease towards the pointer, frame-rate independent
      P.x += (P.tx - P.x) * e; P.y += (P.ty - P.y) * e; P.a += (P.ta - P.a) * (1 - Math.exp(-dt * 2));
      if (t - (this.lastMove || 0) > 1.5) P.ta = 0;
      this.pokes = this.pokes.filter((P) => t - P.t < 25);
      if (this.nextAt !== null && this.nextAt - t > NEXT_MIN + NEXT_SPAN + MORPH) this.nextAt = null;   // the clock went back
      if (this.nextAt === null) this.nextAt = t + MORPH + NEXT_MIN + Math.random() * NEXT_SPAN;
      if (t >= this.nextAt) { this.nextMap(t); this.nextAt = t + MORPH + NEXT_MIN + Math.random() * NEXT_SPAN; }
      if (this.old) { MIX = Math.min(1, (t - this.morphAt) / MORPH); if (MIX >= 1) { this.old = null; FROM = null; } }
      this.field(t); this.draw(dt * 2.5);
      this.now = t;
    },
    still() { this.tags = {}; this.field(0); this.draw(); },
    poke(px, py, strong) {
      const t = this.now || 0, last = this.pokes[this.pokes.length - 1];
      if (!strong && last && t - last.t < 0.35) return;
      this.pokes.push({ x: px / this.w, y: py / this.h, a: strong ? 0.9 : 0.35, t });
      if (this.pokes.length > 14) this.pokes.shift();
    },
  };

  const ok = (e) => {
    const r = document.documentElement;
    return r.dataset.bg === NAME && !r.classList.contains("still") && !e.target.closest("a,button,input,textarea,select,label");
  };
  window.addEventListener("pointerdown", (e) => { if (ok(e)) scene.poke(RLX(e), RLY(e), true); });
  window.addEventListener("pointermove", (e) => {
    if (!ok(e) || e.pointerType !== "mouse" || !scene.ptr) return;
    const P = scene.ptr; P.tx = RLX(e) / scene.w; P.ty = RLY(e) / scene.h; P.ta = 0.45; scene.lastMove = scene.now || 0;
    if (P.a < 0.01) { P.x = P.tx; P.y = P.ty; }
  }, { passive: true });
  window.RLScenes[NAME] = scene;
})();
