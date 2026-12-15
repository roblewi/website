/*
 * perlin: ken perlin's noise (1983), taken apart. a lattice of arrows, one random gradient at each
 * corner, each turning slowly; the value anywhere is the four corner gradients dotted with the offset
 * to that point, blended by the fade curve 6t⁵ − 15t⁴ + 10t³. it is drawn as a halftone, a dot per
 * cell sized by the noise. the corner button stacks octaves (each twice the frequency, half the
 * amplitude: fractal noise), and the left gutter shows one row of it as curves, octave by octave
 * and summed. click or tap anywhere to see how that point's value is made.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "perlin", BG = "#0a0908";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const LOW = [29, 78, 95], HIGH = [242, 193, 78], INK = "240,234,220";
  const BANDS = 9, SPIN = 0.35;
  const OCT_COL = [[242, 193, 78], [229, 128, 84], [196, 92, 120], [120, 110, 190], [80, 160, 190]];
  const hash = (i, j, o) => { let h = (i * 374761393 + j * 668265263 + o * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const scene = {
    accent: "#f2c14e", bg: BG, oct: 1,
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h; this.now = this.now || 0;
      this.L = w < 700 ? 90 : 130;                     // lattice spacing of the first octave, px
      this.cs = w < 700 ? 9 : 11;                      // halftone cell
      this.probe = this.probe || null;
    },
    grad(i, j, o) { const a = hash(i, j, o) * 6.2832 + this.now * SPIN * (hash(j, i, o + 7) - 0.5) * 2; return [Math.cos(a), Math.sin(a)]; },
    noise1(px, py, o) {                                // one octave, px in lattice units
      const i = Math.floor(px), j = Math.floor(py), fx = px - i, fy = py - j;
      const d = (gi, gj, dx, dy) => { const g = this.grad(gi, gj, o); return g[0] * dx + g[1] * dy; };
      const u = fade(fx), v = fade(fy);
      const a = d(i, j, fx, fy), b = d(i + 1, j, fx - 1, fy), c = d(i, j + 1, fx, fy - 1), e = d(i + 1, j + 1, fx - 1, fy - 1);
      return (a + (b - a) * u) + ((c + (e - c) * u) - (a + (b - a) * u)) * v;
    },
    noise(x, y, n) { let s = 0, amp = 1, f = 1 / this.L, norm = 0; for (let o = 0; o < n; o++) { s += amp * this.noise1(x * f + o * 17.3, y * f + o * 9.1, o); norm += amp; amp /= 2; f *= 2; } return s / Math.sqrt(norm); },
    draw() {
      const { x, w, h, cs, L } = this, n = this.oct;
      x.fillStyle = BG; x.fillRect(0, 0, w, h);
      // the halftone: one dot per cell, radius and color from the noise, batched into bands
      const paths = Array.from({ length: BANDS }, () => new Path2D());
      for (let cy = cs / 2; cy < h + cs; cy += cs) for (let cx = cs / 2; cx < w + cs; cx += cs) {
        const v = Math.max(0, Math.min(1, 0.5 + this.noise(cx, cy, n) * 0.95));
        const r = cs * 0.5 * (0.12 + 0.88 * v);
        const b = Math.min(BANDS - 1, Math.floor(v * BANDS)), p = paths[b];
        p.moveTo(cx + r, cy); p.arc(cx, cy, r, 0, 6.2832);
      }
      paths.forEach((p, b) => { const u = (b + 0.5) / BANDS; x.fillStyle = `rgba(${LOW.map((c, i) => Math.round(c + (HIGH[i] - c) * u))},${0.2 + 0.42 * u})`; x.fill(p); });
      // the first octave's lattice and its gradients
      x.strokeStyle = "rgba(240,234,220,0.08)"; x.lineWidth = 1; x.beginPath();
      for (let gx = 0; gx <= w + L; gx += L) { x.moveTo(Math.round(gx) + 0.5, 0); x.lineTo(Math.round(gx) + 0.5, h); }
      for (let gy = 0; gy <= h + L; gy += L) { x.moveTo(0, Math.round(gy) + 0.5); x.lineTo(w, Math.round(gy) + 0.5); }
      x.stroke();
      x.strokeStyle = `rgba(${INK},0.55)`; x.fillStyle = `rgba(${INK},0.55)`; x.lineWidth = 1.3;
      for (let i = 0; i <= Math.ceil(w / L); i++) for (let j = 0; j <= Math.ceil(h / L); j++) this.arrow(i * L, j * L, this.grad(i, j, 0), L * 0.32);
      if (this.probe) this.explain(this.probe);
      this.slice();
      const fs = Math.max(11, Math.min(13, h * 0.015)), lx = Math.max(14, w * 0.02);
      x.fillStyle = "rgba(10,9,8,0.86)"; x.fillRect(lx - 10, h - fs * 4.3, fs * 17, fs * 4.3); x.fillRect(w - 190, h - 56, 190, 56);
      x.textAlign = "left"; x.font = `italic ${Math.round(fs * 1.6)}px ${SERIF}`; x.fillStyle = `rgba(${INK},0.9)`;
      x.fillText(n > 1 ? "fractal noise" : "perlin noise", lx, h - fs * 2.2);
      x.font = `${fs}px ${MONO}`; x.fillStyle = `rgba(${INK},0.55)`;
      x.fillText(`${n} octave${n > 1 ? "s" : ""} · ken perlin, 1983`, lx, h - fs * 0.8);
    },
    arrow(ax, ay, g, len) {
      const x = this.x, bx = ax + g[0] * len, by = ay + g[1] * len, hd = Math.min(7, len * 0.3), a = Math.atan2(g[1], g[0]);
      x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
      x.beginPath(); x.moveTo(bx, by); x.lineTo(bx - hd * Math.cos(a - 0.45), by - hd * Math.sin(a - 0.45)); x.lineTo(bx - hd * Math.cos(a + 0.45), by - hd * Math.sin(a + 0.45)); x.closePath(); x.fill();
      x.beginPath(); x.arc(ax, ay, 2, 0, 6.2832); x.fill();
    },
    explain(pt) {                                      // one point, first octave: corners, offsets, dot products, fade weights
      const { x, L } = this, px = pt[0] / L, py = pt[1] / L, i = Math.floor(px), j = Math.floor(py), fx = px - i, fy = py - j;
      x.strokeStyle = "rgba(242,193,78,0.9)"; x.lineWidth = 1.5; x.strokeRect(i * L + 0.5, j * L + 0.5, L, L);
      const fs = 11; x.font = `${fs}px ${MONO}`; x.textAlign = "center";
      [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([di, dj]) => {
        const gx = (i + di) * L, gy = (j + dj) * L, g = this.grad(i + di, j + dj, 0), dot = g[0] * (fx - di) + g[1] * (fy - dj);
        x.setLineDash([3, 3]); x.strokeStyle = "rgba(240,234,220,0.6)"; x.lineWidth = 1;
        x.beginPath(); x.moveTo(gx, gy); x.lineTo(pt[0], pt[1]); x.stroke(); x.setLineDash([]);
        x.strokeStyle = "#f2c14e"; x.fillStyle = "#f2c14e"; x.lineWidth = 2; this.arrow(gx, gy, g, L * 0.32);
        x.fillStyle = "rgba(10,9,8,0.85)"; x.fillRect(Math.min(this.w - 54, Math.max(2, gx - 26)), gy + (dj ? 8 : -24), 52, 16);
        x.fillStyle = `rgb(${INK})`; x.fillText((dot >= 0 ? "+" : "") + dot.toFixed(2), Math.min(this.w - 28, Math.max(28, gx)), gy + (dj ? 20 : -12));
      });
      const v = this.noise1(px, py, 0);
      x.fillStyle = "#f2c14e"; x.beginPath(); x.arc(pt[0], pt[1], 4, 0, 6.2832); x.fill();
      const tx = Math.min(this.w - 156, Math.max(6, pt[0] - 75)), ty = (j + 1) * L + 30;   // below the cell, clear of the corner labels
      x.fillStyle = "rgba(10,9,8,0.85)"; x.fillRect(tx, ty, 150, 36);
      x.textAlign = "left"; x.fillStyle = `rgb(${INK})`;
      x.fillText(`fade ${fade(fx).toFixed(2)}, ${fade(fy).toFixed(2)}`, tx + 6, ty + 14);
      x.fillText(`noise = ${(v >= 0 ? "+" : "") + v.toFixed(3)}`, tx + 6, ty + 28);
    },
    slice() {                                          // one row of the field, as curves, in the left gutter
      const { x, w, h } = this, G = Math.max(0, (w - 992) / 2 + 14);
      if (w < 700 || G < 170) return;
      const row = Math.round(h * 0.82 / this.cs) * this.cs + this.cs / 2;
      x.strokeStyle = "rgba(240,234,220,0.18)"; x.setLineDash([2, 4]); x.lineWidth = 1;
      x.beginPath(); x.moveTo(0, row); x.lineTo(w, row); x.stroke(); x.setLineDash([]);
      const span = this.L * 3;                         // the plotted stretch: the first three lattice cells of the row
      x.strokeStyle = "rgba(242,193,78,0.7)"; x.lineWidth = 2; x.beginPath(); x.moveTo(0, row); x.lineTo(span, row); x.stroke();
      const x0 = 18, x1 = G - 26, top = Math.max(90, h * 0.12), bh = Math.min(h * 0.42, 340), n = this.oct;
      const fs = 11; x.fillStyle = "rgba(10,9,8,0.86)"; x.fillRect(x0 - 8, top - 22, x1 - x0 + 16, bh + 34);
      x.font = `${fs}px ${MONO}`; x.fillStyle = `rgba(${INK},0.5)`; x.textAlign = "left"; x.fillText("the bright stretch, by octave", x0, top - 8);
      const lane = bh / (n + 1);
      const curve = (k, cy, amp, f) => {
        x.beginPath();
        for (let s = 0; s <= 160; s++) { const X = (s / 160) * span, v = f(X); const px = x0 + (s / 160) * (x1 - x0), py = cy - v * amp; s ? x.lineTo(px, py) : x.moveTo(px, py); }
        x.stroke();
      };
      for (let o = 0; o < n; o++) {
        const cy = top + lane * (o + 0.5), a = Math.pow(0.5, o);
        x.strokeStyle = `rgba(${OCT_COL[o]},0.85)`; x.lineWidth = 1.2;
        curve(o, cy, lane * 0.9, (X) => a * this.noise1(X / this.L * Math.pow(2, o) + o * 17.3, row / this.L * Math.pow(2, o) + o * 9.1, o));
        x.fillStyle = `rgba(${OCT_COL[o]},0.8)`; x.fillText(`×${a}`, x1 - 22, cy - lane * 0.3);
      }
      const cy = top + lane * (n + 0.5);
      x.strokeStyle = `rgb(${INK})`; x.lineWidth = 1.8; curve(-1, cy, lane * 0.9, (X) => this.noise(X, row, n));
      x.fillStyle = `rgba(${INK},0.8)`; x.fillText("sum", x1 - 22, cy - lane * 0.3);
    },
    frame(t) { this.now = t; this.draw(); },
    still() { this.draw(); },
    action: {
      label: () => `octaves: ${scene.oct}`,
      title: "Add octaves: each twice the frequency and half the amplitude",
      run: () => { scene.oct = scene.oct % 5 + 1; if (scene.oct > 1 && window.RLAch) RLAch.unlock("fbm"); },
    },
  };
  window.addEventListener("pointerdown", (e) => {
    const r = document.documentElement;
    if (r.dataset.bg !== NAME || e.target.closest("a,button,input,textarea,select,label,.scene-ctl,.panel,header")) return;
    const same = scene.probe && Math.hypot(scene.probe[0] - RLX(e), scene.probe[1] - RLY(e)) < 12;
    scene.probe = same ? null : [RLX(e), RLY(e)];
    if (r.classList.contains("still")) scene.draw();
  });
  window.RLScenes[NAME] = scene;
})();
