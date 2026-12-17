// node --test tests/lab.test.mjs: the math behind /probability and /math-router, without a browser.
// formulas are checked against values worked by hand and against long seeded simulations.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const ROOT = process.env.SIM_ROOT ? path.resolve(process.env.SIM_ROOT) : path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ctx = vm.createContext({ Math, Number, Object, Set, Array });
for (const f of ["js/lab/prob.js", "js/lab/router.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
const P = ctx.RLProb, R = ctx.RLRouter;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ""} ${a} vs ${b} (tolerance ${tol})`);

test("the generator is deterministic and roughly uniform", () => {
  const a = P.rng(42), b = P.rng(42), c = P.rng(43);
  const xs = Array.from({ length: 5 }, a), ys = Array.from({ length: 5 }, b);
  assert.deepEqual(xs, ys);
  assert.notDeepEqual(xs, Array.from({ length: 5 }, c));
  const r = P.rng(7), bins = new Array(10).fill(0), N = 200000;
  for (let i = 0; i < N; i++) { const u = r(); assert.ok(u >= 0 && u < 1); bins[Math.floor(u * 10)]++; }
  for (const k of bins) near(k / N, 0.1, 0.004, "bin share");
});

test("the normal cdf", () => {
  near(P.phi(0), 0.5, 1e-7);
  near(P.phi(1.959964), 0.975, 1e-6);
  near(P.phi(-1), 0.158655, 1e-6);
  near(R.phiInv(0.975), 1.959964, 1e-5);
});

test("all three roulette bets lose 1/37 a spin, with the spreads the page quotes", () => {
  const sd = {};
  for (const [k, b] of Object.entries(P.BETS)) {
    const s = P.betStats(b);
    near(s.ev, -1 / 37, 1e-12, k);
    const wins = Array.from({ length: 37 }, (_, n) => b.wins(n)).filter(Boolean).length;
    assert.equal(wins, b.hits, `${k} wins on ${b.hits} pockets`);
    assert.equal(b.wins(0), false, `${k} loses on zero`);
    sd[k] = s.sd;
  }
  near(sd.red, 1.0, 0.01); near(sd.dozen, 1.4, 0.01); near(sd.single, 5.8, 0.05);
  assert.equal(P.REDS.size, 18);
  // a long seeded run lands within four standard errors of the expected value
  const r = P.rng(1), N = 400000;
  for (const b of Object.values(P.BETS)) {
    let t = 0; for (let i = 0; i < N; i++) t += P.payout(b, P.spin(r));
    near(t / N, -1 / 37, 4 * P.betStats(b).sd / Math.sqrt(N), b.name);
  }
});

test("bayes: a rare condition and a good test", () => {
  const m = P.bayes(0.01, 0.9, 0.95);
  near(m.ppv, 0.009 / (0.009 + 0.0495), 1e-12);
  near(m.tp + m.fp + m.fn + m.tn, 1, 1e-12);
  const c = P.counts({ tp: m.tp, fn: m.fn, fp: m.fp, tn: m.tn }, 1000);
  assert.deepEqual({ ...c }, { tp: 9, fn: 1, fp: 50, tn: 940 });
  // rounding never loses or invents a person
  for (const prev of [0.001, 0.002, 0.005, 0.3, 0.5]) for (const s of [0.5, 0.731, 0.999]) {
    const k = P.bayes(prev, s, 1.499 - s);
    const n = P.counts({ tp: k.tp, fn: k.fn, fp: k.fp, tn: k.tn }, 1000);
    assert.equal(n.tp + n.fn + n.fp + n.tn, 1000);
  }
  assert.equal(P.bayes(0, 0.9, 1).ppv, 0);
});

test("monte carlo integrands: exact values, and range inside the unit square", () => {
  for (const [k, f] of Object.entries(P.integrands)) {
    let s = 0; const N = 200000;
    for (let i = 0; i < N; i++) { const y = f.f((i + 0.5) / N); assert.ok(y >= 0 && y <= 1, k); s += y; }
    near(s / N, f.exact, 1e-6, k);              // midpoint rule
    const r = P.rng(5), M = 200000; let hits = 0;
    for (let i = 0; i < M; i++) hits += r() < f.f(r()) ? 1 : 0;
    near(hits / M, f.exact, 4 * Math.sqrt(f.exact * (1 - f.exact) / M), k + " hit-or-miss");
  }
});

test("gambler's ruin: formulas", () => {
  near(P.ruin(0.5, 3, 10), 0.3, 1e-12);
  near(P.duration(0.5, 3, 10), 21, 1e-9);
  near(P.ruin(18 / 37, 10, 20), 1 / (1 + Math.pow(19 / 18, 10)), 1e-12);
  near(P.ruin(18 / 37, 10, 20), 0.368, 0.001);
  assert.equal(P.ruin(0.4, 0, 10), 0); assert.equal(P.ruin(0.4, 10, 10), 1);
  // the duration solves D_i = 1 + p·D_(i+1) + q·D_(i−1) with D_0 = D_n = 0
  for (const p of [0.4, 0.486, 0.5, 0.55]) for (let i = 1; i < 30; i++)
    near(P.duration(p, i, 30), 1 + p * P.duration(p, i + 1, 30) + (1 - p) * P.duration(p, i - 1, 30), 1e-8, `p=${p} i=${i}`);
  // and so does the probability, without the 1
  for (let i = 1; i < 30; i++) near(P.ruin(0.45, i, 30), 0.45 * P.ruin(0.45, i + 1, 30) + 0.55 * P.ruin(0.45, i - 1, 30), 1e-12);
  // near p = ½ the general formula meets the fair one
  near(P.ruin(0.5 + 1e-9, 7, 20), 7 / 20, 1e-6);
});

test("gambler's ruin: simulation agrees with the formula", () => {
  const r = P.rng(11), N = 20000, p = 18 / 37;
  let wins = 0, steps = 0;
  for (let k = 0; k < N; k++) { const g = P.play(r, p, 10, 20, false); wins += g.won; steps += g.steps; }
  const th = P.ruin(p, 10, 20);
  near(wins / N, th, 4 * Math.sqrt(th * (1 - th) / N));
  near(steps / N, P.duration(p, 10, 20), 0.04 * P.duration(p, 10, 20));
  const g = P.play(P.rng(3), 0.5, 5, 10, true);
  assert.equal(g.path.length, g.steps + 1);
  assert.ok(g.path.at(-1) === 0 || g.path.at(-1) === 10);
});

test("router toy model: endpoints and the cost of unnecessary calls", () => {
  const m = { r: 20, e: 0.6, a: 0.85, auc: 0.8 };
  near(Math.SQRT1_2 * R.separation(0.8), R.phiInv(0.8), 1e-9);
  const all = R.at(m, -50), none = R.at(m, 50);      // everything cheap, everything expensive
  near(all.cost, 1 / 20, 1e-9); near(all.accuracy, 0.6, 1e-9);
  near(none.cost, 1, 1e-9); near(none.accuracy, 0.85, 1e-9);
  near(none.wasted, 0.6, 1e-9); near(none.wastedCost, 0.6 * (1 - 1 / 20), 1e-9);
  const o = R.anchors(m).oracle;
  near(o.cost, 0.75 / 20 + 0.25, 1e-12); near(o.accuracy, 0.85, 1e-12);
  // along the curve, cost and accuracy both fall as more problems go to the cheap model
  const f = R.frontier(m);
  for (let i = 1; i < f.length; i++) { assert.ok(f[i].cost <= f[i - 1].cost + 1e-12); assert.ok(f[i].accuracy <= f[i - 1].accuracy + 1e-12); }
  // no threshold beats the perfect router on both
  for (const q of f) assert.ok(q.cost >= o.cost - 1e-9 || q.accuracy <= o.accuracy - 1e-9);
  // savings lost to unnecessary calls plus savings kept add up to what routing everything right to cheap would save
  for (const q of f) near(1 - q.cost + q.wastedCost + (1 - m.e) * (1 - q.p0) * (1 - 1 / m.r), (1 - 1 / m.r), 1e-9);
  // a coin-flip classifier sits on the straight line between the two corners
  const coin = { ...m, auc: 0.5 }, mid = R.at(coin, 0);
  near((mid.accuracy - 0.6) / (0.85 - 0.6), (mid.cost - 1 / 20) / (1 - 1 / 20), 1e-6);
});
