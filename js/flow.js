/*
 * flow: continuous strange attractors (lorenz, aizawa, thomas, halvorsen) traced as one
 * glowing trail from a single starting point. the 3d path is integrated with rk4, kept in a
 * ring buffer, and re-projected every frame under a slow rotation, so the shape turns while
 * it winds itself into existence. every ~26 s a new system (random parameters, random
 * palette) starts and the old one fades out. registers itself as RLScenes.flow.
 */
(function () {
  if (!window.RLScenes) return;

  const SYSTEMS = [
    { name: "lorenz", year: "edward lorenz, 1963", eq: ["ẋ = σ(y − x)", "ẏ = x(ρ − z) − y", "ż = xy − βz"], par: (p) => `σ = ${p.s.toFixed(2)}  ρ = ${p.r.toFixed(2)}  β = 8/3`, dt: 0.005, pick: () => ({ s: 9 + Math.random() * 2, r: 26 + Math.random() * 6, b: 8 / 3 }),
      f: (p, x, y, z) => [p.s * (y - x), x * (p.r - z) - y, x * y - p.b * z], start: [0.1, 0, 20] },
    { name: "aizawa", eq: ["ẋ = (z − b)x − dy", "ẏ = dx + (z − b)y", "ż = c + az − z³/3 − (x² + y²)(1 + ez) + fzx³"], par: (p) => `a = ${p.a.toFixed(3)}  b = 0.7  c = 0.6  d = 3.5  e = 0.25  f = 0.1`, dt: 0.01, pick: () => ({ a: 0.9 + Math.random() * 0.06, b: 0.7, c: 0.6, d: 3.5, e: 0.25, f: 0.1 }),
      f: (p, x, y, z) => [(z - p.b) * x - p.d * y, p.d * x + (z - p.b) * y,
        p.c + p.a * z - z * z * z / 3 - (x * x + y * y) * (1 + p.e * z) + p.f * z * x * x * x], start: [0.1, 0, 0] },
    { name: "thomas", year: "rené thomas, 1999", eq: ["ẋ = sin y − bx", "ẏ = sin z − by", "ż = sin x − bz"], par: (p) => `b = ${p.b.toFixed(3)}`, dt: 0.04, pick: () => ({ b: 0.18 + Math.random() * 0.03 }),
      f: (p, x, y, z) => [Math.sin(y) - p.b * x, Math.sin(z) - p.b * y, Math.sin(x) - p.b * z], start: [1.1, 1.1, -0.01] },
    { name: "halvorsen", eq: ["ẋ = −ax − 4y − 4z − y²", "ẏ = −ay − 4z − 4x − z²", "ż = −az − 4x − 4y − x²"], par: (p) => `a = ${p.a.toFixed(3)}`, dt: 0.005, pick: () => ({ a: 1.8 + Math.random() * 0.2 }),
      f: (p, x, y, z) => [-p.a * x - 4 * y - 4 * z - y * y, -p.a * y - 4 * z - 4 * x - z * z, -p.a * z - 4 * x - 4 * y - x * x],
      start: [-1.48, -1.51, 2.04] },
  ];
  const RAMPS = [
    [[90, 50, 190], [57, 220, 255], [240, 252, 255]],
    [[150, 30, 90], [255, 110, 170], [255, 235, 245]],
    [[120, 70, 15], [255, 175, 60], [255, 248, 220]],
    [[25, 110, 80], [110, 255, 190], [235, 255, 245]],
    [[80, 40, 170], [190, 150, 255], [250, 245, 255]],
  ];
  function ramp(r) {
    const pal = [], k = [[7, 6, 10], ...r], m = (a, b, u) => a + (b - a) * u;
    for (let i = 0; i < 256; i++) {
      const t = i / 255 * 3, s = Math.min(2, t | 0), u = t - s;
      pal.push([0, 1, 2].map(j => m(k[s][j], k[s + 1][j], u) | 0));
    }
    return pal;
  }
  function rk4(S, p, v, h) {
    const [x, y, z] = v, f = S.f;
    const a = f(p, x, y, z), b = f(p, x + a[0] * h / 2, y + a[1] * h / 2, z + a[2] * h / 2);
    const c = f(p, x + b[0] * h / 2, y + b[1] * h / 2, z + b[2] * h / 2), d = f(p, x + c[0] * h, y + c[1] * h, z + c[2] * h);
    return [x + h / 6 * (a[0] + 2 * b[0] + 2 * c[0] + d[0]), y + h / 6 * (a[1] + 2 * b[1] + 2 * c[1] + d[1]), z + h / 6 * (a[2] + 2 * b[2] + 2 * c[2] + d[2])];
  }

  const CAP = 110000, LIFE = 34, FADE = 5, GROW = 9;
  const flow = {
    accent: "#6fe3c8", bg: "#050608",
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h;
      this.f = w < 900 ? 1 : 1.5;
      this.sw = Math.ceil(w / this.f); this.sh = Math.ceil(h / this.f);
      this.img = x.createImageData(this.sw, this.sh);
      this.buf = document.createElement("canvas"); this.buf.width = this.sw; this.buf.height = this.sh;
      this.bx = this.buf.getContext("2d");
      this.d = new Float32Array(this.sw * this.sh);
      this.layers = []; this.next = 0; this.last = -1;
    },
    // a new window size: new buffers, and the curves being drawn are rescaled to fit instead of restarted
    resize(x, w, h) {
      if (!this.layers) return this.setup(x, w, h);
      const { sw, sh, layers, next, last } = this;
      this.setup(x, w, h);
      const k = Math.min(this.sw / sw, this.sh / sh);
      for (const L of layers) L.sc *= k;
      Object.assign(this, { layers, next, last });
    },
    spawn(t) {
      let si; do { si = (Math.random() * SYSTEMS.length) | 0; } while (si === this.last && SYSTEMS.length > 1);
      this.last = si;
      const S = SYSTEMS[si], p = S.pick();
      let v = S.start.slice();
      for (let i = 0; i < 3000; i++) v = rk4(S, p, v, S.dt);              // settle onto the attractor
      // measure it so it can be centered and scaled
      const c = [0, 0, 0], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let u = v.slice();
      for (let i = 0; i < 20000; i++) { u = rk4(S, p, u, S.dt); for (let j = 0; j < 3; j++) { c[j] += u[j] / 20000; lo[j] = Math.min(lo[j], u[j]); hi[j] = Math.max(hi[j], u[j]); } }
      let rh = 0; for (let j = 0; j < 2; j++) rh = Math.max(rh, hi[j] - c[j], c[j] - lo[j]);
      const rz = Math.max(hi[2] - c[2], c[2] - lo[2]);
      const sc = Math.min(this.sw * 0.4 / (rh * 1.42), this.sh * 0.4 / rz);
      let k; do { k = (Math.random() * RAMPS.length) | 0; } while (this.layers.some(L => L.k === k));
      this.layers.push({ S, p, v, c, sc, k, pal: ramp(RAMPS[k]), pts: new Float32Array(CAP * 3), n: 0, head: 0,
        born: t, fading: null, rot: Math.random() * 6.28, spin: (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.04),
        tilt: 0.25 + Math.random() * 0.3 });
      this.next = t + LIFE;
    },
    advance(L, n, budget, pr) {                         // up to n steps, stopping once the pen has moved budget px on screen
      let v = L.v, moved = 0, P = [0, 0], lx = 0, ly = 0;
      if (pr) { pr(v[0] - L.c[0], v[1] - L.c[1], v[2] - L.c[2]); lx = P[0] = this.P[0]; ly = this.P[1]; }
      for (let i = 0; i < n; i++) {
        v = rk4(L.S, L.p, v, L.S.dt);
        if (pr) {
          pr(v[0] - L.c[0], v[1] - L.c[1], v[2] - L.c[2]);
          moved += Math.hypot(this.P[0] - lx, this.P[1] - ly); lx = this.P[0]; ly = this.P[1];
          if (moved > budget) n = i;                     // finish this step, then stop
        }
        const j = L.head * 3; L.pts[j] = v[0] - L.c[0]; L.pts[j + 1] = v[1] - L.c[1]; L.pts[j + 2] = v[2] - L.c[2];
        L.head = (L.head + 1) % CAP; if (L.n < CAP) L.n++;
      }
      L.v = v;
    },
    project(L, t, P) {                                   // returns screen coords of a 3d point
      const a = L.rot + (t - L.born) * L.spin, ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(L.tilt), st = Math.sin(L.tilt);
      return (x, y, z) => {
        const rx = x * ca - y * sa, ry = x * sa + y * ca;   // spin about the vertical axis
        const sy = z * ct - ry * st;                        // tip towards the viewer
        P[0] = this.sw * 0.5 + rx * L.sc; P[1] = this.sh * 0.56 - sy * L.sc;
      };
    },
    step(t) {
      if (t >= this.next) { for (const L of this.layers) if (L.fading === null) L.fading = t; this.spawn(t); }
      this.layers = this.layers.filter(L => L.fading === null || t - L.fading < FADE);
      this.P = this.P || [0, 0];
      for (const L of this.layers) {
        if (L.fading !== null) continue;
        // the pen speeds up, but never faster than ~16 px a frame (in buffer pixels), so it glides instead of jumping
        const u = Math.min(1, (t - L.born) / GROW);
        this.advance(L, 400, (3 + 24 * u * u) / (this.f > 1 ? 1 : 1.2), this.project(L, t, this.P));
      }
    },
    render(t) {
      const { sw, sh } = this, px = this.img.data, n = sw * sh, D = this.d, P = [0, 0];
      px.fill(0);
      const heads = [];
      for (const L of this.layers) {
        D.fill(0);
        const pr = this.project(L, t, P);
        let mx = 1;
        // walk the trail oldest to newest, filling the gap between samples so it reads as a line
        const first = L.n < CAP ? 0 : L.head; let ox = 0, oy = 0;
        for (let k = 0; k < L.n; k++) {
          const j = ((first + k) % CAP) * 3; pr(L.pts[j], L.pts[j + 1], L.pts[j + 2]);
          const nx = P[0], ny = P[1];
          const steps = k ? Math.min(6, Math.ceil(Math.hypot(nx - ox, ny - oy))) : 1;
          for (let q = 1; q <= steps; q++) {
            const ix = (ox + (nx - ox) * q / steps) | 0, iy = (oy + (ny - oy) * q / steps) | 0;
            if (ix >= 0 && iy >= 0 && ix < sw && iy < sh) { const c = ++D[iy * sw + ix]; if (c > mx) mx = c; }
          }
          ox = nx; oy = ny;
        }
        const al = L.fading === null ? Math.min(1, (t - L.born) / 0.8) : Math.max(0, 1 - (t - L.fading) / FADE);
        const lm = Math.log(Math.max(mx, 6) + 1), g = 0.9 * 255 * al, pal = L.pal;
        for (let i = 0; i < n; i++) {
          if (!D[i]) continue;
          const c = pal[Math.min(255, (Math.pow(Math.log(D[i] + 1) / lm, 0.8) * g) | 0)], j = i * 4;
          if (c[0] > px[j]) px[j] = c[0]; if (c[1] > px[j + 1]) px[j + 1] = c[1]; if (c[2] > px[j + 2]) px[j + 2] = c[2];
        }
        if (L.fading === null && L.n) {
          const hj = ((L.head - 1 + CAP) % CAP) * 3; pr(L.pts[hj], L.pts[hj + 1], L.pts[hj + 2]);
          heads.push([P[0] * this.f, P[1] * this.f, pal[230], al]);
        }
      }
      for (let i = 0; i < n; i++) { const j = i * 4; if (px[j] < 7) px[j] = 7; if (px[j + 1] < 6) px[j + 1] = 6; if (px[j + 2] < 10) px[j + 2] = 10; px[j + 3] = 255; }
      this.bx.putImageData(this.img, 0, 0);
      const x = this.x; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
      x.drawImage(this.buf, 0, 0, this.w, this.h);
      for (const L of this.layers) {                          // the last stretch of trail, bright, so the pen reads as a comet
        if (L.fading !== null || L.n < 2) continue;
        const pr = this.project(L, t, P), m = Math.min(L.n, 90), c = L.pal[245];
        x.lineCap = "round"; x.lineJoin = "round";
        let px0 = null, py0 = 0;
        for (let k = m; k >= 1; k--) {
          const j = ((L.head - k + CAP) % CAP) * 3; pr(L.pts[j], L.pts[j + 1], L.pts[j + 2]);
          const qx = P[0] * this.f, qy = P[1] * this.f;
          if (px0 !== null) { x.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${(0.9 * (1 - k / m)).toFixed(3)})`; x.lineWidth = 0.6 + 1.6 * (1 - k / m); x.beginPath(); x.moveTo(px0, py0); x.lineTo(qx, qy); x.stroke(); }
          px0 = qx; py0 = qy;
        }
      }
      // what is being drawn: the system's equations and this run's parameters, bottom left
      const L = this.layers.find((q) => q.fading === null) || this.layers[this.layers.length - 1];
      if (L) {
        const al = L.fading === null ? Math.min(1, (t - L.born) / 1.5) : Math.max(0, 1 - (t - L.fading) / FADE), c = L.pal[235];
        const W = this.w, H = this.h, lx = Math.max(14, W * 0.02), fs = Math.max(12, Math.min(14, H * 0.016));
        const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace';
        const lines = [...L.S.eq, L.S.par(L.p)];
        x.textAlign = "left"; x.textBaseline = "alphabetic";
        x.font = `italic ${Math.round(fs * 1.6)}px Georgia, "Times New Roman", serif`; x.fillStyle = `rgba(240,236,226,${(0.85 * al).toFixed(3)})`;
        const top = H - fs * (2.2 + lines.length * 1.5) - fs * 1.6;
        x.fillText(`${L.S.name} attractor`, lx, top);
        x.font = `${fs}px ${MONO}`; x.fillStyle = `rgba(210,215,225,${(0.5 * al).toFixed(3)})`;
        x.fillText(`chaotic flow in three dimensions${L.S.year ? " · " + L.S.year : ""}`, lx, top + fs * 1.6);
        const widest = Math.max(...lines.map((ln) => x.measureText(ln).width)), room = W - 2 * lx;
        if (widest > room) x.font = `${Math.floor(fs * room / widest)}px ${MONO}`;
        lines.forEach((ln, i) => { x.fillStyle = i < 3 ? `rgba(${c[0]},${c[1]},${c[2]},${(0.85 * al).toFixed(3)})` : `rgba(210,215,225,${(0.5 * al).toFixed(3)})`; x.fillText(ln, lx, top + fs * (3.4 + i * 1.5)); });
      }
      for (const [hx, hy, c, al] of heads) {                // the pen: a soft glow where the trail is being drawn
        const gr = x.createRadialGradient(hx, hy, 0, hx, hy, 16);
        gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${0.9 * al})`); gr.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
        x.fillStyle = gr; x.fillRect(hx - 16, hy - 16, 32, 32);
      }
    },
    frame(t) { if (!this.layers.length) this.next = t; this.step(t); this.render(t); },
    still() { this.spawn(0); const L = this.layers[0]; this.advance(L, 60000); L.born = -20; this.render(0); },
  };
  window.RLScenes.flow = flow;
})();
