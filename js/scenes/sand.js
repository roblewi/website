/*
 * sand: the abelian sandpile (bak, tang, and wiesenfeld, 1987). a cell holds up to three grains. a
 * fourth topples it: one grain goes to each neighbor, which may topple in turn, and whatever crosses
 * the edge of the board is gone. every grain lands on the same spot, and the four colors are the four
 * heights, 0 to 3. the order of the topplings never changes where it ends up (dhar, 1990), so the pile
 * can go on being poured while it's still falling.
 *
 * click to drop one grain and watch the avalanche it sets off; hold to pour.
 *
 * the button finds the board's zero. the piles that keep coming back form a group: add two, let the sum
 * topple, and you have a third. its identity isn't the empty board but this one, found as the toppling
 * of (6 − the toppling of 6), with 6 grains on every cell. once it's found, it's poured onto itself and
 * topples back to what it was. the board is symmetric, so a quarter of it is worked out and mirrored.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "sand", BG = "#0a0f11";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const SKIP = "a,button,input,textarea,select,label,.scene-ctl,.panel,header";
  const COLS = [[10, 15, 17], [38, 62, 64], [122, 82, 48], [206, 164, 100]], MANY = [232, 203, 148], HOT = [255, 246, 220];
  const FILL = 70, REST = 9;                             // seconds to grow a pile, and to look at it
  const PER = [7.4, 4.5, 1.7];                           // grains per (radius in cells)², by the depth of the ground (measured)
  const clock = () => (window.performance ? performance.now() : Date.now());
  const n0 = (n) => Math.round(n).toLocaleString("en-US");

  // a board with a rim of cells that swallow what lands on them. fold: only the top left quarter, the
  // other three being its mirror images, so what crosses the middle comes straight back
  function board(W, H, fill, fold) {
    const S = W + 2, g = new Int32Array(S * (H + 2));
    for (let y = 1; y <= H; y++) g.fill(fill, y * S + 1, y * S + 1 + W);
    return { W, H, S, g, fold, at: new Int32Array(S * (H + 2)), by: new Int32Array(S * (H + 2)), box: [1, 1, W, H], topples: 0, fell: 0 };
  }
  // topple every cell that has to, once. returns how many did
  function sweep(b) {
    const { g, at, by, S, W, H } = b, [x0, y0, x1, y1] = b.box; let k = 0, l = W + 1, r = 0, t = H + 1, d = 0, sum = 0;
    for (let y = y0; y <= y1; y++) for (let i = y * S + x0, e = y * S + x1; i <= e; i++) {
      const v = g[i]; if (v < 4) continue;
      at[k] = i; by[k++] = v >> 2; g[i] = v & 3;
      const x = i - y * S; if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; d = y;
    }
    for (let j = 0; j < k; j++) { const i = at[j], q = by[j]; sum += q; g[i - 1] += q; g[i + 1] += q; g[i - S] += q; g[i + S] += q; }
    for (let x = 1; x <= W; x++) { const e = (H + 1) * S + x; if (b.fold) g[e - S] += g[e]; else b.fell += g[e]; b.fell += g[x]; g[x] = g[e] = 0; }
    for (let y = 1; y <= H; y++) { const e = y * S + W + 1; if (b.fold) g[e - 1] += g[e]; else b.fell += g[e]; b.fell += g[y * S]; g[y * S] = g[e] = 0; }
    b.box = k ? [Math.max(1, l - 1), Math.max(1, t - 1), Math.min(W, r + 1), Math.min(H, d + 1)] : [W, H, 0, 0];
    b.topples += sum * (b.fold ? 4 : 1); b.n = k;
    return k;
  }
  function drop(b, x, y, n) { b.g[y * b.S + x] += n; const o = b.box; b.box = [Math.min(o[0], x), Math.min(o[1], y), Math.max(o[2], x), Math.max(o[3], y)]; }
  const whole = (b) => { b.box = [1, 1, b.W, b.H]; };
  function unfold(q) {
    const b = board(q.W * 2, q.H * 2, 0, false);
    for (let y = 1; y <= b.H; y++) for (let x = 1; x <= b.W; x++) b.g[y * b.S + x] = q.g[(y > q.H ? b.H + 1 - y : y) * q.S + (x > q.W ? b.W + 1 - x : x)];
    b.box = [b.W, b.H, 0, 0]; b.topples = q.topples; return b;
  }

  const scene = {
    accent: "#e0b26c", bg: BG, runs: 0, board, sweep, drop,
    action: { label: () => (scene.kind === "zero" ? "back to the pile" : "find zero"), run() { scene.begin(scene.kind === "zero" ? "pile" : "zero"); } },
    share() { return this.kind === "zero" ? "zero" : ""; },
    open(s) { if (s === "zero") { this.kind = "zero"; if (this.x) this.begin("zero"); if (window.RLSyncAction) window.RLSyncAction(); } },
    setup(x, w, h) { this.x = x; this.w = w; this.h = h; this.begin(this.kind || "pile"); },
    resize(x, w, h) {                                    // the same board, unless the window has a new shape
      const same = this.b && w === this.w && h === this.h; this.x = x; this.w = w; this.h = h;
      if (!same) this.begin(this.kind || "pile");
    },
    begin(kind) {
      const { x, w, h } = this, m = x.getTransform ? x.getTransform() : null, a = (m && m.a) || 1;
      this.kind = kind; this.c = Math.max(1, Math.round((w < 700 ? 3 : 4) * a)) / a;   // whole device pixels, so the texture stays even
      const W = 2 * Math.ceil(w / this.c / 2), H = 2 * Math.ceil(h / this.c / 2);
      this.off = document.createElement("canvas"); this.off.width = W; this.off.height = H;
      this.ox = this.off.getContext("2d"); this.im = this.ox.createImageData(W, H);
      this.heat = new Uint8Array((W + 2) * (H + 2)); this.prev = null; this.age = 0; this.rest = 0; this.av = null; this.pour = null; this.lull = 0; this.last = null;
      this.src = []; this.W = W; this.H = H; this.mid = 0;
      if (kind === "zero") { this.phase = "six"; this.b = board(W / 2, H / 2, 6, true); this.zero = null; return; }
      this.phase = "grow"; this.runs++;
      const G = Math.max(0, (w - 992) / 2 + 14), wide = G >= 170, cy = Math.round(H * 0.47);
      const out = document.documentElement.classList.contains("exploring"), cx = wide && out ? w / 4 : G / 2;   // more room with the page put away
      const R = Math.min(H * 0.42, (wide ? cx * (out ? 0.92 : 1.04) : w * (out ? 0.48 : 0.6)) / this.c);
      // with room for two, the ground on the right starts two deep; otherwise they take turns
      const g = wide ? [0, 2] : [[0], [2]][(this.runs + 1) % 2];
      this.ground = g; this.b = board(W, H, g[0], false);
      if (wide) { this.mid = W / 2; for (let y = 1; y <= H; y++) this.b.g.fill(g[1], y * (W + 2) + 1 + W / 2, y * (W + 2) + 1 + W); }
      g.forEach((d, i) => this.src.push({ x: Math.round((wide ? (i ? w - cx : cx) : w / 2) / this.c), y: cy, rate: PER[d] * R * R / FILL, due: 0, n: 0 }));
      this.R = R; this.b.box = [W, H, 0, 0];
    },
    settle(ms) { const t = clock(); while (this.b.box[0] <= this.b.box[2]) { sweep(this.b); if (ms && clock() - t > ms) return false; } return true; },
    calm() { return this.b.box[0] > this.b.box[2]; },
    // one visitor's grain (or a handful, while pouring)
    grain(px, py, n) {
      const X = Math.floor(px / this.c) + 1, Y = Math.floor(py / this.c) + 1;
      if (X < 1 || Y < 1 || X > this.W || Y > this.H) return;
      if (this.b.fold) { if (this.phase !== "zero" && this.phase !== "same") return; this.b = unfold(this.b); this.phase = "touched"; }
      if (!this.av || n === 1) { this.settle(60); this.av = { from: this.b.topples, one: n === 1, age: 0, due: 0 }; }
      this.av.one = this.av.one && n === 1; drop(this.b, X, Y, n); this.lull = 0; this.rest = 0;
    },
    step(dt) {
      const b = this.b; this.age += dt;
      if (this.av) {                                     // slowly enough to see it spread, then faster if it goes on
        const v = this.av; v.age += dt; v.due += dt * 60 * Math.pow(1 + v.age, 1.6);
        if (this.pour && v.age > 0.3) { v.one = false; this.pour.due = (this.pour.due || 0) + dt * 90; const k = Math.floor(this.pour.due); if (k) { this.pour.due -= k; this.grain(this.pour.x, this.pour.y, k + 1); } }
        const t = clock();
        while (v.due >= 1 && !this.calm()) { v.due--; sweep(b); for (let j = 0; j < b.n; j++) this.heat[b.at[j]] = 255; if (clock() - t > 7) { v.due = 0; break; } }
        const did = b.topples - v.from; this.last = { n: did, one: v.one };
        if (v.one && did >= 1000 && window.RLAch) window.RLAch.unlock("straw");
        if (this.calm() && !this.pour) { this.av = null; this.lull = 1.6; }
        return;
      }
      if (this.lull > 0) { this.lull -= dt; return; }
      if (this.kind === "pile") {
        if (this.phase === "grow") {
          const t = clock();
          for (const s of this.src) { if (s.n >= s.rate * FILL) continue; s.due += dt * s.rate; const k = Math.floor(s.due); if (k) { s.due -= k; s.n += k; drop(b, s.x, s.y, k); } }
          while (!this.calm()) { sweep(b); if (clock() - t > 7) break; }
          if (this.calm() && this.src.every((s) => s.n >= s.rate * FILL)) this.phase = "grown";
        } else if ((this.rest += dt) > REST) this.begin("zero"), window.RLSyncAction && window.RLSyncAction();
        return;
      }
      if (this.phase === "zero" || this.phase === "same" || this.phase === "touched") {
        if ((this.rest += dt) < REST) return;
        if (this.phase !== "zero") { this.begin("pile"); if (window.RLSyncAction) window.RLSyncAction(); return; }
        for (let i = 0; i < b.g.length; i++) b.g[i] *= 2;
        whole(b); this.phase = "twice"; this.age = 0; this.rest = 0; return;
      }
      if (!this.calm()) {
        const t = clock(); let k = 1 + Math.floor(Math.pow(this.age * 6, 2));
        while (k-- > 0 && sweep(b)) if (clock() - t > 8) break;
        this.rest = 0; return;
      }
      if ((this.rest += dt) < 1.4) return;
      this.next();
    },
    next() {
      const b = this.b; this.rest = 0; this.age = 0;
      if (this.phase === "six") { for (let y = 1; y <= b.H; y++) for (let x = 1; x <= b.W; x++) { const i = y * b.S + x; b.g[i] = 6 - b.g[i]; } whole(b); this.phase = "less"; }
      else if (this.phase === "less") { this.zero = b.g.slice(); this.phase = "zero"; }
      else this.phase = "same";
    },
    words() {
      const T = `${n0(this.b.topples)} topplings`, L = this.last ? (this.last.one ? `your grain: ${n0(this.last.n)} toppling${this.last.n === 1 ? "" : "s"}` : `yours: ${n0(this.last.n)} topplings`) : null;
      if (this.kind === "pile") {
        const n = this.src.reduce((s, p) => s + p.n, 0), deep = this.ground.length > 1 ? "left, on bare ground; right, on ground two grains deep" : this.ground[0] ? "on ground already two grains deep" : "on bare ground";
        return [`${n0(n)} grains, ${this.src.length > 1 ? "two spots" : "one spot"}`, deep, L || T];
      }
      return {
        six: ["six grains on every cell", "too many: let them fall", T],
        less: ["six, minus what stayed", "and let that fall", T],
        zero: ["zero", "add it to any pile that keeps coming back: nothing changes", T],
        twice: ["zero + zero", "twice as much sand", T],
        same: ["zero + zero = zero", "every grain where it was", T],
        touched: ["zero, and a little more", "", L || T],
      }[this.phase];
    },
    draw() {
      const { x, w, h, W, H, b, heat, c } = this, d = this.im.data, q = b.fold;
      for (let y = 1, o = 0; y <= H; y++) {
        const r = (q && y > b.H ? H + 1 - y : y) * b.S;
        for (let X = 1; X <= W; X++, o += 4) {
          const i = r + (q && X > b.W ? W + 1 - X : X), v = b.g[i], C = v > 3 ? MANY : COLS[v], f = q ? 0 : heat[i];
          if (f) { const u = f / 255; d[o] = C[0] + (HOT[0] - C[0]) * u; d[o + 1] = C[1] + (HOT[1] - C[1]) * u; d[o + 2] = C[2] + (HOT[2] - C[2]) * u; heat[i] = f > 22 ? f - 22 : 0; }
          else { d[o] = C[0]; d[o + 1] = C[1]; d[o + 2] = C[2]; }
          d[o + 3] = 255;
        }
      }
      this.ox.putImageData(this.im, 0, 0);
      x.imageSmoothingEnabled = false; x.drawImage(this.off, 0, 0, W * c, H * c); x.imageSmoothingEnabled = true;
      const fs = Math.max(12, Math.min(14, h * 0.016)), lx = Math.max(14, w * 0.02), G = Math.max(0, (w - 992) / 2 + 14), [big, a, z] = this.words();
      x.font = `${fs}px ${MONO}`;
      const lim = G >= 190 && !document.documentElement.classList.contains("exploring") ? G - lx - 12 : w - 2 * lx, rows = [];
      for (const s of [a, z]) { let cur = ""; for (const k of s.split(" ")) { const t = cur ? cur + " " + k : k; if (cur && x.measureText(t).width > lim) { rows.push(cur); cur = k; } else cur = t; } if (cur) rows.push(cur); }
      let bw = Math.max(...rows.map((s) => x.measureText(s).width)); x.font = `italic ${Math.round(fs * 1.6)}px ${SERIF}`; bw = Math.max(bw, x.measureText(big).width);
      const bh = fs * (2.9 + 1.5 * rows.length), y0 = h - bh - 14;
      x.fillStyle = "rgba(10,15,17,0.9)"; x.fillRect(lx - 10, y0, bw + 20, bh);
      x.fillRect(w - 170, h - 62, 170, 62);               // the corner button's
      x.textAlign = "left"; x.fillStyle = "rgba(246,236,214,0.92)"; x.fillText(big, lx, y0 + fs * 1.9);
      x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(226,214,190,0.68)"; rows.forEach((s, i) => x.fillText(s, lx, y0 + fs * (3.6 + 1.5 * i)));
    },
    frame(now) { const dt = this.prev === null ? 0 : Math.min(0.1, Math.max(0, now - this.prev)); this.prev = now; this.step(dt); this.draw(); },
    // motion off: a finished pile, or as far as a third of a second gets
    still() {
      this.heat.fill(0); this.av = null; this.pour = null; const t = clock();
      if (this.kind === "pile" && this.phase === "grow") {
        while (this.phase === "grow" && clock() - t < 350) {
          this.src.forEach((s) => { const k = Math.min(Math.ceil(s.rate * 0.4), Math.max(0, Math.ceil(s.rate * FILL) - s.n)); s.n += k; if (k) drop(this.b, s.x, s.y, k); });
          if (this.src.every((s) => s.n >= s.rate * FILL)) this.phase = "grown";
          this.settle();
        }
      }
      this.prev = null; this.draw();
    },
  };
  const on = () => document.documentElement.dataset.bg === NAME && !document.documentElement.classList.contains("still");
  window.addEventListener("pointerdown", (e) => {
    if (!on() || !scene.b || e.button || e.target.closest(SKIP)) return;
    scene.grain(RLX(e), RLY(e), 1); if (scene.av) scene.pour = { x: RLX(e), y: RLY(e) };
  });
  window.addEventListener("pointermove", (e) => { if (scene.pour) { scene.pour.x = RLX(e); scene.pour.y = RLY(e); } }, { passive: true });
  for (const k of ["pointerup", "pointercancel", "blur"]) window.addEventListener(k, () => { scene.pour = null; });
  window.RLScenes[NAME] = scene;
})();
