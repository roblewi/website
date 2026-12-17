/*
 * pi: seven ways to find π, one after another (the corner button skips ahead).
 *   needles  buffon: needles of length l on boards of width d cross a seam with chance 2l / (π d).
 *            the corner button bends them into noodles: a curve of any shape and length l crosses
 *            2l / (π d) times on average, since expectation adds over its pieces; a circle of
 *            diameter d crosses exactly twice every time, which pins the constant down.
 *   polygons archimedes: polygons inside and outside a circle, sides doubling from 6 to 768.
 *   blocks   galperin: a heavy block pushes a light one at a wall. with a mass ratio of 100^k,
 *            the number of collisions spells the first k+1 digits of π.
 *   coprime  two whole numbers picked at random share no factor with chance 6/π². pairs are drawn
 *            up to a million and plotted by their remainders on a grid, so cells whose row and
 *            column share a factor with the grid's size stay dark.
 *   wheel    a wheel one unit across rolls π along the ground in one turn; the ruler zooms in.
 *   agm      gauss–legendre: arithmetic and geometric means, which close on each other so fast
 *            that the number of correct digits roughly doubles each step (bigint arithmetic).
 *   lattice  gauss's circle problem: the whole-number points in a circle of radius r number about
 *            π r², with an error that keeps changing sign.
 * each figure sits in the right gutter (full screen when narrow or exploring); the readout is bottom left.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "pi", BG = "#0b0806";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace';
  const CORAL = "rgba(255,120,90,0.95)", CREAM = "rgba(242,239,230,0.85)", DIM = "rgba(185,179,166,0.75)";
  const REST = 7;                                   // seconds a finished method holds before the next
  const fmt = (n) => n.toLocaleString("en-US");
  const wrap = (x, text, width) => {               // words into lines that fit width, in x's current font
    const out = []; let line = "";
    for (const w of text.split(" ")) { const t = line ? line + " " + w : w; if (line && x.measureText(t).width > width) { out.push(line); line = w; } else line = t; }
    if (line) out.push(line);
    return out;
  };
  const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };

  // ---------- needles ----------
  const FALL = 0.45, MAXN = 2500;
  const needles = {
    get name() { return this.noodles ? "buffon's noodles" : "buffon's needles"; },
    get why() {
      return this.noodles
        ? "bend the needle into any curve of length l. each small piece still crosses as often as a short straight needle would, and averages add, so the count is still 2l / πd."
        : "a needle of length l dropped on boards d apart crosses a seam with chance 2l / πd, so the share that cross gives an estimate of π.";
    },
    noodles: false,
    init(S) {
      this.d = Math.max(44, Math.min(S.w, S.h) / 9); this.l = this.d * (this.noodles ? 1.6 : 0.8);
      this.said = this.noodles ? S.now || 0 : null;
      this.layer = document.createElement("canvas");
      const r = Math.min(window.devicePixelRatio || 1, 1.5);
      this.layer.width = Math.round(S.w * r); this.layer.height = Math.round(S.h * r);
      this.lx = this.layer.getContext("2d"); this.lx.setTransform(r, 0, 0, r, 0, 0);
      this.n = 0; this.hits = 0; this.handN = 0; this.handHits = 0; this.handX = 0; this.falling = []; this.hist = []; this.last = undefined; this.done = false;
    },
    throw1(S, t, px, py) {
      const { l, d } = this;
      const cx = px === undefined ? Math.random() * S.w : px + (Math.random() - 0.5) * d * 3;
      // centers uniform over whole boards, so the seam offset is exactly uniform
      const cy = py === undefined ? (((Math.random() * Math.ceil(S.h / d)) | 0) + Math.random()) * d : py + (Math.random() - 0.5) * d * 3;
      const a = Math.random() * Math.PI;
      if (this.noodles) {                                // a noodle: twelve pieces, turning at random, centered on its middle
        const P = [[0, 0]]; let th = 0, k = (Math.random() - 0.5) * 0.9;
        for (let i = 0; i < 12; i++) { k += (Math.random() - 0.5) * 0.7; th += k; const q = P[P.length - 1]; P.push([q[0] + Math.cos(th) * l / 12, q[1] + Math.sin(th) * l / 12]); }
        const mx = P.reduce((u, q) => u + q[0], 0) / P.length, my = P.reduce((u, q) => u + q[1], 0) / P.length;
        const pts = P.map(([u, v]) => [u - mx, v - my]), at = this.place(pts, cx, cy, a);
        let hit = 0; for (let i = 1; i < at.length; i++) hit += Math.abs(Math.floor(at[i][1] / d) - Math.floor(at[i - 1][1] / d));
        this.falling.push({ cx, cy, a, pts, hit, hand: px !== undefined, t, spin: (Math.random() - 0.5) * 2.4 });
        return;
      }
      const y0 = cy - Math.sin(a) * l / 2, y1 = cy + Math.sin(a) * l / 2;
      this.falling.push({ cx, cy, a, hit: Math.abs(Math.floor(y1 / d) - Math.floor(y0 / d)), hand: px !== undefined, t, spin: (Math.random() - 0.5) * 2.4 });
    },
    place(pts, cx, cy, a, s = 1) { const c = Math.cos(a) * s, n = Math.sin(a) * s; return pts.map(([u, v]) => [cx + u * c - v * n, cy + u * n + v * c]); },
    path(x, N, a, s, cy) {
      if (!N.pts) { const l = this.l * s; x.moveTo(N.cx - Math.cos(a) * l / 2, cy - Math.sin(a) * l / 2); x.lineTo(N.cx + Math.cos(a) * l / 2, cy + Math.sin(a) * l / 2); return; }
      this.place(N.pts, N.cx, cy, a, s).forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v)));
    },
    land(N) {
      const x = this.lx, l = this.l;
      x.lineCap = "round"; x.lineJoin = "round";
      x.strokeStyle = N.hit ? (N.hit > 1 ? "rgba(255,170,90,0.85)" : "rgba(255,96,72,0.8)") : "rgba(226,206,176,0.3)"; x.lineWidth = N.hit ? 1.5 : 1.1;
      x.beginPath(); this.path(x, N, N.a, 1, N.cy); x.stroke();
      this.n++; this.hits += N.hit;
      if (N.hand) { this.handN++; this.handHits += N.hit; this.handX = N.cx; }   // the sound gives a dropped handful its own clatter
      if (this.n % 10 === 0 && this.hits) this.hist.push(this.est());
    },
    est() { return this.hits ? 2 * this.l * this.n / (this.d * this.hits) : NaN; },
    step(S, t, taps) {
      if (this.last === undefined || t < this.last || t - this.last > 1) this.last = t;
      if (this.n < MAXN) { const rate = this.n < 200 ? 10 : 22; while (this.last < t) { this.last += 1 / rate; this.throw1(S, t); } }
      else this.last = t;
      for (const p of taps) for (let k = 0; k < 24; k++) this.throw1(S, t, p[0], p[1]);
      this.falling = this.falling.filter((N) => { if (t - N.t >= FALL) { this.land(N); return false; } return true; });
      if (this.n >= MAXN && !this.falling.length) this.done = true;
    },
    finish(S) { while (this.n + this.falling.length < 1400) this.throw1(S, 0); this.falling.forEach((N) => this.land(N)); this.falling = []; this.done = true; },
    draw(S, t, fade) {
      const { x, w, h } = S, { d, l } = this;
      for (let y = 0, k = 0; y < h; y += d, k++) {
        x.fillStyle = k % 2 ? "rgba(44,30,20,0.6)" : "rgba(32,22,15,0.6)"; x.fillRect(0, y, w, d);
        x.fillStyle = "rgba(196,150,100,0.3)"; x.fillRect(0, y, w, 1);
      }
      x.globalAlpha = fade; x.drawImage(this.layer, 0, 0, w, h); x.globalAlpha = 1;
      for (const N of this.falling) {
        const u = Math.min(1, (t - N.t) / FALL), e = 1 - (1 - u) * (1 - u);
        const a = N.a + N.spin * (1 - e), s = 1 + 0.6 * (1 - e), cy = N.cy - (1 - e) * d * 0.6;
        x.strokeStyle = `rgba(242,239,230,${(0.3 + 0.5 * e).toFixed(3)})`; x.lineWidth = 1.5;
        x.beginPath(); this.path(x, N, a, s, cy); x.stroke();
      }
      if (this.said != null) {                           // the noodles' one line, for a few seconds
        const age = (S.now || 0) - this.said, al = Math.max(0, Math.min(1, age * 2, (9 - age) / 1.5));
        if (al > 0) {
          const F = S.F, fs = S.fs, lines = [];
          x.font = `${fs}px ${MONO}`; x.textAlign = "left";
          for (const para of ["any curve of length l crosses 2l/(πd) times on average.", "a circle of diameter d crosses exactly twice: that fixes the 2/π."]) {
            let cur = "";
            for (const wd of para.split(" ")) { const tr = cur ? cur + " " + wd : wd; if (cur && x.measureText(tr).width > F.w) { lines.push(cur); cur = wd; } else cur = tr; }
            lines.push(cur);
          }
          const tw = Math.min(F.w, Math.max(...lines.map((q) => x.measureText(q).width)));
          x.fillStyle = `rgba(11,8,6,${(0.85 * al).toFixed(2)})`; x.fillRect(F.x - 8, F.y - 4, tw + 16, fs * (1.5 * lines.length + 0.6));
          x.fillStyle = `rgba(242,239,230,${(0.9 * al).toFixed(2)})`;
          lines.forEach((q, i) => x.fillText(q, F.x, F.y + fs * (1.2 + 1.5 * i)));
        }
      }
    },
    readout() {
      const e = this.est();
      const what = this.noodles ? "noodles" : "needles";
      return { lines: [`n = ${fmt(this.n)}  ${this.noodles ? "crossings" : "crossed"} = ${fmt(this.hits)}`, `π ≈ 2ln / (d·${this.noodles ? "crossings" : "crossed"})`], big: isNaN(e) ? "π ≈ …" : `π ≈ ${e.toFixed(5)}`, est: e, hist: this.hist, what: `${fmt(this.n)} ${what}` };
    },
  };

  // ---------- polygons ----------
  const STEP = 2.6, KMAX = 7;
  const polygons = {
    name: "archimedes' polygons",
    why: "a circle's perimeter sits between the perimeters of polygons drawn inside and outside it. doubling the sides squeezes π between the two.",
    init(S) {
      // archimedes' doubling: P = outside half-perimeter, p = inside, on a circle of radius 1
      this.vals = [[6, 2 * Math.sqrt(3), 3]];
      for (let k = 1; k <= KMAX; k++) { const [n, P, p] = this.vals[k - 1], P2 = 2 * p * P / (p + P); this.vals.push([2 * n, P2, Math.sqrt(p * P2)]); }
      this.t0 = undefined; this.k = 0; this.u = 0; this.done = false;
    },
    step(S, t) {
      if (this.t0 === undefined || t < this.t0) this.t0 = t;
      const s = (t - this.t0) / STEP; this.k = Math.min(KMAX, Math.floor(s)); this.u = this.k >= KMAX ? 1 : Math.min(1, (s - this.k) / 0.5);
      if (s >= KMAX + 1.5) this.done = true;
    },
    finish() { this.k = KMAX; this.u = 1; this.done = true; },
    draw(S) {
      const { x } = S, F = S.F, R = Math.min(F.w, F.h * 0.55) * 0.42, cx = F.x + F.w / 2, cy = F.y + Math.min(F.h * 0.4, R * 1.4 + 10);
      const n = this.vals[this.k][0], m = n / 2, u = this.u, e = u * u * (3 - 2 * u);
      x.lineJoin = "round";
      // outside polygon (sides n), fading in from the previous one
      const outside = (sides, alpha) => {
        x.strokeStyle = `rgba(226,206,176,${alpha.toFixed(3)})`; x.lineWidth = 1.2; x.beginPath();
        for (let j = 0; j <= sides; j++) { const a = 2 * Math.PI * (j + 0.5) / sides, r = R / Math.cos(Math.PI / sides); j ? x.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)) : x.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
        x.stroke();
      };
      if (this.k && e < 1) outside(m, 0.45 * (1 - e));
      outside(n, 0.45 * (this.k ? e : 1));
      x.strokeStyle = CREAM; x.lineWidth = 1; x.beginPath(); x.arc(cx, cy, R, 0, 2 * Math.PI); x.stroke();
      // inside polygon: each new corner rises from the middle of an old side to the circle
      x.strokeStyle = CORAL; x.lineWidth = 1.5; x.beginPath();
      for (let j = 0; j <= n; j++) {
        const a = 2 * Math.PI * j / n, odd = this.k && j % 2;
        const r = odd ? R * (Math.cos(Math.PI / n * 2) + (1 - Math.cos(Math.PI / n * 2)) * e) : R;
        j ? x.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)) : x.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
      }
      x.stroke();
      // the gap is invisible past 48 sides, so a strip below stretches one side vertically by n²
      let zy = cy + R * 1.25 + 22;
      const zw = F.w * 0.9, zx = F.x + F.w * 0.05, fs = S.fs * 0.85;
      x.font = `${fs}px ${MONO}`; x.textAlign = "left";
      if (zy + 60 < F.y + F.h) {
        const gap = 1 - Math.cos(Math.PI / n), mag = 22 / gap, by = zy + fs * 0.8 + 24;
        x.fillStyle = DIM; x.fillText(`one side, ×${fmt(Math.round(mag))} tall`, zx, zy);
        x.strokeStyle = "rgba(226,206,176,0.45)"; x.beginPath(); x.moveTo(zx, by - 22); x.lineTo(zx + zw, by - 22); x.stroke();
        x.strokeStyle = CREAM; x.beginPath(); for (let i = 0; i <= 40; i++) { const s = i / 20 - 1, y = by - (1 - s * s) * 22; i ? x.lineTo(zx + zw * i / 40, y) : x.moveTo(zx, y); } x.stroke();
        x.strokeStyle = CORAL; x.beginPath(); x.moveTo(zx, by); x.lineTo(zx + zw, by); x.stroke();
        zy = by + fs * 2.6;
      }
      // archimedes' table: each doubling squeezes π between the two perimeters
      if (zy + fs * 3 < F.y + F.h) {
        x.fillStyle = DIM; x.fillText("sides   inside   outside", zx, zy);
        for (let k = 0; k <= this.k && zy + fs * 1.5 * (k + 2) < F.y + F.h; k++) {
          const [nn, P, p] = this.vals[k];
          x.fillStyle = k === this.k ? CREAM : DIM;
          x.fillText(`${String(nn).padStart(5)}  ${p.toFixed(5)}  ${P.toFixed(5)}`, zx, zy + fs * 1.5 * (k + 1));
        }
      }
    },
    readout() {
      const [n, P, p] = this.vals[this.k];
      return { lines: [`${n} sides`, `${p.toFixed(5)} < π < ${P.toFixed(5)}`], big: `π ≈ ${((2 * p + P) / 3).toFixed(5)}`, est: (2 * p + P) / 3, what: `${n} sides` };
    },
  };

  // ---------- blocks ----------
  const blocks = {
    name: "colliding blocks",
    why: "rescale the two speeds and energy keeps them on a circle. each collision turns them by the same small angle, and the number of turns before the blocks stop meeting is about π divided by that angle.",
    init() { this.k = 1; this.start(); },
    start() {
      // event-driven, exact: small block (mass 1, width 1) at a, big block (mass 100^k) at b; wall at 0
      const M = Math.pow(100, this.k); let a = 2, b = 5, v1 = 0, v2 = -1, t = 0;
      const ev = [{ t: 0, a, b, v1, v2 }];
      for (;;) {
        const tw = v1 < 0 ? a / -v1 : Infinity, tb = v2 < v1 ? (b - a - 1) / (v1 - v2) : Infinity;
        if (tw === Infinity && tb === Infinity) break;
        const dt = Math.min(tw, tb); a += v1 * dt; b += v2 * dt; t += dt;
        if (tw < tb) { v1 = -v1; a = 0; } else { const n1 = ((1 - M) * v1 + 2 * M * v2) / (1 + M); v2 = ((M - 1) * v2 + 2 * v1) / (1 + M); v1 = n1; b = a + 1; }
        ev.push({ t, a, b, v1, v2 });
      }
      this.ev = ev; this.t0 = undefined; this.tau = 0; this.i = 0; this.done = false; this.next = undefined;
    },
    step(S, t) {
      if (this.t0 === undefined || t < this.t0) this.t0 = t;
      const end = this.ev[this.ev.length - 1].t + 6;
      this.tau = Math.min(end, (t - this.t0) * 1.1);
      while (this.i + 1 < this.ev.length && this.ev[this.i + 1].t <= this.tau) this.i++;
      if (this.tau >= end) {
        if (this.next === undefined) this.next = t;
        if (t - this.next > 2.5) { if (this.k < 3) { this.k++; this.start(); } else this.done = true; }
      }
    },
    // reduced motion: mass 100³ at its last collision, so both blocks sit on the track (a later time would
    // carry them off at their final speeds) and the count reads 3,141
    finish() { this.k = 3; this.start(); this.i = this.ev.length - 1; this.tau = this.ev[this.i].t; this.done = true; },
    draw(S) {
      const { x } = S, F = S.F, E = this.ev[this.i], dt = Math.max(0, Math.min(this.tau, this.ev[this.ev.length - 1].t + 6) - E.t);
      const a = E.a + E.v1 * dt, b = E.b + E.v2 * dt;
      // the track is sized to the frame: wall to the big block's start and its width fill about the
      // whole width, and the ground sits a little above the middle, so gutter, explore and phone all fill
      const u = Math.min((F.w - 12) / 9.5, F.h * 0.1), x0 = F.x + 6;
      const big = Math.min(u * (1.2 + 0.5 * this.k), F.h * 0.26), gy = F.y + Math.max(big * 1.8, F.h * 0.38), cs = Math.min(2, Math.max(1, u / 40));
      x.fillStyle = "rgba(196,150,100,0.5)"; x.fillRect(x0 - 4, gy - big * 1.6, 4, big * 1.6 + 2);
      x.fillRect(x0 - 4, gy, F.w, 1);
      x.fillStyle = "rgba(242,239,230,0.85)"; x.fillRect(x0 + a * u, gy - u, u, u);
      if (x0 + b * u < F.x + F.w + big) { x.fillStyle = "rgba(255,110,80,0.9)"; x.fillRect(x0 + b * u, gy - big, big, big); }
      x.font = `${S.fs * 0.85}px ${MONO}`; x.textAlign = "left"; x.fillStyle = DIM;
      x.fillText("1", x0 + a * u + u * 0.3, gy - u - 5);
      if (x0 + b * u < F.x + F.w) x.fillText(`100${["", "", "²", "³"][this.k]}`, x0 + b * u + 2, gy - big - 5);
      x.font = `${Math.round(S.fs * 2.4 * cs)}px ${MONO}`; x.fillStyle = CORAL; x.textAlign = "center";
      x.fillText(fmt(this.i), F.x + F.w / 2, gy + S.fs * 4 * cs);
      x.font = `${S.fs}px ${MONO}`; x.fillStyle = DIM; x.fillText("collisions", F.x + F.w / 2, gy + S.fs * (4 * cs + 1.6));
      x.textAlign = "left";
      const fin = this.i === this.ev.length - 1;
      for (let k = 1; k <= this.k; k++) {
        if (k === this.k && !fin) break;
        const c = [0, 31, 314, 3141][k], y = gy + S.fs * (4 * cs + 4.5 + 1.6 * k);
        if (y > F.y + F.h) break;
        x.fillStyle = DIM; x.fillText(`mass 100${["", "", "²", "³"][k]}`, F.x + 6, y);
        x.fillStyle = CORAL; x.textAlign = "right"; x.fillText(`${fmt(c)} → ${(c / Math.pow(10, k)).toFixed(k)}`, F.x + F.w - 6, y); x.textAlign = "left";
      }
    },
    readout() {
      const exact = this.i === this.ev.length - 1 && this.tau >= this.ev[this.i].t, d = Math.pow(10, this.k), e = this.i / d;
      return { lines: [`mass ratio 100${["", "", "²", "³"][this.k]}`, "collisions = digits of π"], big: exact ? `π ≈ ${e.toFixed(this.k)}` : `${fmt(this.i)} collisions`, est: exact ? e : NaN, what: `${fmt(this.i)} collisions` };
    },
  };

  // ---------- coprime ----------
  // pairs drawn at random up to a million (not a fixed box, which only ever undercounts), each one
  // lighting the cell of its remainders mod the grid's size. a cell whose row and column share a
  // prime with that size can never hold a coprime pair, so those stay dark: the sieve shows through
  const CMAX = 1e6, CN = 160000, CSIZES = [36, 30, 24, 18, 12];
  const coprime = {
    name: "coprime pairs",
    why: "two random whole numbers both divide by a prime p with chance 1/p². they share no prime at all with chance (1 − 1/4)(1 − 1/9)(1 − 1/25)…, which comes to 6/π².",
    init(S) {
      const F = S.F, side = Math.min(F.w, F.h - 10);
      this.g = CSIZES.find((g) => side / g >= 6) || 12; this.c = Math.floor(side / this.g);
      const N = this.g * this.g;
      this.tot = new Uint32Array(N); this.ok = new Uint32Array(N);
      this.n = 0; this.hits = 0; this.hist = []; this.t0 = undefined; this.done = false;
    },
    pair() {
      const a = 1 + ((Math.random() * CMAX) | 0), b = 1 + ((Math.random() * CMAX) | 0), id = (a % this.g) * this.g + (b % this.g);
      this.tot[id]++; if (gcd(a, b) === 1) { this.ok[id]++; this.hits++; }
      if (++this.n % 400 === 0) this.hist.push(this.est());
    },
    step(S, t) {
      if (this.t0 === undefined || t < this.t0) this.t0 = t;
      const u = Math.min(1, (t - this.t0) / 18), want = Math.floor(CN * u * u);   // slow at first, so the first pairs can be seen
      while (this.n < want) this.pair();
      if (this.n >= CN) this.done = true;
    },
    finish(S) { while (this.n < CN) this.pair(); this.done = true; },
    est() { return this.hits ? Math.sqrt(6 * this.n / this.hits) : NaN; },
    draw(S) {
      const { x } = S, F = S.F, c = this.c, g = this.g, ox = F.x + (F.w - g * c) / 2, oy = F.y + (F.h - g * c) / 2, r = Math.max(1, c * 0.36);
      for (let id = 0; id < g * g; id++) {
        const T = this.tot[id]; if (!T) continue;
        const f = this.ok[id] / T, a = Math.min(1, T / 6);   // 6/π² ≈ 0.61 is a typical cell
        x.fillStyle = f > 0 ? `rgba(255,120,90,${(a * Math.min(1, 0.25 + f)).toFixed(3)})` : `rgba(226,206,176,${(0.12 * a).toFixed(3)})`;
        x.fillRect(ox + (id % g) * c + c / 2 - r, oy + ((id / g) | 0) * c + c / 2 - r, 2 * r, 2 * r);
      }
    },
    readout() {
      const e = this.est();
      return { lines: [`${fmt(this.n)} pairs  ${fmt(this.hits)} coprime`, `chance = 6/π² · grid mod ${this.g}`], big: isNaN(e) ? "π ≈ …" : `π ≈ ${e.toFixed(5)}`, est: e, hist: this.hist, what: `${fmt(this.n)} pairs` };
    },
  };

  // ---------- wheel ----------
  const ROLL = 5, ZOOM = 1.6, ROWS = 5;
  const wheel = {
    name: "a rolling wheel",
    why: "a wheel one unit across has a circumference of π, so one full turn rolls it exactly π along the ground.",
    init() { this.t0 = undefined; this.s = 0; this.z = 0; this.done = false; },
    step(S, t) {
      if (this.t0 === undefined || t < this.t0) this.t0 = t;
      const s = t - this.t0; this.s = Math.min(1, s / ROLL); this.z = Math.max(0, Math.min(ROWS, (s - ROLL - 0.6) / ZOOM));
      if (s > ROLL + 0.6 + ROWS * ZOOM + 1) this.done = true;
    },
    finish() { this.s = 1; this.z = ROWS; this.done = true; },
    draw(S) {
      const { x } = S, F = S.F, D = Math.min(F.w / (Math.PI + 1.1), F.h * 0.22), R = D / 2, x0 = F.x + (F.w - Math.PI * D) / 2, gy = F.y + D * 1.5;
      const e = this.s < 1 ? this.s * this.s * (3 - 2 * this.s) : 1, th = e * 2 * Math.PI, cx = x0 + R * th, cy = gy - R;
      // ruler with unit ticks
      x.fillStyle = "rgba(196,150,100,0.5)"; x.fillRect(x0 - 6, gy, Math.PI * D + 14, 1);
      x.font = `${S.fs * 0.85}px ${MONO}`; x.textAlign = "center";
      for (let k = 0; k <= 3; k++) { x.fillRect(x0 + k * D, gy, 1, 6); x.fillStyle = DIM; x.fillText(k, x0 + k * D, gy + 6 + S.fs); x.fillStyle = "rgba(196,150,100,0.5)"; }
      // the mark's path (a cycloid) and the wheel
      x.strokeStyle = "rgba(255,120,90,0.55)"; x.lineWidth = 1; x.beginPath();
      for (let i = 0; i <= 80; i++) { const p = th * i / 80, px = x0 + R * (p - Math.sin(p)), py = gy - R * (1 - Math.cos(p)); i ? x.lineTo(px, py) : x.moveTo(px, py); }
      x.stroke();
      x.strokeStyle = CREAM; x.lineWidth = 1.2; x.beginPath(); x.arc(cx, cy, R, 0, 2 * Math.PI); x.stroke();
      x.strokeStyle = "rgba(242,239,230,0.3)"; x.beginPath();
      for (let k = 0; k < 6; k++) { const a = Math.PI / 2 + th + k * Math.PI / 3; x.moveTo(cx, cy); x.lineTo(cx + R * Math.cos(a), cy + R * Math.sin(a)); }
      x.stroke();
      x.fillStyle = CORAL; x.beginPath(); x.arc(cx + R * Math.cos(Math.PI / 2 + th), cy + R * Math.sin(Math.PI / 2 + th), 3, 0, 2 * Math.PI); x.fill();
      x.strokeStyle = "rgba(242,239,230,0.3)"; x.beginPath(); x.moveTo(x0, gy - D); x.lineTo(x0, gy); x.stroke();   // one unit across
      // zooming in: each row magnifies ten times around where the mark landed
      const rows = Math.ceil(this.z), rw = F.w * 0.9, rx = F.x + F.w * 0.05, rh = Math.min(S.fs * 3.4, (F.y + F.h - gy - S.fs * 3) / ROWS);
      for (let k = 1; k <= rows; k++) {
        const vis = Math.min(1, this.z - (k - 1)), lo = Math.floor(Math.PI * Math.pow(10, k - 1)) / Math.pow(10, k - 1), step = Math.pow(10, -k);
        const ry = gy + S.fs * 2.4 + k * rh, X = (v) => rx + (v - lo) / (step * 10) * rw;
        x.globalAlpha = vis;
        x.fillStyle = "rgba(196,150,100,0.5)"; x.fillRect(rx, ry, rw, 1);
        for (let i = 0; i <= 10; i++) x.fillRect(X(lo + i * step), ry, 1, i % 5 ? 4 : 7);
        const land = Math.floor(Math.PI / step) * step;
        x.fillStyle = DIM; x.textAlign = "left"; x.fillText(lo.toFixed(k - 1), rx, ry - 4);
        x.textAlign = "center"; x.fillStyle = CORAL; x.fillText(land.toFixed(k), Math.max(rx + 24, Math.min(rx + rw - 24, X(Math.PI))), ry + S.fs + 6);
        x.fillStyle = CORAL; x.beginPath(); x.arc(X(Math.PI), ry, 2.5, 0, 2 * Math.PI); x.fill();
        x.globalAlpha = 1;
      }
    },
    readout() {
      const k = Math.floor(this.z);
      return { lines: ["a wheel 1 across rolls", "π along the ground in a turn"], big: this.s < 1 ? `${(Math.PI * this.s * this.s * (3 - 2 * this.s)).toFixed(3)}…` : `π ≈ ${Math.PI.toFixed(Math.max(0, k))}`, est: this.s < 1 ? NaN : Number(Math.PI.toFixed(k)), what: "one turn" };
    },
  };

  // ---------- agm ----------
  // gauss–legendre in fixed point: numbers are bigints scaled by 10^PREC. a, b start at 1 and 1/√2;
  // each step replaces them by their arithmetic and geometric means, and (a+b)²/4t estimates π.
  // the reference digits come from machin's formula at the same precision
  const PREC = 190n, ONE = 10n ** PREC, AGM_STEPS = 6, AGM_GAP = 2.2;
  const isqrt = (n) => { if (n < 2n) return n; let x = 1n << (BigInt(n.toString(2).length) / 2n + 1n); for (;;) { const y = (x + n / x) >> 1n; if (y >= x) return x; x = y; } };   // newton from above: floor √n
  const atanInv = (k) => { const K = BigInt(k), K2 = K * K; let term = ONE / K, sum = term, n = 1n, sign = -1n; while (term) { term /= K2; const d = term / (2n * n + 1n); if (!d) break; sum += sign * d; sign = -sign; n++; } return sum; };
  let PI_REF = null;
  const piRef = () => PI_REF || (PI_REF = (16n * atanInv(5) - 4n * atanInv(239)).toString());
  const asDec = (v) => { const t = v.toString(); return t[0] + "." + t.slice(1); };
  const agm = {
    name: "the agm",
    why: "replace two numbers by their average and their geometric mean, again and again. they meet almost at once, and the gauss–legendre formula turns the meeting into π, doubling the correct digits each step.",
    init() {
      let a = ONE, b = isqrt(ONE * ONE / 2n), t = ONE / 4n, p = 1n;
      const ref = piRef(); this.rows = [];
      for (let k = 1; k <= AGM_STEPS; k++) {
        const a1 = (a + b) / 2n; b = isqrt(a * b); t -= p * (a - a1) * (a - a1) / ONE; a = a1; p *= 2n;
        const e = ((a + b) * (a + b) / (4n * t)).toString();
        let ok = 0; while (ok < e.length - 12 && e[ok] === ref[ok]) ok++;
        this.rows.push({ s: asDec(e).slice(0, ok + 5), ok: ok - 1, num: Number(e.slice(0, 17)) / 1e16 });
      }
      this.k = 0; this.t0 = undefined; this.done = false;
    },
    step(S, t) {
      if (this.t0 === undefined || t < this.t0) this.t0 = t;
      this.k = Math.min(AGM_STEPS, 1 + Math.floor((t - this.t0) / AGM_GAP));
      if (this.k >= AGM_STEPS && t - this.t0 > AGM_STEPS * AGM_GAP) this.done = true;
    },
    finish() { this.k = AGM_STEPS; this.done = true; },
    draw(S) {
      const { x } = S, F = S.F, fs = S.fs, cw = (x.font = `${fs}px ${MONO}`, x.measureText("0").width), per = Math.max(8, Math.floor((F.w - 4 * cw) / cw));
      let y = F.y + fs * 1.4;
      x.textAlign = "left";
      for (let i = 0; i < this.k; i++) {
        const R = this.rows[i], good = R.ok + 2;          // "3." plus the correct decimals
        x.fillStyle = DIM; x.fillText(String(i + 1), F.x, y);
        for (let j = 0; j < R.s.length; j += per) {
          const seg = R.s.slice(j, j + per), cut = Math.max(0, Math.min(seg.length, good - j));
          x.fillStyle = CORAL; x.fillText(seg.slice(0, cut), F.x + 3 * cw, y);
          x.fillStyle = "rgba(185,179,166,0.4)"; x.fillText(seg.slice(cut), F.x + 3 * cw + cut * cw, y);
          y += fs * 1.35;
        }
        y += fs * 0.5;
      }
    },
    readout() {
      const R = this.rows[Math.max(0, this.k - 1)];
      return { lines: ["a, b ← (a+b)/2, √(ab)", "correct digits double each step"], big: this.k ? `${R.ok + 1} digits` : "π ≈ …", est: this.k ? R.num : NaN, digits: this.k ? R.ok + 1 : undefined, what: `${this.k} step${this.k === 1 ? "" : "s"}` };
    },
  };

  // ---------- lattice ----------
  // the whole-number points within r of the origin: about π r² of them, give or take something
  // that grows slower than r. the picture shows the points while they're big enough to see; the
  // count goes on to a radius of 20,000
  const LMAX = 20000, LTIME = 16;
  const lattice = {
    name: "circle lattice",
    why: "each whole-number point inside the circle owns the unit square around it, so the count of points is close to the area, π r².",
    init(S) {
      const F = S.F; this.side = Math.min(F.w, F.h - 10); this.rv = Math.max(6, Math.floor((this.side / 2.2 - 1) / 2));
      this.r = 0; this.N = 0; this.hist = []; this.t0 = undefined; this.done = false;
    },
    count(r) { let N = 0; const r2 = r * r; for (let x = 0; x <= r; x++) { let y = Math.floor(Math.sqrt(r2 - x * x)); while (y * y > r2 - x * x) y--; while ((y + 1) * (y + 1) <= r2 - x * x) y++; N += (x ? 2 : 1) * (2 * y + 1); } return N; },
    step(S, t) {
      if (this.t0 === undefined || t < this.t0) this.t0 = t;
      const u = Math.min(1, (t - this.t0) / LTIME);
      // one radius at a time while the points can be seen, then faster and faster up to LMAX
      const r = u < 0.55 ? Math.max(1, Math.round(this.rv * u / 0.55)) : Math.round(this.rv * Math.pow(LMAX / this.rv, (u - 0.55) / 0.45));
      if (r !== this.r) { this.r = r; this.N = this.count(r); this.hist.push(this.est()); }
      if (u >= 1) this.done = true;
    },
    finish() { this.r = LMAX; this.N = this.count(LMAX); this.done = true; },
    est() { return this.r ? this.N / (this.r * this.r) : NaN; },
    draw(S) {
      const { x } = S, F = S.F, rv = Math.min(this.r, this.rv), c = this.side / (2 * rv + 2), cx = F.x + F.w / 2, cy = F.y + (F.h - 10) / 2, r2 = rv * rv;
      if (!rv) return;
      for (let i = -rv - 1; i <= rv + 1; i++) for (let j = -rv - 1; j <= rv + 1; j++) {
        const inn = i * i + j * j <= r2;
        if (inn) { x.fillStyle = "rgba(255,120,90,0.32)"; x.fillRect(cx + (i - 0.5) * c, cy + (j - 0.5) * c, c - (c > 4 ? 1 : 0), c - (c > 4 ? 1 : 0)); }
        if (c >= 4) { x.fillStyle = inn ? "rgba(255,150,110,0.95)" : "rgba(226,206,176,0.25)"; x.fillRect(cx + i * c - 1, cy + j * c - 1, 2, 2); }
      }
      x.strokeStyle = CREAM; x.lineWidth = 1.2; x.beginPath(); x.arc(cx, cy, rv * c, 0, 7); x.stroke();
      if (this.r > this.rv) { x.font = `${S.fs}px ${MONO}`; x.fillStyle = DIM; x.textAlign = "center"; x.fillText(`r = ${fmt(this.r)}`, cx, cy + rv * c + S.fs * 2); x.textAlign = "left"; }
    },
    readout() {
      const e = this.est();
      return { lines: [`r = ${fmt(this.r)}  points = ${fmt(this.N)}`, "π ≈ points / r²"], big: isNaN(e) ? "π ≈ …" : `π ≈ ${e.toFixed(6)}`, est: e, hist: this.hist, what: `radius ${fmt(this.r)}` };
    },
  };

  const METHODS = [needles, polygons, blocks, coprime, wheel, agm, lattice];
  const SEEN = new Set();

  const scene = {
    accent: "#ff7a5a", bg: BG,
    m: 0,
    // a new window size: the same method, laid out again. polygons, blocks, and the wheel carry on;
    // needles and the coprime grid are drawn into the old layout, so those runs start over
    resize(x, w, h) {
      if (!this.cur) return this.setup(x, w, h);
      this.x = x; this.w = w; this.h = h; this.layout();
      if (this.cur === needles || this.cur === coprime) this.begin(this.m);
    },
    layout() {
      const { w, h } = this, G = window.RLGutter ? window.RLGutter(w) : 0, wide = G >= 190 && !document.documentElement.classList.contains("exploring");
      this.fs = Math.max(11, Math.min(14, h * 0.016));
      this.bw = wide ? G - 30 : Math.min(w - 28, 330);
      this.F = wide ? { x: w - G + 16, y: 76, w: G - 32, h: h - 76 - 24 } : { x: 14, y: 64, w: w - 28, h: h - 64 - this.fs * 17 };
    },
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h; this.layout();
      this.begin(this.m);
    },
    begin(m) {
      this.m = m; this.cur = METHODS[m]; this.cur.init(this); this.rest = null; this.taps = [];
      SEEN.add(m); if (SEEN.size === METHODS.length && window.RLAch) RLAch.unlock("fiveways");   // the id predates the sixth and seventh
      if (window.RLSyncAction) window.RLSyncAction();
    },
    draw(t) {
      const { x, w, h, fs } = this, M = this.cur;
      x.fillStyle = BG; x.fillRect(0, 0, w, h);
      const out = this.rest != null ? Math.min(1, Math.max(0, (t - this.rest - REST) / 1.2)) : 0;
      if (M === needles) M.draw(this, t, 1 - out);
      else { x.globalAlpha = 1 - out; M.draw(this, t); x.globalAlpha = 1; }
      // readout bottom left
      x.font = `${fs * 0.85}px ${MONO}`;
      const why = wrap(x, M.why || "", this.bw), wl = fs * 1.2;
      const R = M.readout(), lx = 14, bw = this.bw, bh = fs * (R.hist ? 10.2 : 7.6) + (why.length ? why.length * wl + fs * 0.6 : 0), by = h - bh - 8;
      x.fillStyle = "rgba(11,8,6,0.88)"; x.fillRect(lx - 10, by, bw + 20, bh + 8);
      this.box = [lx - 10, by, bw + 20, bh + 8];         // a click here steps to the next method
      x.textAlign = "left"; x.textBaseline = "alphabetic";
      x.font = `${fs}px ${MONO}`; x.fillStyle = CREAM; x.fillText(`${M.name}  ${this.m + 1}/${METHODS.length}`, lx, by + fs * 1.5);
      x.fillStyle = DIM; R.lines.forEach((s, i) => x.fillText(s, lx, by + fs * (3 + 1.4 * i)));
      x.fillStyle = CORAL; x.font = `${Math.round(fs * 1.6)}px ${MONO}`; x.fillText(R.big, lx, by + fs * 7);
      x.font = `${fs * 0.85}px ${MONO}`; x.fillStyle = DIM;   // why it works, under everything else
      why.forEach((s, i) => x.fillText(s, lx, by + bh - (why.length - 1 - i) * wl - fs * 0.4));
      if (R.hist) {
        const sy = by + fs * 7.6, sh = fs * 2.4, H = R.hist.slice(-200);
        const yOf = (v) => sy + sh / 2 - Math.max(-1, Math.min(1, (v - Math.PI) / 0.3)) * sh / 2;
        x.strokeStyle = "rgba(242,239,230,0.3)"; x.lineWidth = 1; x.setLineDash([3, 4]); x.beginPath(); x.moveTo(lx, yOf(Math.PI)); x.lineTo(lx + bw, yOf(Math.PI)); x.stroke(); x.setLineDash([]);
        if (H.length > 1) {
          x.strokeStyle = "rgba(255,120,90,0.85)"; x.lineWidth = 1.2; x.beginPath();
          H.forEach((v, k) => { const px = lx + k / (H.length - 1) * bw; k ? x.lineTo(px, yOf(v)) : x.moveTo(px, yOf(v)); });
          x.stroke();
        }
      }
      if (this.rest != null && !isNaN(R.est)) {          // the verdict: correct significant digits (off by at most half a unit in the last one) and how far off
        const err = Math.abs(R.est - Math.PI), digits = R.digits !== undefined ? R.digits : err === 0 ? Math.max(1, R.big.length - 5) : Math.max(0, Math.floor(-Math.log10(err / 5)));
        const off = R.digits !== undefined && R.digits > 6 ? `< 10^-${R.digits - 1}` : err < 1e-6 ? "< 0.000001" : err.toFixed(4);
        const msg = `${R.what} · ${digits} digit${digits === 1 ? "" : "s"} · off ${off}`;
        x.font = `${fs * 0.9}px ${MONO}`;
        x.fillStyle = "rgba(11,8,6,0.88)"; x.fillRect(lx - 10, by - fs * 2.4, Math.min(bw + 20, x.measureText(msg).width + 20), fs * 2);
        x.fillStyle = CREAM; x.fillText(msg, lx, by - fs * 0.95);
      }
    },
    frame(t) {
      if (this.rest != null) {
        if (t < this.rest) this.rest = t;
        if (t - this.rest > REST + 1.2) { this.begin((this.m + 1) % METHODS.length); return this.frame(t); }
        this.taps = []; this.draw(t); return;
      }
      this.now = t;
      this.cur.step(this, t, this.taps); this.taps = [];
      if (this.cur.done) this.rest = t;
      this.draw(t);
    },
    still() {
      this.cur.finish(this); this.rest = null; this.draw(0);
    },
    // leaving pi: let go of the needles' full-screen layer (begin() makes a new one)
    stop() { needles.layer = needles.lx = null; },
    // on the needles the button bends them into noodles and back; everywhere else it skips ahead
    step(d) {                                          // the readout and the arrow keys walk through the methods
      this.begin((this.m + d + METHODS.length) % METHODS.length);
      if (document.documentElement.classList.contains("still")) this.still();
    },
    action: {
      label: () => (scene.cur === needles ? (needles.noodles ? "needles" : "noodles") : `next: ${METHODS[(scene.m + 1) % METHODS.length].name.split(" ").pop()}`),
      title: "seven ways to find π",
      run: () => {
        if (scene.cur === needles) {
          needles.noodles = !needles.noodles; scene.begin(0);
          if (needles.noodles && window.RLAch) RLAch.unlock("noodles");
        } else scene.begin((scene.m + 1) % METHODS.length);
        if (document.documentElement.classList.contains("still")) scene.still();
      },
    },
  };

  window.addEventListener("pointerdown", (e) => {
    const r = document.documentElement;
    if (r.dataset.bg !== NAME || !e.target.closest || e.target.closest("a,button,input,textarea,select,label,.panel,header")) return;
    const px = RLX(e), py = RLY(e), B = scene.box;
    if (B && px >= B[0] && px <= B[0] + B[2] && py >= B[1] && py <= B[1] + B[3]) { scene.step(e.shiftKey ? -1 : 1); return; }
    if (r.classList.contains("still") || scene.cur !== needles) return;
    scene.taps.push([px, py]);
  });
  window.addEventListener("keydown", (e) => {
    const t = e.target;
    if (document.documentElement.dataset.bg !== NAME || e.ctrlKey || e.metaKey || e.altKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) || document.querySelector("#picker:not([hidden])")) return;
    scene.step(e.key === "ArrowRight" ? 1 : -1);
  });
  window.RLScenes[NAME] = scene;
})();
