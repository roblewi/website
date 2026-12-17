/*
 * lab.js: the four experiments on /probability. the math is in prob.js; this file wires controls
 * to it and draws. nothing animates: every button runs its batch at once and redraws, so reduced
 * motion needs no special case. every experiment draws from its own generator, made from the page
 * seed (shown on the page, and settable with ?seed=) and the experiment's number, so a run can be
 * repeated exactly by repeating the same clicks under the same seed.
 */
(function () {
  "use strict";
  const P = window.RLProb, C = window.RLChart;
  if (!P || !C) return;
  const $ = (s, el = document) => el.querySelector(s);
  const COL = C.COL;
  const pct = (v, d = 1) => (v * 100).toFixed(d) + "%";
  const num = (v) => v.toLocaleString("en-US");
  const signed = (v, d) => v.toFixed(d).replace("-", "−");

  // ---------- the seed ----------
  const fromUrl = parseInt(new URLSearchParams(location.search).get("seed"), 10);
  let seed = Number.isFinite(fromUrl) && fromUrl >= 0 ? fromUrl % 1e9 : Math.floor(Math.random() * 1e6);
  const gen = (k) => P.rng(seed * 7919 + k * 104729);
  const resets = [];
  function showSeed() {
    $("#lab-seed").textContent = seed;
    $("#lab-seed-link").href = `?seed=${seed}`;
  }
  $("#lab-reseed").addEventListener("click", () => {
    seed = Math.floor(Math.random() * 1e6); showSeed();
    history.replaceState(null, "", `?seed=${seed}${location.hash}`);
    resets.forEach((f) => f());
  });
  showSeed();

  // ---------- 1. expected value ----------
  (function () {
    const root = $("#ev");
    let r, bet, n, total, trace;
    const ch = C.chart($("canvas", root), draw);
    function reset() { r = gen(1); n = 0; total = 0; trace = []; bet = P.BETS[$("input[name=ev-bet]:checked", root).value]; ch.redraw(); text(); }
    function run(k) {
      for (let j = 0; j < k; j++) {
        total += P.payout(bet, P.spin(r)); n++;
        if (n <= 100 || n % Math.ceil(n / 100) === 0) trace.push([n, total / n]);
      }
      ch.redraw(); text();
    }
    function text() {
      const s = P.betStats(bet);
      $(".ev-out", root).innerHTML = n
        ? `${num(n)} spins, net ${total >= 0 ? "+" : "−"}${num(Math.abs(total))} chips, an average of <b>${signed(total / n, 4)}</b> a spin. expected: ${signed(s.ev, 4)}, give or take ${(2 * s.sd / Math.sqrt(n)).toFixed(4)} (two standard errors).`
        : `one chip on ${bet.name}: wins on ${bet.hits} of 37 pockets and pays ${bet.pays} to 1. expected value ${signed(s.ev, 4)} a spin, standard deviation ${s.sd.toFixed(2)}.`;
    }
    function draw(c) {
      const s = P.betStats(bet), top = Math.max(100, n), span = Math.max(1, s.sd * 1.1);
      c.axes({ xr: [1, top], yr: [s.ev - span, s.ev + span], xlog: true, xlabel: "spins", ylabel: "average chips a spin" });
      const xs = []; for (let k = 0; k <= 120; k++) xs.push(Math.pow(top, k / 120));
      c.band(xs.map((v) => [v, s.ev + 2 * s.sd / Math.sqrt(v)]), xs.map((v) => [v, s.ev - 2 * s.sd / Math.sqrt(v)]), "rgba(92,155,214,.16)");
      c.line([[1, 0], [top, 0]], COL.dim, 1, [4, 4]);
      c.line([[1, s.ev], [top, s.ev]], COL.blue, 1.5);
      c.line(trace, COL.amber, 1.8);
    }
    root.addEventListener("change", (e) => { if (e.target.name === "ev-bet") reset(); });
    root.querySelectorAll("[data-run]").forEach((b) => b.addEventListener("click", () => run(+b.dataset.run)));
    $("[data-reset]", root).addEventListener("click", reset);
    resets.push(reset); reset();
  })();

  // ---------- 2. conditional probability ----------
  (function () {
    const root = $("#bayes");
    const prevs = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.3, 0.5];
    const ch = C.chart($("canvas", root), draw);
    const val = (id) => +$(id, root).value;
    let cells, m;
    function update() {
      const prev = prevs[val("#b-prev")], sens = val("#b-sens") / 1000, spec = val("#b-spec") / 1000;
      $("#b-prev-v", root).textContent = pct(prev, prev < 0.01 ? 1 : 0);
      $("#b-sens-v", root).textContent = pct(sens);
      $("#b-spec-v", root).textContent = pct(spec);
      m = P.bayes(prev, sens, spec);
      cells = P.counts({ tp: m.tp, fn: m.fn, fp: m.fp, tn: m.tn }, 1000);
      const sick = cells.tp + cells.fn, pos = cells.tp + cells.fp;
      const two = P.bayes(m.ppv, sens, spec).ppv;
      $(".b-out", root).innerHTML =
        `of 1,000 people, ${sick} ${sick === 1 ? "has" : "have"} it, and ${cells.tp} of them ${cells.tp === 1 ? "tests" : "test"} positive. of the ${num(1000 - sick)} who don't, ${cells.fp} ${cells.fp === 1 ? "tests" : "test"} positive anyway. ` +
        `so a positive result means they have it ${cells.tp} times in ${pos}: <b>P(has it | positive) = ${pct(m.ppv)}</b>` +
        `${pos ? "" : " (no positives at all)"}. a second positive from an independent test of the same accuracy raises it to ${pct(two)}.`;
      ch.redraw();
    }
    function draw(c) {
      if (!cells) return;
      const { x, w } = c, cols = w < 420 ? 25 : 50, rows = 1000 / cols;
      const gap = 2, size = Math.min((w - gap * (cols - 1)) / cols, (c.h - gap * (rows - 1)) / rows), left = (w - (size + gap) * cols + gap) / 2;
      // sick first (caught, then missed), then the false alarms, then everyone else
      const order = [["tp", COL.amber], ["fn", "#7a4a1c"], ["fp", COL.blue], ["tn", "#2c2933"]];
      let k = 0;
      for (const [key, col] of order) {
        x.fillStyle = col;
        for (let j = 0; j < cells[key]; j++, k++) x.fillRect(left + (k % cols) * (size + gap), Math.floor(k / cols) * (size + gap), size, size);
      }
    }
    root.addEventListener("input", update);
    update();
  })();

  // ---------- 3. monte carlo ----------
  (function () {
    const root = $("#mc");
    const sq = C.chart($("canvas.mc-square", root), drawSquare), er = C.chart($("canvas.mc-error", root), drawError);
    let r, f, n, hits, pts, trace;
    const KEEP = 3000;
    function reset() {
      r = gen(3); n = 0; hits = 0; pts = []; trace = [];
      f = P.integrands[$("input[name=mc-f]:checked", root).value];
      sq.redraw(); er.redraw(); text();
    }
    function run(k) {
      for (let j = 0; j < k; j++) {
        const a = r(), b = r(), in_ = b < f.f(a);
        hits += in_; n++;
        pts.push(a, b, in_ ? 1 : 0); if (pts.length > KEEP * 3) pts.splice(0, 3);
        if (n % Math.max(1, Math.floor(n / 60)) === 0) trace.push([n, Math.max(1e-5, Math.abs(hits / n - f.exact))]);
      }
      sq.redraw(); er.redraw(); text();
    }
    function text() {
      const est = n ? hits / n : 0, [lo, hi] = P.interval(hits, n);
      $(".mc-out", root).innerHTML = n
        ? `${num(hits)} of ${num(n)} points fell under the curve: estimate <b>${est.toFixed(5)}</b>, exact ${f.exact.toFixed(5)} (${f.note}). the 95% interval is ${lo.toFixed(4)} to ${hi.toFixed(4)}, which ${f.exact >= lo && f.exact <= hi ? "contains" : "misses"} the exact value.`
        : `the area under ${f.label} on [0, 1] is ${f.exact.toFixed(5)}: ${f.note}. throw points at the unit square and count the share that lands under the curve.`;
    }
    function drawSquare(c) {
      const { x } = c;
      c.axes({ xr: [0, 1], yr: [0, 1] });
      for (let j = 0; j < pts.length; j += 3) { x.fillStyle = pts[j + 2] ? COL.amber : "rgba(185,179,166,.45)"; x.fillRect(c.sx(pts[j]) - 1, c.sy(pts[j + 1]) - 1, 2, 2); }
      const curve = []; for (let k = 0; k <= 100; k++) curve.push([k / 100, f.f(k / 100)]);
      c.line(curve, COL.ink, 1.5);
    }
    function drawError(c) {
      const top = Math.max(1000, n), sd = Math.sqrt(f.exact * (1 - f.exact));
      c.axes({ xr: [1, top], yr: [1e-5, 1], xlog: true, ylog: true, xlabel: "points", ylabel: "|estimate − exact|", yfmt: (v) => "1e" + Math.round(Math.log10(v)) });
      c.line([[1, sd], [top, sd / Math.sqrt(top)]], COL.blue, 1.5, [5, 4]);
      c.line(trace, COL.amber, 1.5);
    }
    root.addEventListener("change", (e) => { if (e.target.name === "mc-f") reset(); });
    root.querySelectorAll("[data-run]").forEach((b) => b.addEventListener("click", () => run(+b.dataset.run)));
    $("[data-reset]", root).addEventListener("click", reset);
    resets.push(reset); reset();
  })();

  // ---------- 4. gambler's ruin ----------
  (function () {
    const root = $("#ruin");
    const ch = C.chart($("canvas", root), draw);
    let r, players, wins, steps, paths, p, i, n;
    const val = (id) => +$(id, root).value;
    function params() {
      p = root.dataset.red ? 18 / 37 : val("#r-p") / 1000; n = val("#r-n");
      const start = $("#r-i", root); start.max = n - 1; if (+start.value > n - 1) start.value = n - 1;
      i = +start.value;
      $("#r-p-v", root).textContent = root.dataset.red ? "18/37" : p.toFixed(3); $("#r-i-v", root).textContent = i; $("#r-n-v", root).textContent = n;
    }
    function reset() { params(); r = gen(4); players = 0; wins = 0; steps = 0; paths = []; ch.redraw(); text(); }
    function run(k) {
      for (let j = 0; j < k; j++) {
        const g = P.play(r, p, i, n, j >= k - 30);
        players++; wins += g.won; steps += g.steps;
        if (g.path) { paths.push(g); if (paths.length > 30) paths.shift(); }
      }
      ch.redraw(); text();
    }
    function text() {
      const theory = P.ruin(p, i, n), d = P.duration(p, i, n), [lo, hi] = P.interval(wins, players);
      $(".r-out", root).innerHTML = `start with ${i}, stop at 0 or ${n}, win each bet with probability ${root.dataset.red ? "18/37" : p.toFixed(3)}. ` +
        `the formula says you reach ${n} with probability <b>${pct(theory, 2)}</b>, after ${d.toFixed(1)} bets on average. ` +
        (players ? `${num(players)} players so far: ${num(wins)} reached ${n} (${pct(wins / players, 2)}; 95% interval ${pct(lo)} to ${pct(hi)}), after ${(steps / players).toFixed(1)} bets on average.` : "");
    }
    function draw(c) {
      const top = Math.max(10, ...paths.map((g) => g.steps));
      c.axes({ xr: [0, top], yr: [0, n], xlabel: "bets", ylabel: "bankroll" });
      c.line([[0, i], [top, i]], COL.dim, 1, [4, 4]);
      for (const g of paths) c.line(g.path.map((v, k) => [k, v]), g.won ? "rgba(87,211,154,.75)" : "rgba(255,122,156,.6)", 1.2);
    }
    $("#r-red", root).addEventListener("click", () => { $("#r-p", root).value = Math.round(18 / 37 * 1000); root.dataset.red = "1"; reset(); });
    root.addEventListener("input", (e) => { if (e.target.id === "r-p") delete root.dataset.red; if (e.target.type === "range") reset(); });
    root.querySelectorAll("[data-run]").forEach((b) => b.addEventListener("click", () => run(+b.dataset.run)));
    $("[data-reset]", root).addEventListener("click", reset);
    resets.push(reset); reset();
  })();
})();
