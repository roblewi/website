/*
 * strata: five gases shaken together in a sealed tank, settling by weight. each cell holds one gas;
 * neighbours swap at random, and a swap that lifts the heavier one is allowed only with boltzmann's
 * odds, e^(−Δmgh/kT). cold, they sort into clean layers, hydrogen on top and chlorine on the floor;
 * hot, entropy wins and the layers smear back into fog. click or tap to vent a puff of gas, which
 * rises or sinks to its own layer; the corner button sets the heat. (a nod to oxygen not included.)
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "strata", BG = "#05070a";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const GAS = [  // name, formula, molar mass g/mol, color, share of the tank
    ["hydrogen", "H₂", 2, [242, 167, 195], 0.13],
    ["methane", "CH₄", 16, [232, 196, 106], 0.17],
    ["oxygen", "O₂", 32, [127, 184, 240], 0.30],
    ["carbon dioxide", "CO₂", 44, [138, 143, 158], 0.25],
    ["chlorine", "Cl₂", 71, [185, 217, 74], 0.15],
  ];
  const HEAT = [["low", 5], ["mid", 40], ["high", 2500]];
  const SWEEPS = 2, VENT = 9;
  const scene = {
    accent: "#7fb8f0", bg: BG, heat: 0,
    // a new window size: the same layering, resampled onto a grid of the new size
    resize(x, w, h) {
      if (!this.g) return this.setup(x, w, h);
      const { C, R, g, shade } = this, cs = w < 700 ? 7 : 9, C2 = Math.ceil(w / cs), R2 = Math.ceil(h / cs);
      const n = C2 * R2, g2 = new Uint8Array(n), s2 = new Uint8Array(n);
      for (let r = 0; r < R2; r++) { const o = Math.min(R - 1, (r * R / R2) | 0) * C;
        for (let c = 0; c < C2; c++) { const i = o + Math.min(C - 1, (c * C / C2) | 0); g2[r * C2 + c] = g[i]; s2[r * C2 + c] = shade[i]; } }
      Object.assign(this, { x, w, h, cs, C: C2, R: R2, g: g2, shade: s2, ring: null });
    },
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h;
      const cs = this.cs = w < 700 ? 7 : 9;
      this.C = Math.ceil(w / cs); this.R = Math.ceil(h / cs);
      const n = this.C * this.R, g = this.g = new Uint8Array(n);
      let i = 0; GAS.forEach((G, k) => { const m = Math.round(G[4] * n); for (let j = 0; j < m && i < n; j++) g[i++] = k; });
      while (i < n) g[i++] = 2;
      for (let j = n - 1; j > 0; j--) { const r = (Math.random() * (j + 1)) | 0, t = g[j]; g[j] = g[r]; g[r] = t; }
      this.shade = new Uint8Array(n); for (let j = 0; j < n; j++) this.shade[j] = (Math.random() * 3) | 0;
      this.nextVent = null; this.puffGas = 0; this.ring = null;
    },
    step(sweeps) {
      const { g, C, R } = this, n = C * R, T = HEAT[this.heat][1], M = GAS.map((G) => G[2]);
      for (let k = 0, N = (n * sweeps) | 0; k < N; k++) {
        const i = (Math.random() * n) | 0, d = (Math.random() * 4) | 0;
        let j;
        if (d === 0) { if (i % C === C - 1) continue; j = i + 1; }
        else if (d === 1) { if (i % C === 0) continue; j = i - 1; }
        else if (d === 2) { j = i + C; if (j >= n) continue; }
        else { j = i - C; if (j < 0) continue; }
        const a = g[i], b = g[j]; if (a === b) continue;
        if (d >= 2) {                                    // vertical: rows grow downward, so moving heavy up costs energy
          const dE = (M[a] - M[b]) * (i < j ? -1 : 1);  // a at i moves to j's row
          if (dE > 0 && Math.random() >= Math.exp(-dE / T)) continue;
        }
        g[i] = b; g[j] = a; const s = this.shade[i]; this.shade[i] = this.shade[j]; this.shade[j] = s;
      }
    },
    puff(px, py, k) {                                    // swap a disc of cells with the same number of gas-k cells from elsewhere
      const { g, C, R, cs } = this, cx = Math.floor(px / cs), cy = Math.floor(py / cs), r = this.w < 700 ? 4 : 6;
      const inside = [];
      for (let y = Math.max(0, cy - r); y <= Math.min(R - 1, cy + r); y++)
        for (let x = Math.max(0, cx - r); x <= Math.min(C - 1, cx + r); x++)
          if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r && g[y * C + x] !== k) inside.push(y * C + x);
      let found = 0;
      for (let tries = 0; found < inside.length && tries < inside.length * 60; tries++) {
        const j = (Math.random() * C * R) | 0, jx = j % C, jy = (j / C) | 0;
        if (g[j] !== k || (jx - cx) ** 2 + (jy - cy) ** 2 <= r * r) continue;
        const i = inside[found++]; g[j] = g[i]; g[i] = k;
      }
      this.ring = { x: px, y: py, r: r * cs, at: this.now || 0, k };
    },
    draw() {
      const { x, w, h, g, C, R, cs } = this;
      x.fillStyle = BG; x.fillRect(0, 0, w, h);
      const s = cs - 1;
      for (let k = 0; k < GAS.length; k++) for (let sh = 0; sh < 3; sh++) {
        x.fillStyle = `rgba(${GAS[k][3]},${0.24 + sh * 0.07})`; x.beginPath();
        for (let i = 0; i < C * R; i++) if (g[i] === k && this.shade[i] === sh) x.rect((i % C) * cs, ((i / C) | 0) * cs, s, s);
        x.fill();
      }
      if (this.ring) {
        const a = ((this.now || 0) - this.ring.at) / 1.2;
        if (a >= 0 && a < 1) { x.strokeStyle = `rgba(${GAS[this.ring.k][3]},${1 - a})`; x.lineWidth = 1.5; x.beginPath(); x.arc(this.ring.x, this.ring.y, this.ring.r * (1 + a), 0, 7); x.stroke(); }
      }
      // legend and label, bottom left, on a dark card so they read over the gas
      const G = Math.max(0, (w - 992) / 2 + 14), fs = G && G < 210 ? 11 : Math.max(11, Math.min(13, h * 0.015)), lh = fs * 1.6, lx = Math.max(14, w * 0.02);
      const rows = GAS.length, boxH = rows * lh + fs * 5.4, boxW = Math.min(w - lx * 2, fs * 16.5), by = h - boxH - fs * 0.6;
      x.fillStyle = "rgba(5,7,10,0.86)"; x.fillRect(lx - fs * 0.8, by, boxW, boxH);
      x.textAlign = "left";
      GAS.forEach((G, k) => {
        const y = by + fs * 1.2 + k * lh;
        x.fillStyle = `rgb(${G[3]})`; x.fillRect(lx, y, fs * 0.8, fs * 0.8);
        x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(230,236,244,0.8)";
        x.fillText(`${G[1].padEnd(4)} ${G[0]}`, lx + fs * 1.4, y + fs * 0.75);
        x.fillStyle = "rgba(230,236,244,0.45)"; x.textAlign = "right";
        x.fillText(String(G[2]), lx + boxW - fs * 2, y + fs * 0.75); x.textAlign = "left";
      });
      const ly = by + fs * 1.2 + rows * lh + fs * 1.4;
      x.font = `italic ${Math.round(fs * 1.5)}px ${SERIF}`; x.fillStyle = "rgba(240,244,250,0.9)";
      x.fillText(this.heat === 2 ? "heat wins" : "the heavy sink", lx, ly);
      x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(230,236,244,0.5)";
      x.fillText(`heat ${HEAT[this.heat][0]} · mass in g/mol · a toy model, after oxygen not included`, lx, ly + fs * 1.5);
      x.fillStyle = "rgba(5,7,10,0.86)"; x.fillRect(w - 190, h - 56, 190, 56);   // a quiet patch under the corner button
    },
    frame(t) {
      this.now = t;
      if (this.nextVent === null) this.nextVent = t + VENT;
      if (t > this.nextVent) {                           // now and then a vent opens somewhere
        this.nextVent = t + VENT * (0.7 + Math.random() * 0.6);
        const k = (Math.random() * GAS.length) | 0, top = GAS[k][2] < 20;
        this.puff(this.w * (0.05 + Math.random() * 0.9), this.h * (top ? 0.75 + Math.random() * 0.2 : 0.08 + Math.random() * 0.2), k);
      }
      this.step(SWEEPS); this.draw();
    },
    still() { this.heat = 0; for (let i = 0; i < 500; i++) this.step(1); this.draw(); },
    action: {
      label: () => `heat: ${HEAT[scene.heat][0]}`,
      title: "turn the heat up or down: cold gases settle into layers, hot ones mix",
      run: () => { scene.heat = (scene.heat + 1) % HEAT.length; if (scene.heat === 2 && window.RLAch) RLAch.unlock("boil"); },
    },
  };
  window.addEventListener("pointerdown", (e) => {
    const r = document.documentElement;
    if (r.dataset.bg !== NAME || r.classList.contains("still") || e.target.closest("a,button,input,textarea,select,label,.panel,header")) return;
    scene.puff(RLX(e), RLY(e), scene.puffGas); scene.puffGas = (scene.puffGas + 1) % GAS.length;
  });
  window.RLScenes[NAME] = scene;
})();
