/*
 * queens: eight queens on a chessboard, none attacking another, found by backtracking. the left
 * gutter shows the search itself: a queen goes into the next row, the squares it attacks darken, a
 * square under attack flashes red with a line to the queen that guards it, and when a row has no
 * safe square the search backs up. every solution lands in the right gutter until all 92 are there
 * (12, counting rotations and reflections as one). the corner button sets the pace. this is the bottom
 * half of "squares" (js/scenes/squares.js); the board sits on the left, the solutions on the right.
 */
(function () {
  "use strict";
  
  const NAME = "queens", BG = "#0b0d0a";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const LIGHT = "#2f3a2a", DARK = "#1f281c", HOT = "#d9553f", OK = "#9bd07a", INK = "236,232,220";
  const PACES = [["watch", 0.14], ["run", -3], ["fly", -40]];   // seconds per step, or (negative) steps per frame
  // the queen: colin m.l. burnett's piece (bsd license, as on 1-0)
  const QSVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"45\" height=\"45\"><g fill=\"#efe7d6\" fill-rule=\"evenodd\" stroke=\"#0b0d12\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M8 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zm16.5-4.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM41 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM16 8.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM33 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0z\"/><path d=\"M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14l2 12z\" stroke-linecap=\"butt\"/><path d=\"M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z\" stroke-linecap=\"butt\"/><path d=\"M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0\" fill=\"none\"/></g></svg>";
  const Q = new Image(); Q.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(QSVG);
  function* search() {                          // depth-first, one row at a time
    const cols = [];
    function* place(r) {
      if (r === 8) { yield { kind: "found", cols: cols.slice() }; return; }
      for (let c = 0; c < 8; c++) {
        let by = -1;
        for (let i = 0; i < r; i++) if (cols[i] === c || Math.abs(cols[i] - c) === r - i) { by = i; break; }
        yield { kind: "try", r, c, by, cols: cols.slice() };
        if (by >= 0) continue;
        cols.push(c); yield* place(r + 1); cols.pop();
        yield { kind: "back", r, cols: cols.slice() };
      }
    }
    yield* place(0);
  }
  const key = (cols) => cols.join("");
  function canon(cols) {                        // the smallest of the eight symmetric copies
    const pts = cols.map((c, r) => [r, c]), outs = [];
    const T = [(r, c) => [r, c], (r, c) => [c, 7 - r], (r, c) => [7 - r, 7 - c], (r, c) => [7 - c, r], (r, c) => [r, 7 - c], (r, c) => [7 - r, c], (r, c) => [c, r], (r, c) => [7 - c, 7 - r]];
    for (const f of T) { const b = []; for (const [r, c] of pts) { const [R, C] = f(r, c); b[R] = C; } outs.push(key(b)); }
    return outs.sort()[0];
  }
  const scene = {
    accent: HOT, bg: BG, pace: 1,
    setup(x, w, h) { this.x = x; this.w = w; this.h = h; if (!this.it) this.restart(); this.acc = 0; this.prev = null; },
    restart() { this.it = search(); this.state = { kind: "try", r: 0, c: 0, by: -1, cols: [] }; this.sols = []; this.classes = new Set(); this.steps = 0; this.done = null; this.flash = -9; },
    step(now) {
      const n = this.it.next();
      if (n.done) { if (this.done === null) { this.done = now; this.state = { kind: "found", cols: this.sols[this.sols.length - 1] }; if (window.RLAch) RLAch.unlock("queens"); } return; }
      this.state = n.value; this.steps++;
      if (n.value.kind === "found") { this.sols.push(n.value.cols); this.classes.add(canon(n.value.cols)); this.flash = now; }
    },
    board(bx, by, sz, S, now) {
      const x = this.x, q = sz / 8, cols = S.kind === "found" ? S.cols : S.cols;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { x.fillStyle = (r + c) % 2 ? DARK : LIGHT; x.fillRect(bx + c * q, by + r * q, q, q); }
      // squares the placed queens attack
      x.fillStyle = "rgba(217,85,63,0.14)";
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        if (cols.some((qc, qr) => qr !== r && (qc === c || Math.abs(qc - c) === Math.abs(qr - r)))) x.fillRect(bx + c * q, by + r * q, q, q);
      }
      if (S.kind === "try") {
        const ok = S.by < 0;
        x.strokeStyle = ok ? OK : HOT; x.lineWidth = 2; x.strokeRect(bx + S.c * q + 1, by + S.r * q + 1, q - 2, q - 2);
        if (!ok) {
          x.strokeStyle = "rgba(217,85,63,0.8)"; x.lineWidth = 1.5; x.beginPath();
          x.moveTo(bx + (cols[S.by] + 0.5) * q, by + (S.by + 0.5) * q); x.lineTo(bx + (S.c + 0.5) * q, by + (S.r + 0.5) * q); x.stroke();
        }
      }
      const glow = Math.max(0, 1 - (now - this.flash) / 1.2);
      if (glow > 0) { x.strokeStyle = `rgba(155,208,122,${glow})`; x.lineWidth = 3; x.strokeRect(bx - 3, by - 3, sz + 6, sz + 6); }
      if (Q.complete && Q.naturalWidth) cols.forEach((c, r) => x.drawImage(Q, bx + c * q + q * 0.06, by + r * q + q * 0.04, q * 0.88, q * 0.88));
      x.strokeStyle = `rgba(${INK},0.25)`; x.lineWidth = 1; x.strokeRect(bx + 0.5, by + 0.5, sz - 1, sz - 1);
    },
    mini(bx, by, sz, cols, bright) {
      const x = this.x, q = sz / 8;
      x.fillStyle = bright ? "rgba(47,58,42,0.95)" : "rgba(31,40,28,0.9)"; x.fillRect(bx, by, sz, sz);
      x.fillStyle = bright ? "#efe7d6" : "rgba(239,231,214,0.6)";
      cols.forEach((c, r) => x.fillRect(bx + c * q + q * 0.15, by + r * q + q * 0.15, q * 0.7, q * 0.7));
    },
    draw(now) {                                     // h is its half of the screen; the board left, the solutions right
      const { x, w, h } = this, S = this.state;
      x.fillStyle = BG; x.fillRect(0, 0, w, h);
      const G0 = Math.max(0, (w - 992) / 2 + 14), narrow = w < 700 || G0 < 150, ex = document.documentElement.classList.contains("exploring");
      const G = ex || narrow ? w * 0.5 : G0, top = this.padT ?? (narrow ? 112 : 72);   // squares puts queens in its bottom half, with less to clear above
      const fs = Math.max(11, Math.min(13, h * 0.028));
      const sz = Math.max(64, Math.floor(Math.min(G - 34, h - top - fs * 7) / 8) * 8);
      const bx = Math.round((G - sz) / 2), by = top;
      this.board(bx, by, sz, S, now);
      x.textAlign = "left"; x.textBaseline = "alphabetic";
      x.font = `italic ${Math.round(fs * 1.5)}px ${SERIF}`; x.fillStyle = `rgba(${INK},0.9)`;
      x.fillText(this.done !== null ? "all ninety-two" : "eight queens", bx, by + sz + fs * 2.2);
      x.font = `${fs}px ${MONO}`; x.fillStyle = `rgba(${INK},0.55)`;
      const lines = [`tried  ${this.steps.toLocaleString("en-US")}`, `found  ${this.sols.length} / 92 · unique ${this.classes.size} / 12`];
      if (G < 330) lines.splice(1, 1, `found  ${this.sols.length} / 92`, `unique ${this.classes.size} / 12`);
      lines.forEach((l, i) => x.fillText(l, bx, by + sz + fs * (3.7 + i * 1.4)));
      // every solution so far, on the right
      const rx = w - G + (narrow ? 10 : 26), avail = G - (narrow ? 36 : 52), bottom = h - (this.padB ?? 12);   // clear of the scrollbar on the right
      // the largest tile that fits the gutter both ways (no column count may push it past the edge)
      let cols = 4, m = 0;
      for (let c = 2; c <= 23; c++) {
        const mw = Math.floor((avail - (c - 1) * 4) / c), mh = Math.floor((bottom - top) / Math.ceil(92 / c)) - 4, mm = Math.min(mw, mh);
        if (mm > m) { m = mm; cols = c; }
      }
      m = Math.max(2, m);
      const seen = new Set();
      this.sols.forEach((s, i) => { const k = canon(s), first = !seen.has(k); seen.add(k); this.mini(rx + (i % cols) * (m + 4), top + Math.floor(i / cols) * (m + 4), m, s, first); });
    },
    frame(now) {
      if (this.done !== null && now - this.done > 10) this.restart();
      const p = PACES[this.pace][1];
      if (p < 0) for (let i = 0; i < -p; i++) this.step(now);
      else { const dt = this.prev === null ? p : now - this.prev; this.acc += dt; while (this.acc >= p) { this.acc -= p; this.step(now); } }
      this.prev = now; this.draw(now);
    },
    still() {                                       // reduced motion: the finished search
      this.restart(); let n; while (!(n = this.it.next()).done) { this.steps++; if (n.value.kind === "found") { this.sols.push(n.value.cols); this.classes.add(canon(n.value.cols)); this.state = n.value; } }
      this.done = 0; this.draw(0);
      const again = () => this.draw(0); RLLater(() => (this.wrap ? this.wrap(again) : again()), 300);   // squares wraps it into its half
    },
    action: {
      label: () => `pace: ${PACES[scene.pace][0]}`,
      title: "watch each step, run, or fly through the search",
      run: () => { scene.pace = (scene.pace + 1) % PACES.length; scene.acc = 0; },
    },
  };
  (window.RLParts = window.RLParts || {})[NAME] = scene;   // drawn by squares.js, in the bottom half
})();
