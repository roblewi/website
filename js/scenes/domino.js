/*
 * domino: random domino tilings of the aztec diamond, and the frozen edge they all share. a diamond of
 * order n (rows 2, 4, ... 2n, 2n, ... 4, 2 cells long) can be tiled by dominoes in 2^(n(n+1)/2) ways.
 * shuffling (elkies, kuperberg, larsen, and propp, 1992) turns a random tiling of one order into a
 * random tiling of the next: every domino has a direction, north, south, east, or west; two that face
 * each other are taken off, the rest step one cell the way they point, and each 2 by 2 hole that opens
 * gets a pair, lying down or standing up, on a coin toss. the colors are the four directions.
 *
 * with a fair coin every tiling is equally likely, and nearly all of them look like this: disorder
 * inside a circle, and four corners outside it where every domino points the same way (jockusch, propp,
 * and shor, 1995). a coin that favors standing pairs squeezes the circle into an ellipse that still
 * touches all four sides. on wide screens the left one is always fair, and the button is the right's.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "domino", BG = "#0b1016";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const SKIP = "a,button,input,textarea,select,label,.scene-ctl,.panel,header";
  const NO = 1, SO = 2, WE = 3, EA = 4, COLS = ["", "#e6f0f1", "#1d7892", "#f5b13d", "#ee6a50"];
  const COINS = [1, 3, 9], MOST = 150, ANIMATED = 30, REST = 14;   // standing pairs to lying ones; the largest order; the last one drawn sliding
  const sup = (n) => String(n).replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]);
  const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

  // t holds each domino's direction at its top left cell, with the diamond's center at the corner (C, C)
  function tiling(N) { const S = 2 * N + 4; return { N, S, C: N + 2, n: 0, t: new Uint8Array(S * S), dead: new Uint8Array(S * S), born: new Uint8Array(S * S) }; }
  const inside = (T, n, x, y) => Math.abs(x + 0.5 - T.C) + Math.abs(y + 0.5 - T.C) <= n;
  // the ones about to go: a north under a south, or a west to the right of an east
  function mark(T) {
    const { t, S, dead } = T; dead.fill(0);
    for (let i = 0; i < t.length - S; i++) {
      if (t[i] === SO && t[i + S] === NO) dead[i] = dead[i + S] = 1;
      else if (t[i] === EA && t[i + 1] === WE) dead[i] = dead[i + 1] = 1;
    }
  }
  // p: how likely a new pair is to stand up
  function step(T, p) {
    mark(T);
    const { t, S, dead } = T, u = new Uint8Array(S * S), full = new Uint8Array(S * S), n = ++T.n; T.born = new Uint8Array(S * S);
    for (let i = 0; i < t.length; i++) {
      const d = t[i]; if (!d || dead[i]) continue;
      const j = d === NO ? i - S : d === SO ? i + S : d === WE ? i - 1 : i + 1;
      u[j] = d; full[j] = full[j + (d <= SO ? 1 : S)] = 1;
    }
    let made = 0;
    for (let y = T.C - n; y < T.C + n; y++) for (let x = T.C - n; x < T.C + n; x++) {
      const i = y * S + x; if (full[i] || !inside(T, n, x, y)) continue;
      full[i] = full[i + 1] = full[i + S] = full[i + S + 1] = 1; made++;
      const j = Math.random() < p ? (u[i] = WE, u[i + 1] = EA, i + 1) : (u[i] = NO, u[i + S] = SO, i + S);
      T.born[i] = T.born[j] = 1;
    }
    T.t = u; T.made = made; return made;
  }

  const scene = {
    accent: "#a9dbe6", bg: BG, coin: 1, tiling, step,
    action: { label: () => `coin: ${COINS[scene.coin] === 1 ? "fair" : COINS[scene.coin] + " to 1"}`, run() { scene.coin = (scene.coin + 1) % COINS.length; scene.asked = true; scene.begin(); } },
    share() { return this.asked ? String(COINS[this.coin]) : ""; },
    open(s) { const k = COINS.indexOf(Number(s)); if (k < 0 || !/^\d$/.test(s)) return; this.coin = k; this.asked = true; if (this.x) this.begin(); if (window.RLSyncAction) window.RLSyncAction(); },
    setup(x, w, h) { this.x = x; this.w = w; this.h = h; this.begin(); },
    resize(x, w, h) { const same = this.D && w === this.w && h === this.h && this.out === document.documentElement.classList.contains("exploring"); this.x = x; this.w = w; this.h = h; if (!same) this.begin(true); },
    // keep: the same tilings, laid out again
    begin(keep) {
      const { x, w, h } = this, m = x.getTransform ? x.getTransform() : null; this.a = (m && m.a) || 1;
      const out = this.out = document.documentElement.classList.contains("exploring"), G = Math.max(0, (w - 992) / 2 + 14), wide = this.wide = G >= 170;
      if (!this.asked) this.coin = wide ? 1 : 0;           // two side by side to compare, or one that's fair
      const cx = wide && out ? w / 4 : G / 2, R = Math.min(h * 0.38, wide ? cx * (out ? 0.9 : 0.97) : w * (out ? 0.47 : 0.62)), q = COINS[this.coin], cy = h * 0.49;
      const N = Math.max(12, Math.min(MOST, Math.floor(R / 2)));
      const spots = wide ? [[cx, 1], [w - cx, q]] : [[w / 2, q]];
      if (!keep || !this.D || this.D.length !== spots.length || this.D[0].T.n > N || this.D[0].T.N < N) { this.D = spots.map(() => ({ T: tiling(N) })); this.u = 0; this.rest = 0; this.D.forEach((d, i) => { d.q = spots[i][1]; step(d.T, d.q / (d.q + 1)); }); }
      this.D.forEach((d, i) => { d.cx = spots[i][0]; d.cy = cy; d.cv = null; }); this.N = N; this.R = R; this.prev = null;
    },
    get n() { return this.D[0].T.n; },
    // a step's length in seconds: slow enough to follow at first, twelve a second by the end
    beat() { return Math.max(1 / 12, 1.15 / (1 + this.n / 5)); },
    next() { for (const d of this.D) { step(d.T, d.q / (d.q + 1)); d.old = true; } this.steps = (this.steps || 0) + 1; },
    // one diamond, with u the way through the step that made it: pairs off, a slide, pairs on
    paint(x, d, cx, cy, s, u) {
      const { T } = d, { S, C, t, born } = T, g = Math.max(0.25, s * 0.06), go = 1 - ease(u / 0.6), on = ease((u - 0.5) / 0.5);
      const by = [null, [], [], [], []];
      for (let y = C - T.n; y < C + T.n; y++) for (let i = y * S + C - T.n, e = i + 2 * T.n; i < e; i++) if (t[i]) by[t[i]].push(i);
      for (let k = 1; k <= 4; k++) {
        const lie = k <= SO, dx = k === WE ? go : k === EA ? -go : 0, dy = k === NO ? go : k === SO ? -go : 0;
        x.fillStyle = COLS[k];
        for (const i of by[k]) {
          const X = i % S - C, Y = (i / S | 0) - C, W = (lie ? 2 : 1) * s, H = (lie ? 1 : 2) * s;
          if (born[i] && u < 1) { if (!on) continue; const e = (1 - on) * 0.5; x.fillRect(cx + X * s + W * e + g, cy + Y * s + H * e + g, Math.max(0, W * on - 2 * g), Math.max(0, H * on - 2 * g)); }
          else x.fillRect(cx + (X + dx) * s + g, cy + (Y + dy) * s + g, W - 2 * g, H - 2 * g);
        }
      }
    },
    // the curve every large one settles to: x²/a² + y²/b² = r²/1 with a² + b² = 1, so it touches all four sides
    edge(d, alpha) {
      if (alpha <= 0) return;
      const { x, R } = this, p = d.q / (d.q + 1);
      x.strokeStyle = `rgba(255,255,255,${0.9 * alpha})`; x.lineWidth = 1.5; x.beginPath(); x.ellipse(d.cx, d.cy, R * Math.sqrt(1 - p), R * Math.sqrt(p), 0, 0, 7); x.stroke();
    },
    draw() {
      const { x, w, h, R, n, N } = this; x.fillStyle = BG; x.fillRect(0, 0, w, h);
      let one = false;                                   // big ones are redrawn on alternate frames, not both at once
      for (const d of this.D) {
        if (n <= ANIMATED) { const m = n - 1 + ease(this.u); this.paint(x, d, d.cx, d.cy, R / Math.max(1, m), this.u); continue; }
        if (!d.cv || (d.old && !one)) {
          one = true; d.old = false;
          const P = Math.ceil(2 * R * this.a) + 2; d.cv = document.createElement("canvas"); d.cv.width = d.cv.height = P;
          this.paint(d.cv.getContext("2d"), d, P / 2, P / 2, R * this.a / n, 1);
        }
        const P = d.cv.width / this.a; x.drawImage(d.cv, d.cx - P / 2, d.cy - P / 2, P, P);
      }
      if (n >= N) this.D.forEach((d) => this.edge(d, ease((this.rest - 1) / 2) * (1 - ease((this.rest - REST + 1.5) / 1))));
      this.words();
    },
    words() {
      const { x, w, h, n, N, D, wide } = this, done = n >= N, lean = D[D.length - 1].q, fs = Math.max(12, Math.min(14, h * 0.016)), lx = Math.max(14, w * 0.02), G = Math.max(0, (w - 992) / 2 + 14);
      const odds = `stands a pair up ${lean} times in ${lean + 1}`, coins = lean === 1 ? (wide ? "two fair coins" : "a fair coin") : wide ? `left, a fair coin; right, one that ${odds}` : `a coin that ${odds}`;
      const big = done ? (D[0].q === 1 ? "the arctic circle" : "the arctic ellipse") : `order ${n}`;
      const lines = [done ? "outside it the dominoes are frozen, whatever the coin does" : `one of 2${sup(n * (n + 1) / 2)} tilings`, coins];
      x.font = `${fs}px ${MONO}`;
      const lim = G >= 190 && !this.out ? G - lx - 12 : w - 2 * lx, rows = [];
      for (const s of lines) { let cur = ""; for (const k of s.split(" ")) { const t = cur ? cur + " " + k : k; if (cur && x.measureText(t).width > lim) { rows.push(cur); cur = k; } else cur = t; } if (cur) rows.push(cur); }
      let bw = Math.max(...rows.map((s) => x.measureText(s).width)); x.font = `italic ${Math.round(fs * 1.6)}px ${SERIF}`; bw = Math.max(bw, x.measureText(big).width);
      const bh = fs * (2.9 + 1.5 * rows.length), y0 = h - bh - 14;
      x.fillStyle = "rgba(11,16,22,0.88)"; x.fillRect(lx - 10, y0, bw + 20, bh); x.fillRect(w - 170, h - 62, 170, 62);   // and the corner button's
      x.textAlign = "left"; x.fillStyle = "rgba(230,240,241,0.94)"; x.fillText(big, lx, y0 + fs * 1.9);
      x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(206,222,226,0.7)"; rows.forEach((s, i) => x.fillText(s, lx, y0 + fs * (3.6 + 1.5 * i)));
    },
    frame(now) {
      const dt = this.prev === null ? 0 : Math.min(0.1, Math.max(0, now - this.prev)); this.prev = now;
      if (this.n < this.N) { this.u += dt / this.beat(); if (this.u >= 1) { this.u = Math.min(1, this.u - 1); this.next(); if (this.n >= this.N) { this.u = 1; this.rest = 0; if (window.RLAch) window.RLAch.unlock("arctic"); } } }
      else { this.u = 1; if ((this.rest += dt) > REST) this.begin(); }
      this.draw();
    },
    // motion off: a finished one, with its curve
    still() { while (this.n < this.N) this.next(); this.u = 1; this.rest = 4; this.prev = null; this.draw(); },
  };
  window.addEventListener("pointerdown", (e) => {
    const r = document.documentElement;
    if (r.dataset.bg === NAME && !r.classList.contains("still") && scene.D && !e.button && !e.target.closest(SKIP)) scene.begin();
  });
  window.RLScenes[NAME] = scene;
})();
