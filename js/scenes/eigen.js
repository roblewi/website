/*
 * eigen: the phase portrait of x' = Ax. a few thousand particles drift along the flow of a 2x2
 * linear system, leaving trails, so the character of the matrix shows as a picture: saddles,
 * nodes, spirals, centers. real eigenvectors are drawn as the straight lines the flow runs along.
 * the matrix eases from one pick to the next; an inset in the left gutter tracks it on the
 * trace-determinant plane, where the parabola Δ = τ²/4 splits spirals from nodes.
 * click or tap for a new matrix. the dot on the plane and the four entries can be dragged.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "eigen", BG = [8, 6, 14];
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const MOVE = 5, HOLD = 16;
  const q = (v) => Math.round(v * 4) / 4;
  // characters chosen so every region of the trace-determinant plane comes up
  const KINDS = [
    () => { const a = q(-0.25 - Math.random() * 0.5), b = q(0.75 + Math.random()); return [[a, -b], [b, a]]; },         // stable spiral
    () => { const a = q(0.25 + Math.random() * 0.25), b = q(0.75 + Math.random()); return [[a, b], [-b, a]]; },          // unstable spiral
    () => { const b = q(0.75 + Math.random()); return [[0, -b], [b, 0]]; },                                                // center
    () => [[q(0.5 + Math.random()), q(Math.random() - 0.5)], [q(Math.random() - 0.5), q(-0.5 - Math.random())]],       // saddle
    () => [[q(-1 - Math.random()), q(Math.random() * 0.75)], [0, q(-0.25 - Math.random() * 0.5)]],                       // stable node
    () => [[q(0.25 + Math.random() * 0.5), 0], [q(Math.random() - 0.5), q(0.75 + Math.random() * 0.5)]],                // unstable node
    () => [[-0.5, 1], [0, -0.5]],                                                                                          // degenerate node
    () => { const a = q(0.5 + Math.random()); return [[0, a], [a, 0]]; },                                                  // symmetric saddle
  ];
  function eig(M) {
    const a = M[0][0], b = M[0][1], c = M[1][0], d = M[1][1], tr = a + d, det = a * d - b * c, disc = tr * tr / 4 - det;
    if (disc < -1e-9) return { tr, det, complex: [tr / 2, Math.sqrt(-disc)] };
    const s = Math.sqrt(Math.max(0, disc)), ls = [tr / 2 + s, tr / 2 - s], vs = [];
    for (const l of ls) {
      let v = Math.abs(b) > 1e-6 ? [b, l - a] : Math.abs(c) > 1e-6 ? [l - d, c] : (Math.abs(l - a) < 1e-6 ? [1, 0] : [0, 1]);
      const n = Math.hypot(v[0], v[1]); vs.push([v[0] / n, v[1] / n]);
    }
    return { tr, det, ls, vs };
  }
  function kind(E) {
    const { tr, det } = E, e = 1e-6;
    if (det < -e) return "saddle";
    if (Math.abs(det) <= e) return Math.max(Math.abs(E.ls[0]), Math.abs(E.ls[1])) < 1e-3 ? "no eigenvalue but zero" : "a line of fixed points";
    if (E.complex) return Math.abs(tr) < 1e-3 ? "center" : tr < 0 ? "stable spiral" : "unstable spiral";
    if (Math.abs(E.ls[0] - E.ls[1]) < 1e-6) return tr < 0 ? "stable degenerate node" : "unstable degenerate node";
    return tr < 0 ? "stable node" : "unstable node";
  }
  // the matrix nearest to M with trace tr and determinant det. split M into a uniform stretch, a spin
  // w, and a pure strain s: M = (tr/2)I + w[[0,-1],[1,0]] + s(a reflection). the stretch is the trace,
  // and det = tr²/4 + w² − s², so spirals are where spin beats strain. slide (w, s) to the closest
  // point with the right w² − s², and keep the strain's direction
  function reach(M, tr, det) {
    const [[a, b], [c, d]] = M, w0 = (c - b) / 2, p = (a - d) / 2, r = (b + c) / 2, s0 = Math.hypot(p, r);
    const D = det - tr * tr / 4, sgn = w0 < 0 ? -1 : 1, W = Math.abs(w0), up = D >= 0;
    // on the curve, the free one of (w, s) is y and the other is √(y² + |D|)
    const y0 = up ? s0 : W, z0 = up ? W : s0, off = (y) => (y - y0) ** 2 + (Math.sqrt(y * y + Math.abs(D)) - z0) ** 2;
    let lo = 0, hi = y0 + z0 + 1;
    for (let i = 0; i < 80; i++) { const u = lo + (hi - lo) / 3, v = hi - (hi - lo) / 3; if (off(u) <= off(v)) hi = v; else lo = u; }
    const y = (lo + hi) / 2, z = Math.sqrt(y * y + Math.abs(D)), w = sgn * (up ? z : y), s = up ? y : z;
    const cs = s0 > 1e-9 ? p / s0 : 0, sn = s0 > 1e-9 ? r / s0 : 1;
    return [[tr / 2 + s * cs, s * sn - w], [s * sn + w, tr / 2 - s * cs]];
  }
  const fmt = (v) => (Math.abs(v) < 0.005 ? "0" : (Math.round(v * 100) / 100).toString().replace("-", "−"));
  // speed to color: deep blue, violet, magenta, then a pale pink
  const RAMP = [[40, 64, 170], [200, 60, 150], [255, 122, 92], [255, 226, 190]];
  const COLS = []; for (let i = 0; i < 32; i++) { const u = i / 31 * 3, k = Math.min(2, u | 0), f = u - k; COLS.push(`rgb(${RAMP[k].map((v, j) => Math.round(v + (RAMP[k + 1][j] - v) * f))})`); }

  // where the page header ends, so the plane isn't drawn behind it on a phone
  const below = () => { const b = document.querySelector("header.bar"); return b ? b.offsetHeight / (window.RLK || 1) : 0; };

  const scene = {
    accent: "#ff7a5c", bg: "#08060e",
    // a new window size: the same matrix and particles (they live in the plane's own units), rescaled
    resize(x, w, h) {
      if (!this.P) return this.setup(x, w, h);
      this.x = x; this.w = w; this.h = h; this.wide = w / h > 1.1; this.top = below();
      this.u = Math.min(w, h) / (this.wide ? 6 : 5.2);
      this.cx = w / 2; this.cy = h / 2; this.trail = [];
      x.fillStyle = `rgb(${BG})`; x.fillRect(0, 0, w, h);
    },
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h; this.wide = w / h > 1.1; this.top = below();
      this.u = Math.min(w, h) / (this.wide ? 6 : 5.2);
      this.cx = w / 2; this.cy = h / 2;
      this.N = w < 700 ? 700 : 1700;
      this.P = new Float32Array(this.N * 3);
      for (let i = 0; i < this.N; i++) this.spawn(i);
      this.A = KINDS[(Math.random() * KINDS.length) | 0](); this.from = this.A; this.to = this.A;
      this.t0 = null; this.trail = []; this.hand = null; this.held = null;
      if (this.given) { this.set(this.given); this.given = null; }
      x.fillStyle = `rgb(${BG})`; x.fillRect(0, 0, w, h);
    },
    spawn(i) {
      const P = this.P, X = this.w / this.u / 2 + 0.3, Y = this.h / this.u / 2 + 0.3;
      P[i * 3] = (Math.random() * 2 - 1) * X; P[i * 3 + 1] = (Math.random() * 2 - 1) * Y; P[i * 3 + 2] = 4 + Math.random() * 8;
    },
    next(t) {
      this.from = this.A; let M, k;
      do { k = (Math.random() * KINDS.length) | 0; } while (k === this.k);
      this.k = k; M = KINDS[k](); this.to = M; this.t0 = t;
    },
    matrix(t) {
      this.t = t;
      // a matrix set by hand stays for a minute after the last touch
      if (this.hand !== null) {
        if (this.held) this.hand = t;
        if (t - this.hand < 60 && !this.skip) return this.A;
        this.hand = null; this.skip = false; this.next(t);
      }
      if (this.t0 === null) { this.t0 = t - MOVE; }
      if (t - this.t0 > MOVE + HOLD || this.skip) { this.skip = false; this.next(t); }
      const u = Math.min(1, (t - this.t0) / MOVE), e = u * u * (3 - 2 * u);
      this.A = this.from.map((r, i) => r.map((v, j) => v + (this.to[i][j] - v) * e));
      return this.A;
    },
    set(M) { this.A = M; this.from = this.to = M; this.hand = this.t || 0; },
    // a link to this matrix, and opening one (js/picker.js, js/glitch.js)
    share() { return this.to ? this.to.flat().map((v) => +v.toFixed(2)).join("_") : ""; },
    open(s) { const m = s.split("_").map(Number); if (m.length === 4 && s.length < 40 && m.every((v) => Math.abs(v) <= 3)) this.given = [[m[0], m[1]], [m[2], m[3]]]; },
    // what is under (px, py): the plane, or one of the entries
    grip(px, py) {
      const g = this.grid; if (!g) return null;
      if (px >= g.ix - 6 && px <= g.ix + g.S + 6 && py >= g.iy - 6 && py <= g.iy + g.S + 6) return { plane: true };
      const c = Math.floor((px - g.bx) / g.cw), r = Math.floor((py - g.top) / g.rh);
      return c >= 0 && c < 2 && r >= 0 && r < 2 ? { r, c } : null;
    },
    pull(px, py) {
      const g = this.grid, H = this.held;
      if (H.plane) {
        let tr = Math.max(-2.4, Math.min(2.4, (px - g.ox) / g.sc)), det = Math.max(-1.6, Math.min(2.9, (g.oy - py) / g.sc));
        const near = 5 / g.sc;                              // the borders between kinds are thin, so they catch the dot
        if (Math.abs(tr) < near) tr = 0;
        if (Math.abs(det - tr * tr / 4) < near) det = tr * tr / 4; else if (Math.abs(det) < near) det = 0;
        this.set(reach(H.M, tr, det));
      } else {
        const M = H.M.map((r) => r.slice()), v = M[H.r][H.c] + Math.round((H.y - py) / 4) * 0.05;
        M[H.r][H.c] = Math.max(-3, Math.min(3, Math.round(v * 20) / 20)); this.set(M);
      }
    },
    step(dt) {
      const [[a, b], [c, d]] = this.A, P = this.P, { u, cx, cy, w, h } = this, x = this.x;
      const X = w / u / 2 + 0.6, Y = h / u / 2 + 0.6;
      // a scale so that fast systems don't race off and slow ones still move
      const E = eig(this.A), rate = E.complex ? Math.hypot(...E.complex) : Math.max(Math.abs(E.ls[0]), Math.abs(E.ls[1]), 0.2);
      const k = dt * 0.4 / Math.max(0.6, rate);              // slow: the picture should drift, not race
      x.lineWidth = 1.1; x.lineCap = "round";
      const buckets = COLS.map(() => []);
      for (let i = 0; i < this.N; i++) {
        const j = i * 3, px = P[j], py = P[j + 1];
        const vx = a * px + b * py, vy = c * px + d * py;
        const nx = px + vx * k, ny = py + vy * k;
        P[j] = nx; P[j + 1] = ny; P[j + 2] -= dt;
        const sp = Math.hypot(vx, vy) / Math.max(0.6, rate);
        buckets[Math.min(31, (sp * 9) | 0)].push(cx + px * u, cy - py * u, cx + nx * u, cy - ny * u);
        if (P[j + 2] < 0 || Math.abs(nx) > X || Math.abs(ny) > Y || (Math.abs(nx) < 0.015 && Math.abs(ny) < 0.015)) this.spawn(i);
      }
      buckets.forEach((B, i) => {
        if (!B.length) return;
        x.strokeStyle = COLS[i]; x.globalAlpha = 0.75; x.beginPath();
        for (let m = 0; m < B.length; m += 4) { x.moveTo(B[m], B[m + 1]); x.lineTo(B[m + 2], B[m + 3]); }
        x.stroke();
      });
      x.globalAlpha = 1;
    },
    overlay() {
      const { x, w, h, u, cx, cy } = this, E = eig(this.A);
      // eigenlines, labelled with their eigenvalues
      if (!E.complex) E.vs.forEach((v, i) => {
        const L = Math.hypot(w, h);
        x.strokeStyle = "rgba(255,230,245,0.28)"; x.lineWidth = 1; x.setLineDash([6, 6]);
        x.beginPath(); x.moveTo(cx - v[0] * L, cy + v[1] * L); x.lineTo(cx + v[0] * L, cy - v[1] * L); x.stroke(); x.setLineDash([]);
      });
      const lx = Math.max(14, w * 0.02), fs = Math.max(12, Math.min(14, h * 0.016));
      // the inset: trace-determinant plane
      if (!this.hand && !(this.beat = (this.beat | 0) + 1 & 31)) this.top = below(); // the bar changes height (fonts, explore)
      const S = this.wide ? Math.min(w * 0.13, h * 0.26) : Math.min(w * 0.32, h * 0.16), ix = lx, iy = this.wide ? h * 0.2 : Math.max(h * 0.06, this.top + 14);
      const sc = S / 5, ox = ix + S / 2, oy = iy + S * 0.6;
      x.fillStyle = "rgba(8,6,14,0.85)"; x.fillRect(ix - 6, iy - 6, Math.max(S, fs * 15) + 12, S + 40 + fs * 6.6);
      x.strokeStyle = "rgba(255,255,255,0.18)"; x.lineWidth = 1; x.beginPath();
      x.moveTo(ix, oy); x.lineTo(ix + S, oy); x.moveTo(ox, iy); x.lineTo(ox, iy + S); x.stroke();
      x.strokeStyle = "rgba(255,122,92,0.6)"; x.beginPath();
      for (let tau = -2.5; tau <= 2.5; tau += 0.05) { const py = oy - (tau * tau / 4) * sc; tau === -2.5 ? x.moveTo(ox + tau * sc, py) : x.lineTo(ox + tau * sc, py); }
      x.stroke();
      const dx = ox + Math.max(-2.5, Math.min(2.5, E.tr)) * sc, dy = oy - Math.max(-1.6, Math.min(3, E.det)) * sc;
      this.trail.push([dx, dy]); if (this.trail.length > 120) this.trail.shift();
      x.strokeStyle = "rgba(255,210,235,0.35)"; x.beginPath(); this.trail.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke();
      x.fillStyle = "#ffe2be"; x.beginPath(); x.arc(dx, dy, this.held && this.held.plane ? 6 : 3.5, 0, 7); x.fill();
      x.font = `${fs - 2}px ${MONO}`; x.fillStyle = "rgba(230,220,240,0.5)"; x.textAlign = "left";
      x.fillText("τ = tr A", ix + S - 52, oy - 4); x.fillText("Δ = det A", ox + 4, iy + 10);
      // the matrix, its type and eigenvalues, under the inset
      const A = this.A, my = iy + S + 34;
      x.font = `italic ${Math.round(fs * 1.6)}px ${SERIF}`; x.fillStyle = "rgba(240,230,245,0.85)";
      x.fillText("A =", lx, my + fs * 1.2);
      const bx = lx + fs * 3.4, cw = fs * 3.2;
      this.grid = { ix, iy, S, sc, ox, oy, bx: bx + 6, cw, top: my - fs * 1.1, rh: fs * 1.75 };
      x.font = `${Math.round(fs * 1.25)}px ${SERIF}`; x.textAlign = "right";
      for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) x.fillText(fmt(A[r][c]), bx + cw * (c + 1), my + r * fs * 1.6 + fs * 0.4);
      x.strokeStyle = "rgba(240,230,245,0.7)"; x.lineWidth = 1.2; x.beginPath();
      x.moveTo(bx + 8, my - fs * 1.1); x.lineTo(bx + 2, my - fs * 1.1); x.lineTo(bx + 2, my + fs * 2.4); x.lineTo(bx + 8, my + fs * 2.4);
      const rx = bx + cw * 2 + 10; x.moveTo(rx - 6, my - fs * 1.1); x.lineTo(rx, my - fs * 1.1); x.lineTo(rx, my + fs * 2.4); x.lineTo(rx - 6, my + fs * 2.4); x.stroke();
      x.textAlign = "left"; x.font = `${fs}px ${MONO}`; x.fillStyle = "#ff8a66";
      x.fillText(kind(E), lx, my + fs * 4.4);
      x.fillStyle = "rgba(230,220,240,0.6)";
      x.fillText(E.complex ? `λ = ${fmt(E.complex[0])} ± ${fmt(E.complex[1])}i` : `λ = ${fmt(E.ls[0])}, ${fmt(E.ls[1])}`, lx, my + fs * 5.9);
    },
    frame(t) {
      const x = this.x; this.matrix(t);
      // fade what is there, so particles leave trails
      x.fillStyle = `rgba(${BG},0.06)`; x.fillRect(0, 0, this.w, this.h);
      this.step(1 / 30);
      // the overlay is drawn on top each frame, then faded away with everything else; clear its area first
      this.overlay();
    },
    still() {
      this.t0 = -MOVE; this.matrix(0);
      for (let i = 0; i < 160; i++) { this.x.fillStyle = `rgba(${BG},0.1)`; this.x.fillRect(0, 0, this.w, this.h); this.step(1 / 30); }
      this.overlay();
    },
  };
  const root = document.documentElement;
  const mine = (e) => root.dataset.bg === NAME && !root.classList.contains("still") && !(e.target.closest && e.target.closest("a,button,input,textarea,select,label,.scene-ctl,.panel,header"));
  const cursor = (g) => { const c = !g ? "" : g.plane ? "crosshair" : "ns-resize"; if (root.style.cursor !== c) root.style.cursor = c; };
  let over = false;
  window.addEventListener("pointerdown", (e) => {
    if (!mine(e)) return;
    const px = RLX(e), py = RLY(e), g = scene.grip(px, py);
    if (!g) { scene.skip = true; return; }
    scene.held = { ...g, M: scene.A.map((r) => r.slice()), y: py, id: e.pointerId };
    scene.trail = []; if (g.plane) scene.pull(px, py);
  });
  window.addEventListener("pointermove", (e) => {
    if (scene.held) { if (e.pointerId === scene.held.id) scene.pull(RLX(e), RLY(e)); return; }
    if (root.dataset.bg !== NAME) { if (over) { over = false; cursor(null); } return; }
    const g = e.pointerType === "mouse" && mine(e) ? scene.grip(RLX(e), RLY(e)) : null;
    over = !!g; cursor(g);
  });
  for (const k of ["pointerup", "pointercancel"]) window.addEventListener(k, (e) => {
    if (!scene.held || scene.held.id !== e.pointerId) return;
    scene.held = null; cursor(null);
    const E = eig(scene.A);
    if (E.tr && Math.abs(E.tr * E.tr / 4 - E.det) < 1e-9 && window.RLAch) window.RLAch.unlock("fence");
  });
  scene.reach = reach;
  window.RLScenes[NAME] = scene;
})();
