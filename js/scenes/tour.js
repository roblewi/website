/*
 * tour: a knight's tour, found four ways, in a random order, from a random square.
 * roth's tie-break is warnsdorff with ties going to the square farthest from the center. backtracking
 * tries moves in a loose order and takes them back, shown in rose, when the knight gets stuck.
 * warnsdorff's rule (1823) is greedy: always jump to the square with the fewest onward moves. while it
 * runs, the squares the knight could jump to show that count, and the one it picks is ringed.
 * pósa rotations are a search: walk at random until stuck; then, if the dead end is a knight's move
 * from some earlier square on the path, join it there and reverse everything after that square, which
 * gives a new end to keep walking from. the flips show as they happen.
 * when all 64 squares are visited and the ends are a knight's move apart, the tour is closed and the
 * line joins up. click or tap a square to start a new tour from there.
 */
(function () {
  "use strict";
  
  const NAME = "tour", BG = "#07060a";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const STEP = { warnsdorff: 0.3, roth: 0.3, posa: 0.17, backtrack: 0.12 }, METHODS = ["warnsdorff", "roth", "posa", "backtrack"], HOLD = 5, FADE = 1.2;
  const sqName = (s) => "abcdefgh"[s % 8] + (8 - Math.floor(s / 8));
  const isJump = (a, b) => { const dx = Math.abs(a % 8 - b % 8), dy = Math.abs(Math.floor(a / 8) - Math.floor(b / 8)); return dx * dy === 2; };
  const NB = []; for (let s = 0; s < 64; s++) NB.push(JUMPS.map(([dx, dy]) => [s % 8 + dx, Math.floor(s / 8) + dy]).filter(([c, r]) => c >= 0 && c < 8 && r >= 0 && r < 8).map(([c, r]) => r * 8 + c));

  // each search returns its steps: the path after the step, plus what the step looked at
  function warnsdorff(start) {
    for (let tries = 0; tries < 200; tries++) {
      const seen = new Uint8Array(64), path = [start], steps = []; seen[start] = 1;
      const free = (q) => NB[q].filter((v) => !seen[v]);
      let cur = start;
      while (path.length < 64) {
        const opts = free(cur);
        if (!opts.length) break;
        const deg = opts.map((o) => { seen[o] = 1; const d = free(o).length; seen[o] = 0; return [o, d]; });
        const best = Math.min(...deg.map((d) => d[1])), pick = deg.filter((d) => d[1] === best);
        cur = pick[(Math.random() * pick.length) | 0][0]; seen[cur] = 1; path.push(cur);
        steps.push({ kind: "jump", path: path.slice(), deg });
      }
      if (path.length === 64 && (isJump(path[63], start) || tries > 120)) return steps;
    }
    return null;
  }
  // warnsdorff with roth's tie-break: among squares with the same count, take the one farthest from the center
  function roth(start) {
    const far = (q) => (q % 8 - 3.5) ** 2 + (Math.floor(q / 8) - 3.5) ** 2;
    for (let tries = 0; tries < 50; tries++) {
      const seen = new Uint8Array(64), path = [start], steps = []; seen[start] = 1;
      const free = (q) => NB[q].filter((v) => !seen[v]);
      let cur = start;
      while (path.length < 64) {
        const opts = free(cur); if (!opts.length) break;
        const deg = opts.map((o) => { seen[o] = 1; const d = free(o).length; seen[o] = 0; return [o, d]; });
        const best = Math.min(...deg.map((d) => d[1])), pick = deg.filter((d) => d[1] === best);
        const fd = Math.max(...pick.map((d) => far(d[0]))), top = pick.filter((d) => far(d[0]) === fd);
        cur = top[(Math.random() * top.length) | 0][0]; seen[cur] = 1; path.push(cur);
        steps.push({ kind: "jump", path: path.slice(), deg, tie: pick.length > 1 });
      }
      if (path.length === 64) return steps;
    }
    return null;
  }
  // depth-first backtracking: try the moves in a loose fewest-onward order (with noise, so it makes
  // mistakes), and when the knight is stuck, take moves back until a square has an untried option
  function backtrack(start) {
    for (let tries = 0; tries < 60; tries++) {
      const seen = new Uint8Array(64), path = [start], steps = [], stack = []; seen[start] = 1;
      const free = (q) => NB[q].filter((v) => !seen[v]);
      const order = (q) => free(q).map((o) => { seen[o] = 1; const d = free(o).length + Math.random() * 2.2; seen[o] = 0; return [o, d]; }).sort((a, b) => a[1] - b[1]).map((d) => d[0]);
      stack.push(order(start)); let backs = 0;
      while (path.length < 64 && steps.length < 700) {
        const opts = stack[stack.length - 1];
        if (opts.length) { const q = opts.shift(); seen[q] = 1; path.push(q); stack.push(order(q)); steps.push({ kind: "jump", path: path.slice(), backs }); }
        else { if (path.length === 1) break; const q = path.pop(); seen[q] = 0; stack.pop(); backs++; steps.push({ kind: "back", path: path.slice(), from: q, backs }); }
      }
      if (path.length === 64 && backs >= 4) return steps;
    }
    return null;
  }
  function posa(start) {
    let best = null;
    for (let tries = 0; tries < 30; tries++) {
      let p = [start]; const on = new Uint8Array(64), steps = []; on[start] = 1; let flips = 0;
      while (p.length < 64 && steps.length < 400) {
        const e = p[p.length - 1], free = NB[e].filter((q) => !on[q]);
        if (free.length) { const q = free[(Math.random() * free.length) | 0]; p.push(q); on[q] = 1; steps.push({ kind: "jump", path: p.slice() }); continue; }
        const piv = NB[e].map((q) => p.indexOf(q)).filter((i) => i < p.length - 2);
        const i = piv[(Math.random() * piv.length) | 0];
        p = p.slice(0, i + 1).concat(p.slice(i + 1).reverse()); flips++;
        steps.push({ kind: "flip", path: p.slice(), at: i, dead: e, flips });
      }
      if (p.length === 64 && (!best || steps.length < best.length)) best = steps;
      if (best && best.length < 130) break;
    }
    return best;
  }

  const SEARCH = { warnsdorff, roth, posa, backtrack };   // tests (tests/sim.test.mjs) reach it as scene._search

  const KNIGHT = new Path2D("M24 88H76V81Q76 74 68 74H32Q24 74 24 81Z M30 75Q30 58 42 48Q47 43 45 38L31 48Q24 51 21 45L35 27Q38 19 46 15L48 8L55 16Q75 23 72 52L70 75Z");
  const GOLD = [240, 200, 110], ROSE = [255, 120, 110];
  const scene = {
    accent: "#f0c86e", bg: "#060b09",
    // a new window size: the same tour, the board laid out again
    resize(x, w, h) {
      if (!this.steps) return this.setup(x, w, h);
      this.x = x; this.w = w; this.h = h; this.layout();
    },
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h;
      this.layout();
      if (!this.mode) this.mode = this.nextMode();
      this.begin(null, (Math.random() * 64) | 0);
    },
    nextMode() {                           // every method once, in a random order, then a new order
      if (!this.queue || !this.queue.length) { this.queue = RLShuffle(METHODS.slice()); if (this.queue[0] === this.mode) this.queue.push(this.queue.shift()); }
      return this.queue.shift();
    },
    begin(t, start) {
      // if the chosen method gives up, warnsdorff stands in (and, failing that, from a8, the corner): the
      // readout names whichever method and square actually made the tour
      let steps = SEARCH[this.mode](start);
      if (!steps) { this.mode = "warnsdorff"; steps = warnsdorff(start); }
      if (!steps) { start = 0; steps = warnsdorff(0); }
      this.steps = steps; this.start = start; this.t0 = t;
      const P = this.steps[this.steps.length - 1].path; this.closed = isJump(P[63], P[0]);
    },
    layout() {                             // h is its half of the screen: the board on the right, the readout on the left
      const { w, h } = this, G0 = Math.max(0, (w - 992) / 2 + 14), narrow = w < 700 || G0 < 150;
      const ex = document.documentElement.classList.contains("exploring");
      this.G = ex || narrow ? w * 0.5 : G0; this.narrow = narrow;
      // pads: room kept above (the header) and below (the corner button); squares sets them for its top half
      const pt = this.padT ?? 10, pb = this.padB ?? 66; this.pb = pb;
      this.sz = Math.max(96, Math.min(this.G - (narrow ? 16 : 30), h - pt - pb)); this.sq = this.sz / 8;
      this.ox = w - this.G + (this.G - this.sz) / 2 - (narrow ? 4 : 0); this.oy = Math.max(pt, pt + (h - pt - pb - this.sz) / 2);
    },
    c(s) { return [this.ox + (s % 8 + 0.5) * this.sq, this.oy + (Math.floor(s / 8) + 0.5) * this.sq]; },
    draw(k, alpha) {                       // k = steps shown so far, fractional for the one in progress
      this.layout();
      const { x, w, h, sq, ox, oy, steps } = this, n = steps.length;
      const done = Math.min(n, Math.floor(k)), f = Math.min(1, k - done);
      const shown = done ? steps[done - 1].path : [this.start], next = done < n ? steps[done] : null;
      const path = next && next.kind === "flip" && f > 0.5 ? next.path : shown;
      const visited = new Set(path);
      x.fillStyle = "#060b09"; x.fillRect(0, 0, w, h);
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const s = r * 8 + c;
        x.fillStyle = (r + c) % 2 ? "#0e1a16" : "#152520";
        x.fillRect(ox + c * sq, oy + r * sq, sq + 0.5, sq + 0.5);
        if (visited.has(s)) { x.fillStyle = `rgba(${GOLD},${(0.06 * alpha).toFixed(3)})`; x.fillRect(ox + c * sq, oy + r * sq, sq, sq); }
      }
      x.strokeStyle = `rgba(${GOLD},0.25)`; x.lineWidth = 1; x.strokeRect(ox - 0.5, oy - 0.5, sq * 8 + 1, sq * 8 + 1);
      x.textAlign = "left"; x.textBaseline = "top"; x.font = `${Math.max(8, Math.round(sq * 0.2))}px ${MONO}`;
      if (this.mode !== "posa") {            // move numbers in the corner of each visited square
        path.forEach((s, i) => { x.fillStyle = `rgba(185,179,166,${(0.45 * alpha).toFixed(3)})`; x.fillText(String(i + 1), ox + (s % 8) * sq + sq * 0.06, oy + Math.floor(s / 8) * sq + sq * 0.06); });
      }
      // the working: warnsdorff's counts on the squares it could jump to
      if (next && next.deg && alpha > 0.5) {
        const pick = next.path[next.path.length - 1];
        x.textAlign = "center"; x.textBaseline = "middle"; x.font = `${Math.max(9, Math.round(sq * 0.36))}px ${MONO}`;
        for (const [q, d] of next.deg) {
          const [qx, qy] = this.c(q), on = q === pick;
          x.fillStyle = on ? `rgba(${GOLD},0.9)` : "rgba(185,179,166,0.5)"; x.fillText(String(d), qx, qy);
          if (on) { x.strokeStyle = `rgba(${GOLD},0.6)`; x.lineWidth = 1.2; x.beginPath(); x.arc(qx, qy, sq * 0.24, 0, 7); x.stroke(); }
        }
      }
      // the line so far
      const lw = Math.max(1.5, sq * 0.02);
      x.lineJoin = "round"; x.lineCap = "round";
      const line = (P, upto, col, a) => {
        x.strokeStyle = `rgba(${col},${a.toFixed(3)})`; x.lineWidth = lw; x.beginPath();
        for (let i = 0; i <= upto; i++) { const [px, py] = this.c(P[i]); i ? x.lineTo(px, py) : x.moveTo(px, py); }
        x.stroke();
      };
      let tip = this.c(path[path.length - 1]);
      if (next && next.kind === "flip") {
        // a dead end: the stretch after the pivot turns round. old link fades, new link appears
        const i = next.at, P = shown, e = f * f * (3 - 2 * f);
        line(P, i, GOLD, 0.7 * alpha);
        x.strokeStyle = `rgba(${ROSE},${(0.75 * alpha).toFixed(3)})`; x.lineWidth = lw; x.beginPath();
        for (let j = i + 1; j < P.length; j++) { const [px, py] = this.c(P[j]); j > i + 1 ? x.lineTo(px, py) : x.moveTo(px, py); }
        x.stroke();
        const [ax, ay] = this.c(P[i]), [bx, by] = this.c(P[i + 1]), [dx, dy] = this.c(P[P.length - 1]);
        x.setLineDash([4, 5]); x.strokeStyle = `rgba(${ROSE},${(0.6 * (1 - e) * alpha).toFixed(3)})`; x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); x.setLineDash([]);
        x.strokeStyle = `rgba(${GOLD},${(0.9 * e * alpha).toFixed(3)})`; x.beginPath(); x.moveTo(ax, ay); x.lineTo(ax + (dx - ax) * e, ay + (dy - ay) * e); x.stroke();
        tip = f > 0.5 ? this.c(next.path[next.path.length - 1]) : [dx, dy];
      } else if (next && next.kind === "back") {
        // a takeback: the last link turns rose and pulls back to the square before
        line(path, path.length - 2, GOLD, 0.7 * alpha);
        const a = this.c(path[path.length - 2]), b = this.c(path[path.length - 1]), e = f * f * (3 - 2 * f);
        tip = [b[0] + (a[0] - b[0]) * e, b[1] + (a[1] - b[1]) * e];
        x.strokeStyle = `rgba(${ROSE},${(0.8 * alpha).toFixed(3)})`; x.beginPath(); x.moveTo(...a); x.lineTo(...tip); x.stroke();
      } else {
        line(path, path.length - 1, GOLD, 0.7 * alpha);
        if (next) {                            // the jump in flight
          const a = this.c(path[path.length - 1]), b = this.c(next.path[next.path.length - 1]), e = f * f * (3 - 2 * f);
          tip = [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
          x.strokeStyle = `rgba(${GOLD},${(0.7 * alpha).toFixed(3)})`; x.beginPath(); x.moveTo(...a); x.lineTo(...tip); x.stroke();
        } else if (this.closed && k > n) {
          const a = this.c(path[63]), b = this.c(path[0]), u = Math.min(1, k - n);
          x.strokeStyle = `rgba(${GOLD},${(0.7 * alpha).toFixed(3)})`; x.beginPath(); x.moveTo(...a); x.lineTo(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u); x.stroke();
        }
      }
      for (let i = 0; i < path.length; i++) {      // squares as dots along the path; the start in green
        const [px, py] = this.c(path[i]);
        x.fillStyle = i === 0 ? `rgba(120,230,190,${alpha})` : `rgba(242,236,214,${(0.55 * alpha).toFixed(3)})`;
        x.beginPath(); x.arc(px, py, i === 0 ? sq * 0.05 : sq * 0.026, 0, 7); x.fill();
      }
      if (next) {                                  // the knight, as a vector silhouette (not a glyph: ios draws ♞ as emoji)
        const ks = sq * 0.6 / 100;
        x.save(); x.translate(tip[0] - 50 * ks, tip[1] - 52 * ks); x.scale(ks, ks);
        x.fillStyle = `rgba(250,244,226,${(0.95 * alpha).toFixed(3)})`; x.fill(KNIGHT);
        x.strokeStyle = "#060b09"; x.lineWidth = 6; x.stroke(KNIGHT); x.fill(KNIGHT); x.restore();
      }
      // the readout, a column on the left: the method, its rule, and where it has got to
      const fs = Math.max(11, Math.min(13, h * 0.03)), lx = Math.max(14, w * 0.02), colW = this.G - (this.narrow ? 24 : 40);
      const flips = steps.slice(0, done).reduce((m, S) => (S.flips || m), 0);
      const name = { warnsdorff: "warnsdorff's rule", roth: "roth's tie-break", posa: "pósa rotations", backtrack: "backtracking" }[this.mode];
      const rule = { warnsdorff: "jump to the square with the fewest onward moves", roth: "fewest onward moves; on a tie, farthest from the center", posa: "walk until stuck, then reverse the tail to free a new end", backtrack: "try a move; when stuck, take moves back and try the next" }[this.mode];
      let l2;
      if (this.mode === "warnsdorff" || this.mode === "roth") l2 = next ? `${path.length}/64 · on ${sqName(path[path.length - 1])} · ${next.deg.map(([q, d]) => sqName(q) + " " + d).join(", ")}${next.tie ? " · tie" : ""}` : "";
      else if (this.mode === "backtrack") l2 = next ? (next.kind === "back" ? `${path.length}/64 · stuck · taking back ${sqName(next.from)} · ${next.backs} takebacks` : `${path.length}/64 · ${next.backs} takebacks so far`) : "";
      else l2 = next ? (next.kind === "flip" ? `${path.length}/64 · dead end on ${sqName(next.dead)} · reverse after ${sqName(shown[next.at])} · flip ${next.flips}` : `${path.length}/64 · walking · ${flips} flips so far`) : "";
      if (!next) l2 = `${this.closed ? "closed" : "open"} tour · 64/64 · from ${sqName(path[0])}` + (this.mode === "posa" ? ` · ${n} steps, ${flips} flips` : this.mode === "backtrack" ? ` · ${steps[n - 1].backs} takebacks` : "");
      x.font = `${fs}px ${MONO}`; x.textAlign = "left"; x.textBaseline = "alphabetic";
      const wrap = (t) => { const out = []; let cur = ""; for (const wd of t.split(" ")) { const tr = cur ? cur + " " + wd : wd; if (cur && x.measureText(tr).width > colW) { out.push(cur); cur = wd; } else cur = tr; } if (cur) out.push(cur); return out; };
      const ruleL = wrap(rule), stat = wrap(l2), lh = fs * 1.45, y0 = h - this.pb - (ruleL.length + stat.length) * lh;
      x.font = `italic ${Math.round(fs * 1.5)}px ${SERIF}`; x.fillStyle = `rgba(242,236,214,${(0.9 * alpha).toFixed(3)})`;
      x.fillText(this.narrow ? "knight's tour" : "a knight's tour", lx, y0 - fs * 2.6);
      x.font = `${fs}px ${MONO}`; x.fillStyle = `rgba(${GOLD},${(0.85 * alpha).toFixed(3)})`; x.fillText(name, lx, y0 - fs * 0.9);
      x.fillStyle = `rgba(185,179,166,${(0.65 * alpha).toFixed(3)})`;
      ruleL.forEach((l, i) => x.fillText(l, lx, y0 + (i + 0.5) * lh));
      x.fillStyle = `rgba(185,179,166,${(0.85 * alpha).toFixed(3)})`;
      stat.forEach((l, i) => x.fillText(l, lx, y0 + (ruleL.length + 0.9 + i) * lh));
    },
    frame(t) {
      if (this.t0 === null || t < this.t0) this.t0 = t;
      const st = STEP[this.mode], e = t - this.t0, k = e / st, n = this.steps.length, end = n + HOLD / st;
      if (k > end + FADE / st) { this.mode = this.nextMode(); this.begin(t, (Math.random() * 64) | 0); this.draw(0, 1); return; }
      this.draw(Math.min(k, n + 1), k > end ? 1 - (k - end) * st / FADE : 1);
    },
    still() { this.draw(this.steps.length + 1, 1); },
    tap(px, py) {
      const c = Math.floor((px - this.ox) / this.sq), r = Math.floor((py - this.oy) / this.sq);
      if (c >= 0 && c < 8 && r >= 0 && r < 8) this.begin(this.now === undefined ? null : this.now, r * 8 + c);
    },
  };
  scene._search = SEARCH;
  const f0 = scene.frame;
  scene.frame = function (t) { this.now = t; f0.call(this, t); };

  (window.RLParts = window.RLParts || {})[NAME] = scene;   // drawn by squares.js, in the top half; it passes taps on
})();
