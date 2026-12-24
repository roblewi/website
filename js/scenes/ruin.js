/*
 * ruin: sixty players walk into a casino with ten chips each and bet one chip on red, over and
 * over, until they double up or go broke. red comes up 18 times in 37 on a single-zero wheel, so
 * every path drifts down a little. each bankroll is drawn as a line across the screen; busts drop
 * to the floor, winners touch the ceiling. the tally is set against the gambler's-ruin formula,
 * (1 − (q/p)^10) / (1 − (q/p)^20). one player plays a martingale, doubling after every loss.
 *
 * a few lines get called out as the night goes (the martingale player is left out of these):
 * the comeback (lowest low that climbed back to ten), the downfall (highest peak that still went
 * broke), the first to double up, and the last one standing. on a wide screen they are listed in
 * the right gutter. hovering any line (or tapping it on a phone) says whose it is and how it went.
 * click, or tap away from the lines, for a new night.
 *
 * the button changes the stake: one chip a spin, or two, or five, or all ten. the wheel's edge is paid on
 * every chip bet, so the player who bets least often is robbed least, and one spin for everything is the
 * best chance there is (dubins and savage, how to gamble if you must, 1965). a stake of k chips is the
 * same walk with 10/k steps to either end.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "ruin", BG = "#06100b";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const P = 18 / 37, START = 10, GOAL = 20, N = 60, SPIN = 0.09;
  const r = (1 - P) / P, theory = (k) => (1 - Math.pow(r, START / k)) / (1 - Math.pow(r, GOAL / k));
  const STAKES = [1, 2, 5, 10], SAY = { 1: "one chip", 2: "two chips", 5: "five chips", 10: "everything" };
  const SKIP = "a,button,input,textarea,select,label,.scene-ctl,.panel,header";
  // the callouts, in the order they are listed
  const KINDS = [
    { id: "comeback", name: "the comeback", col: "121,208,255" },
    { id: "downfall", name: "the downfall", col: "255,122,156" },
    { id: "first", name: "first to double", col: "200,166,255" },
    { id: "last", name: "last one standing", col: "255,150,84" },
  ];
  const chips = (n) => `${n} chip${n === 1 ? "" : "s"}`;
  const who = (p) => (p.mart ? "the martingale player" : `player ${p.n}`);

  const scene = {
    stake: 1, total: { up: 0, all: 0 },                  // the total runs over every night at this stake
    action: {
      label: () => "bet: " + SAY[scene.stake],
      run() { scene.bet(STAKES[(STAKES.indexOf(scene.stake) + 1) % STAKES.length]); },
    },
    bet(k) { this.stake = k; this.total = { up: 0, all: 0 }; this.again = true; this.ptr = null; },
    share() { return this.stake > 1 ? String(this.stake) : ""; },
    open(s) { if (STAKES.includes(+s)) { this.bet(+s); if (window.RLSyncAction) window.RLSyncAction(); } },
    accent: "#57d39a", bg: BG,
    // a new window size: the players' fortunes don't depend on it
    resize(x, w, h) { if (!this.players) return this.setup(x, w, h); this.x = x; this.w = w; this.h = h; },
    setup(x, w, h) { this.x = x; this.w = w; this.h = h; this.night(); },
    night() {
      this.players = [];
      const k = this.k = this.stake;
      // at a big stake many share the very same path, so each player's line sits a hair apart (off, in px)
      for (let i = 0; i < N; i++) this.players.push({ off: (i / (N - 1) - 0.5) * 3 * (k - 1), n: i, b: START, path: [START], end: null, at: null, mart: i === 0, bet: k, big: k, hi: START, hiAt: 0, lo: START, loAt: 0, cb: null });
      this.spin = 0; this.t0 = null; this.hold = null; this.nights = (this.nights || 0) + 1; this.goldFirst = false;
      this.pick = null; this.legend = [];
    },
    tick() {
      this.spin++; const k = this.k;
      const before = this.players.some((p) => p.end === "bust");
      for (const p of this.players) {
        if (p.end) continue;
        const red = Math.random() < P;
        if (p.mart) {                                 // double after a loss, back to the first stake after a win
          const bet = Math.min(p.bet, p.b, GOAL - p.b);
          p.big = Math.max(p.big, bet);
          p.b += red ? bet : -bet; p.bet = red ? k : bet * 2;
        } else p.b += red ? k : -k;
        p.path.push(p.b);
        if (p.b > p.hi) { p.hi = p.b; p.hiAt = this.spin; }
        if (p.b < p.lo) { p.lo = p.b; p.loAt = this.spin; }
        // a comeback is a low point followed by a climb back to where they started
        if (p.b >= START && p.lo < START && (!p.cb || p.lo < p.cb.lo)) p.cb = { lo: p.lo, at: p.loAt, back: this.spin };
        if (p.b <= 0) p.end = "bust"; else if (p.b >= GOAL) p.end = "goal";
        if (p.end) { p.at = this.spin; if (!p.mart) { this.total.all++; if (p.end === "goal") this.total.up++; } }
      }
      // the martingale player was the first to go broke, and alone: a tie on the same spin doesn't count
      if (!before && this.players[0].end === "bust" && !this.players.some((p) => !p.mart && p.end === "bust" && p.at === this.spin)) this.goldFirst = true;
      if (k === START && this.spin === 1 && window.RLAch) window.RLAch.unlock("allin");
    },
    // who holds each callout right now (null until there is a fair claim to it)
    callouts() {
      if (this.k === START) return {};                // one spin: nobody is first or last
      const ps = this.players.filter((p) => !p.mart), best = (arr, better) => arr.reduce((a, p) => (!a || better(p, a) ? p : a), null);
      const live = ps.filter((p) => !p.end);
      const c = {
        comeback: best(ps.filter((p) => p.cb && p.cb.lo <= 6), (p, a) => p.cb.lo < a.cb.lo || (p.cb.lo === a.cb.lo && ((p.end === "goal") - (a.end === "goal") || a.cb.back - p.cb.back) > 0)),
        downfall: best(ps.filter((p) => p.end === "bust" && p.hi >= 13), (p, a) => p.hi > a.hi || (p.hi === a.hi && p.at - p.hiAt < a.at - a.hiAt)),
        first: best(ps.filter((p) => p.end === "goal"), (p, a) => p.at < a.at),
        last: live.length > 1 ? null : best(ps, (p, a) => p.path.length > a.path.length),
      };
      return c;
    },
    text(k, p) {
      if (k === "comeback") return `down to ${chips(p.cb.lo)} at spin ${p.cb.at}, back to ${START} by spin ${p.cb.back}${p.end === "goal" ? ", then doubled up" : p.end === "bust" ? ", then broke after all" : ""}`;
      if (k === "downfall") return `up to ${p.hi} chips at spin ${p.hiAt}, broke at spin ${p.at}`;
      if (k === "first") { const reds = (p.at + START / this.k) / 2; return `doubled up in ${p.at} spin${p.at > 1 ? "s" : ""}: ${reds} red${reds > 1 ? "s" : ""}, ${p.at - reds} black${p.at - reds === 1 ? "" : "s"}`; }
      return p.end ? `played ${p.path.length - 1} spins, then ${p.end === "goal" ? "doubled up" : "went broke"}` : `still playing after ${this.spin} spins, ${chips(p.b)}`;
    },
    frame(t) {
      if (this.t0 === null) this.t0 = t;
      if (this.again) { this.again = false; this.night(); this.t0 = t; }
      const want = Math.floor((t - this.t0) / (SPIN * Math.pow(this.k, 1.2)));   // fewer spins, so each one takes longer
      while (this.spin < want && this.players.some((p) => !p.end)) this.tick();
      if (this.goldFirst && window.RLAch) RLAch.unlock("broke");
      if (!this.players.some((p) => !p.end)) { if (this.hold === null) this.hold = t; if (t - this.hold > (this.pick ? 20 : this.k > 2 ? 5 : 9)) { this.night(); this.t0 = t; } }
      this.draw();
    },
    geom() {
      const { w, h } = this, top = h * 0.1, bot = h * 0.9;
      return { top, bot, yOf: (b) => bot - (b / GOAL) * (bot - top), dx: w / (this.k === START ? 1.3 : Math.max(240 / (this.k * this.k), this.spin + 20 / this.k)) };
    },
    // the line nearest a point, within tol pixels: callouts win ties, then the martingale
    hit(px, py, tol) {
      const { yOf, dx } = this.geom(), i0 = Math.max(0, Math.floor(px / dx)), f = px / dx - i0;
      let best = null, bd = tol + 1;
      const rank = this.holder || new Map();
      for (const p of this.players) {
        if (p.path.length <= i0) continue;
        const a = p.path[i0], b = p.path.length > i0 + 1 ? p.path[i0 + 1] : null;
        if (b === null && f > 0.5) continue;
        const y = p.off + (b === null ? yOf(a) : yOf(a) + (yOf(b) - yOf(a)) * f);
        const d = Math.abs(y - py) - (rank.has(p) ? 1.5 : p.mart ? 1 : 0);
        if (d < bd) { bd = d; best = p; }
      }
      if (!best) return null;
      return { p: best, i: Math.min(best.path.length - 1, Math.round(px / dx)) };
    },
    draw() {
      const { x, w, h } = this, { top, yOf, dx } = this.geom();
      x.fillStyle = BG; x.fillRect(0, 0, w, h);
      // felt lines: the floor, the start and the goal
      x.strokeStyle = "rgba(200,230,210,0.12)"; x.lineWidth = 1;
      for (let b = 0; b <= GOAL; b += 5) { x.beginPath(); x.moveTo(0, yOf(b)); x.lineTo(w, yOf(b)); x.stroke(); }
      x.strokeStyle = "rgba(255,90,80,0.35)"; x.beginPath(); x.moveTo(0, yOf(0)); x.lineTo(w, yOf(0)); x.stroke();
      x.strokeStyle = "rgba(87,211,154,0.35)"; x.beginPath(); x.moveTo(0, yOf(GOAL)); x.lineTo(w, yOf(GOAL)); x.stroke();
      x.lineJoin = "round";
      const line = (p) => { x.beginPath(); p.path.forEach((b, i) => (i ? x.lineTo(i * dx, yOf(b) + p.off) : x.moveTo(0, yOf(b) + p.off))); x.stroke(); };
      const ring = (px, py, rad) => { x.beginPath(); x.arc(px, py, rad, 0, 7); x.stroke(); };
      const ends = (p) => {
        const ex = (p.path.length - 1) * dx, ey = yOf(p.b) + p.off;
        if (p.end === "bust") { x.beginPath(); x.moveTo(ex - 3, ey - 3); x.lineTo(ex + 3, ey + 3); x.moveTo(ex + 3, ey - 3); x.lineTo(ex - 3, ey + 3); x.stroke(); }
        else if (p.end === "goal") ring(ex, ey, 3);
      };
      for (const p of this.players) {
        if (p.mart) continue;
        x.strokeStyle = p.end === "bust" ? "rgba(255,110,95,0.22)" : p.end === "goal" ? "rgba(120,235,175,0.5)" : "rgba(235,240,225,0.24)";
        x.lineWidth = 1; line(p);
        x.strokeStyle = p.end === "bust" ? "rgba(255,110,95,0.7)" : "rgba(120,235,175,0.8)"; x.lineWidth = 1.2; ends(p);
      }
      const m = this.players[0];
      x.strokeStyle = "rgba(255,214,110,0.95)"; x.lineWidth = 2; line(m); x.lineWidth = 1.2; ends(m);

      // the callouts: drawn over the crowd in their own colors, each marked where its story turns
      const c = this.callouts(), G = window.RLGutter ? window.RLGutter(w) : 0, wide = G >= 190;
      this.holder = new Map();
      for (const k of KINDS) if (c[k.id] && !this.holder.has(c[k.id])) this.holder.set(c[k.id], k);
      const fs = Math.max(12, Math.min(14, h * 0.016));
      for (const k of KINDS.slice().reverse()) {
        const p = c[k.id]; if (!p) continue;
        const own = this.holder.get(p) === k;
        if (own) { x.strokeStyle = `rgba(${k.col},0.95)`; x.lineWidth = 1.8; line(p); x.lineWidth = 1.2; ends(p); }
        x.strokeStyle = `rgba(${k.col},0.95)`; x.lineWidth = 1.4;
        const at = k.id === "comeback" ? [p.cb.at, p.cb.lo] : k.id === "downfall" ? [p.hiAt, p.hi] : [p.path.length - 1, p.b];
        const mx = at[0] * dx, my = yOf(at[1]) + p.off;
        if (k.id === "comeback" || k.id === "downfall") ring(mx, my, 5);
        if (!wide) {                                  // no room for the list: name the line where it turns
          x.font = `${Math.round(fs * 0.85)}px ${MONO}`; x.fillStyle = `rgba(${k.col},0.9)`;
          x.textAlign = mx > w - 120 ? "right" : "left";
          const ty = k.id === "comeback" || k.id === "first" ? my + fs * 1.4 : my - fs * 0.8;
          x.fillText(k.name.replace(/^the /, ""), mx + (x.textAlign === "right" ? -8 : 8), Math.max(top - 4, ty));
        }
      }

      // whatever line is under the pointer (or was tapped), drawn over everything else
      if (this.ptr && !this.ptr.touch) {
        const L = this.legend.find((L) => this.ptr.x >= L.x0 && this.ptr.x <= L.x1 && this.ptr.y >= L.y0 && this.ptr.y <= L.y1);
        this.pick = L ? { p: L.p, i: null } : this.hit(this.ptr.x, this.ptr.y, 7);
      }
      const kindsOf = (p) => KINDS.filter((k) => c[k.id] === p);
      const colOf = (p) => { const k = kindsOf(p)[0]; return k ? k.col : p.mart ? "255,214,110" : "255,255,255"; };
      if (this.pick) {
        x.strokeStyle = `rgba(${colOf(this.pick.p)},1)`; x.lineWidth = 2.6; line(this.pick.p);
        if (window.RLAch && c.comeback === this.pick.p) RLAch.unlock("comeback");
      }

      // the list, in the right gutter
      this.legend = [];
      if (wide) {
        const lx = w - G + 16, lw = G - 32, ly0 = yOf(GOAL) + fs * 1.6, lh = fs * 1.35;
        let y = ly0;
        const rows = [];
        for (const k of KINDS) {
          const p = c[k.id]; if (!p) continue;
          const lines = this.wrap(this.text(k.id, p), lw - 18, `${fs}px ${MONO}`);
          rows.push({ k, p, lines, y, hgt: lh * (1.25 + lines.length) + fs * 0.7 });
          y += rows[rows.length - 1].hgt;
        }
        if (rows.length) {
          x.fillStyle = "rgba(6,16,11,0.92)"; x.fillRect(lx - 10, ly0 - fs * 1.2, lw + 20, y - ly0 + fs * 0.6);
          for (const R of rows) {
            const lit = this.pick && this.pick.p === R.p;
            x.strokeStyle = `rgba(${R.k.col},0.95)`; x.lineWidth = lit ? 3 : 2;
            x.beginPath(); x.moveTo(lx, R.y - fs * 0.35); x.lineTo(lx + 12, R.y - fs * 0.35); x.stroke();
            x.textAlign = "left"; x.font = `italic ${Math.round(fs * 1.2)}px ${SERIF}`; x.fillStyle = `rgba(${R.k.col},${lit ? 1 : 0.9})`;
            x.fillText(R.k.name, lx + 18, R.y);
            const nw = x.measureText(R.k.name).width;
            x.font = `${fs}px ${MONO}`; x.fillStyle = `rgba(210,230,215,${lit ? 0.85 : 0.6})`;
            x.fillText(who(R.p), lx + 18 + nw + 10, R.y);
            R.lines.forEach((s, j) => x.fillText(s, lx + 18, R.y + lh * (1.05 + j)));
            this.legend.push({ x0: lx - 10, x1: lx + lw + 10, y0: R.y - fs * 1.2, y1: R.y - fs * 1.2 + R.hgt, p: R.p });
          }
        }
      }

      if (this.pick && this.pick.i !== null) this.card(this.pick, kindsOf(this.pick.p), colOf(this.pick.p), G);

      const busts = this.players.filter((p) => p.end === "bust").length, goals = this.players.filter((p) => p.end === "goal").length;
      const lx = Math.max(14, w * 0.02);
      x.fillStyle = "rgba(6,16,11,0.85)"; x.fillRect(0, h - fs * 7.4, Math.min(w, 700), fs * 7.4);
      x.textAlign = "left"; x.font = `italic ${Math.round(fs * 1.6)}px ${SERIF}`; x.fillStyle = "rgba(240,236,226,0.85)";
      x.fillText(`spin ${this.spin} · ${goals} doubled up, ${busts} broke`, lx, h - fs * 5);
      x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(210,230,215,0.6)";
      const T = this.total, so = T.all >= 200 ? (w < 560 ? `, so far ${(100 * T.up / T.all).toFixed(1)}%` : `. so far ${(100 * T.up / T.all).toFixed(1)}% of ${T.all}`) : "";
      x.fillText(`${w < 560 ? "odds of doubling up" : `chance of doubling up, betting ${SAY[this.k]} on red`}: ${(theory(this.k) * 100).toFixed(1)}%${so}`, lx, h - fs * 3.2);
      x.fillStyle = "rgba(255,214,110,0.85)";
      x.fillText(`gold: ${w < 560 ? "martingale" : "a martingale player"}${m.end ? (m.end === "goal" ? (w < 560 ? ", up" : ", who doubled up") : this.goldFirst ? (w < 560 ? ", first out" : ", first to go broke") : ", broke") : ""}`, lx, h - fs * 1.6);
      x.fillStyle = "rgba(210,230,215,0.45)"; x.textAlign = "right";
      x.fillText("20 chips", w - lx, yOf(GOAL) - 6); x.fillText("10", w - lx, yOf(START) - 6); x.fillText("broke", w - lx, yOf(0) - 6);
    },
    // one player's story, in a small card beside the line
    card(pk, kinds, col, G) {
      const { x, w, h } = this, { yOf, dx } = this.geom(), p = pk.p;
      const fs = Math.max(12, Math.min(14, h * 0.016)), font = `${fs}px ${MONO}`;
      const lines = [p.end === "goal" ? `doubled up at spin ${p.at}` : p.end === "bust" ? `broke at spin ${p.at}` : `playing: ${chips(p.b)}`,
        `high ${p.hi} · low ${p.lo}`].concat(p.mart ? [`biggest bet ${chips(p.big)}`] : [], [`spin ${pk.i}: ${chips(p.path[pk.i])}`]);
      const extra = kinds.map((k) => k.name);
      const px = pk.i * dx, py = yOf(p.path[pk.i]) + p.off;
      x.fillStyle = `rgba(${col},1)`; x.beginPath(); x.arc(px, py, 3.2, 0, 7); x.fill();
      x.font = font;
      const bw = Math.max(x.measureText(who(p)).width * 1.2, ...lines.concat(extra).map((s) => x.measureText(s).width)) + 20;
      const bh = fs * 1.5 * (lines.length + extra.length + 1) + fs * 0.6;
      // keep the card in the gutter it was opened in, when there is a gutter wide enough for it
      let bx = px + 14;
      if (G >= 190) bx = px < w / 2 ? Math.min(px + 14, G - bw - 8) : Math.max(px - bw - 14, w - G + 8);
      if (bx + bw > w - 6) bx = px - bw - 14;
      bx = Math.max(6, Math.min(w - bw - 6, bx));
      const by = Math.max(6, Math.min(h - bh - 6, py - bh - 12 > 50 ? py - bh - 12 : py + 14));
      x.fillStyle = "rgba(4,12,8,0.93)"; x.fillRect(bx, by, bw, bh);
      x.strokeStyle = `rgba(${col},0.6)`; x.lineWidth = 1; x.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      x.textAlign = "left"; let y = by + fs * 1.5;
      x.font = `italic ${Math.round(fs * 1.2)}px ${SERIF}`; x.fillStyle = `rgba(${col},1)`; x.fillText(who(p), bx + 10, y);
      x.font = font;
      for (const s of extra) { y += fs * 1.5; x.fillStyle = `rgba(${KINDS.find((k) => k.name === s).col},0.95)`; x.fillText(s, bx + 10, y); }
      x.fillStyle = "rgba(225,235,225,0.8)";
      for (const s of lines) { y += fs * 1.5; x.fillText(s, bx + 10, y); }
    },
    wrap(s, maxw, font) {
      const x = this.x; x.font = font;
      const out = []; let cur = "";
      for (const word of s.split(" ")) {
        const t = cur ? cur + " " + word : word;
        if (cur && x.measureText(t).width > maxw) { out.push(cur); cur = word; } else cur = t;
      }
      if (cur) out.push(cur);
      return out;
    },
    still() { while (this.players.some((p) => !p.end)) this.tick(); this.draw(); },
  };
  const on = () => document.documentElement.dataset.bg === NAME;
  const stillNow = () => document.documentElement.classList.contains("still");
  const redraw = () => { if (stillNow() && scene.x) scene.draw(); };
  // a mouse hovers; a finger taps a line to pick it, and taps away from the lines for a new night
  window.addEventListener("pointermove", (e) => {
    if (!on() || e.pointerType === "touch") return;
    const over = !(e.target.closest && e.target.closest(SKIP));
    scene.ptr = over ? { x: RLX(e), y: RLY(e) } : null;
    if (!over) scene.pick = null;
    redraw();
  }, { passive: true });
  document.addEventListener("pointerleave", (e) => { if (e.pointerType !== "mouse") return; scene.ptr = null; scene.pick = null; redraw(); });
  window.addEventListener("pointerdown", (e) => {
    if (!on() || e.target.closest(SKIP) || !scene.players) return;
    if (e.pointerType === "touch" || e.pointerType === "pen") {
      const px = RLX(e), py = RLY(e);
      const L = scene.legend.find((L) => px >= L.x0 && px <= L.x1 && py >= L.y0 && py <= L.y1);
      const hit = L ? { p: L.p, i: null } : scene.hit(px, py, 16);
      if (hit && !(scene.pick && scene.pick.p === hit.p)) { scene.pick = hit; scene.ptr = { touch: true }; redraw(); return; }
      if (scene.pick) { scene.pick = null; scene.ptr = null; redraw(); return; }
    } else {
      const L = scene.legend.find((L) => scene.ptr && scene.ptr.x >= L.x0 && scene.ptr.x <= L.x1 && scene.ptr.y >= L.y0 && scene.ptr.y <= L.y1);
      if (L) return;                                  // clicking the list doesn't end the night
    }
    if (stillNow()) return;
    scene.again = true; scene.pick = null; if (scene.ptr && scene.ptr.touch) scene.ptr = null;
  });
  window.RLScenes[NAME] = scene;
})();
