/*
 * ulam: the whole numbers laid out on a square spiral from the middle, primes lit. stanisław ulam
 * doodled this in 1963 and saw that primes crowd onto diagonals; the diagonal of euler's
 * n² + n + 41 (prime for n = 0 to 39) is picked out. after the square spiral fills, the same
 * numbers rearrange onto sacks's spiral (r = √n, θ = 2π√n), where the diagonals become curves.
 * click or tap to switch spirals.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "ulam", BG = "#090b08";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const MAXN = 90000;
  const sieve = new Uint8Array(MAXN + 1); sieve[0] = sieve[1] = 1;
  for (let i = 2; i * i <= MAXN; i++) if (!sieve[i]) for (let j = i * i; j <= MAXN; j += i) sieve[j] = 1;
  const isPrime = (n) => !sieve[n];
  const EULER = new Set(); for (let n = 0; n < 400; n++) { const v = n * n + n + 41; if (v <= MAXN) EULER.add(v); }
  // square-spiral coordinates for 1..MAXN
  const SX = new Int16Array(MAXN + 1), SY = new Int16Array(MAXN + 1);
  { let x = 0, y = 0, dx = 1, dy = 0, len = 1, k = 0, turns = 0;
    for (let n = 1; n <= MAXN; n++) { SX[n] = x; SY[n] = y; x += dx; y += dy; if (++k === len) { k = 0; [dx, dy] = [-dy, dx]; if (++turns % 2 === 0) len++; } } }
  const scene = {
    accent: "#c8f169", bg: BG,
    // a new window size: the spiral keeps counting, out to the new edge
    resize(x, w, h) {
      if (this.N === undefined) return this.setup(x, w, h);
      this.x = x; this.w = w; this.h = h; this.cs = w < 700 ? 6 : 8;
      const side = Math.ceil(Math.max(w, h) / this.cs) + 2; this.N = Math.min(MAXN, side * side);
    },
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h; this.cs = w < 700 ? 6 : 8;
      const side = Math.ceil(Math.max(w, h) / this.cs) + 2; this.N = Math.min(MAXN, side * side);
      this.t0 = null; this.sacks = false; this.blend = 0; this.target = 0; this.now = null; this.flipAt = null;
    },
    pos(n, b) {
      const { w, h, cs } = this;
      const ax = w / 2 + SX[n] * cs, ay = h / 2 - SY[n] * cs;
      if (b <= 0) return [ax, ay];
      const r = Math.sqrt(n) * cs * 0.62, th = 2 * Math.PI * Math.sqrt(n), bx = w / 2 + r * Math.cos(th), by = h / 2 - r * Math.sin(th);
      return [ax + (bx - ax) * b, ay + (by - ay) * b];
    },
    draw(shown) {
      const { x, w, h, cs } = this, b = this.blend * this.blend * (3 - 2 * this.blend);
      // once the spiral is full and still, every frame is the same picture: keep a copy and reuse it
      // (the full redraw is ~50,000 fillRects, about 14 ms a frame at 1920 in a gpu-less browser)
      const key = shown === this.N && (this.blend === 0 || this.blend === 1) ? `${this.N} ${this.blend} ${x.canvas.width}x${x.canvas.height}` : null;
      if (key && this.cache && this.cache.key === key) {
        x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(this.cache.c, 0, 0); x.restore(); return;
      }
      x.fillStyle = BG; x.fillRect(0, 0, w, h);
      x.fillStyle = "rgba(200,220,190,0.07)";
      for (let n = 1; n <= shown; n++) if (!isPrime(n)) { const [px, py] = this.pos(n, b); x.fillRect(px - 0.5, py - 0.5, 1, 1); }
      x.fillStyle = "rgba(220,240,200,0.75)";
      const s = cs * 0.62;
      for (let n = 2; n <= shown; n++) if (isPrime(n) && !EULER.has(n)) { const [px, py] = this.pos(n, b); x.fillRect(px - s / 2, py - s / 2, s, s); }
      // euler's diagonal: lit where n² + n + 41 is prime, an empty square where it isn't (from n = 40, 41²)
      x.fillStyle = "#c8f169"; x.strokeStyle = "rgba(200,241,105,0.45)"; x.lineWidth = 1;
      for (const n of EULER) if (n <= shown) {
        const [px, py] = this.pos(n, b);
        if (isPrime(n)) x.fillRect(px - s * 0.7, py - s * 0.7, s * 1.4, s * 1.4); else x.strokeRect(px - s * 0.5, py - s * 0.5, s, s);
      }
      // the newest number, and the readout
      const [hx, hy] = this.pos(Math.max(1, shown), b);
      if (shown < this.N) { x.strokeStyle = "rgba(200,241,105,0.8)"; x.strokeRect(hx - cs, hy - cs, cs * 2, cs * 2); }
      const lx = Math.max(14, w * 0.02), fs = Math.max(12, Math.min(14, h * 0.016));
      let primes = 0; for (let n = 2; n <= shown; n++) if (isPrime(n)) primes++;
      x.fillStyle = "rgba(9,11,8,0.85)"; x.fillRect(0, h - fs * 6.4, Math.min(w, 560), fs * 6.4);
      x.textAlign = "left"; x.font = `italic ${Math.round(fs * 1.6)}px ${SERIF}`; x.fillStyle = "rgba(240,240,226,0.85)";
      x.fillText(this.sacks ? "sacks's spiral" : "ulam's spiral", lx, h - fs * 4.2);
      x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(220,235,200,0.6)";
      x.fillText(`up to ${shown.toLocaleString("en-US")}: ${primes.toLocaleString("en-US")} primes; n / ln n says ${Math.round(shown / Math.log(Math.max(3, shown))).toLocaleString("en-US")}`, lx, h - fs * 2.6);
      x.fillStyle = "#c8f169"; x.fillText("bright green: n² + n + 41", lx, h - fs * 1.1);
      if (key && typeof document !== "undefined") {
        const c = (this.cache && this.cache.c) || document.createElement("canvas");
        c.width = x.canvas.width; c.height = x.canvas.height; c.getContext("2d").drawImage(x.canvas, 0, 0);
        this.cache = { key, c };
      }
    },
    frame(t) {
      if (this.t0 === null) this.t0 = t;
      this.now = t;
      const e = t - this.t0, shown = Math.min(this.N, Math.floor(40 * Math.pow(e, 2.2)));
      if (shown >= this.N && e > 8 && this.target === this.blend && (this.flipAt === null || t - this.flipAt > 14)) { this.target = this.sacks ? 0 : 1; this.sacks = !this.sacks; this.flipAt = t; }
      if (this.blend !== this.target) this.blend = Math.max(0, Math.min(1, this.blend + (this.target > this.blend ? 1 : -1) / 90));
      this.draw(shown);
    },
    still() { this.draw(this.N); },
    // a click switches spirals and restarts the 14 s before the scene would switch back on its own
    toggle() { this.target = this.sacks ? 0 : 1; this.sacks = !this.sacks; this.flipAt = this.now; },
  };
  window.addEventListener("pointerdown", (e) => {
    const r = document.documentElement;
    if (r.dataset.bg !== NAME || r.classList.contains("still") || e.target.closest("a,button,input,textarea,select,label,.panel,header")) return;
    scene.toggle(); if (r.classList.contains("still")) scene.still();
  });
  window.RLScenes[NAME] = scene;
})();
