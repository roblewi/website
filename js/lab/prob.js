/*
 * prob.js: the math behind /probability, kept apart from the page so it can be tested in node
 * (tests/prob.test.mjs). no dom, no Math.random: every simulation takes a seeded generator, so a
 * run can be repeated from its seed.
 *
 *   rng(seed)            mulberry32, a small 32-bit generator. fine for pictures, not for crypto
 *   phi(x)               the standard normal cdf (abramowitz & stegun 7.1.26, error under 1.5e-7)
 *   wheel                single-zero roulette: three bets with the same expected value, -1/37,
 *                        and very different spreads
 *   bayes(...)           a screening test, as a posterior and as counts out of 1,000
 *   integrands           three integrals on [0, 1] with known values, for hit-or-miss monte carlo
 *   ruin(p, i, n)        probability of reaching n before 0 from i, betting one unit at a time
 *   duration(p, i, n)    expected number of bets until one or the other
 */
(function (root) {
  "use strict";

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function erf(x) {
    const s = x < 0 ? -1 : 1; x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return s * y;
  }
  const phi = (x) => 0.5 * (1 + erf(x / Math.SQRT2));

  // ---------- expected value: one chip on a single-zero wheel ----------
  // a bet wins on `hits` of the 37 pockets and pays `pays` to 1; otherwise the chip is lost
  const BETS = {
    red: { name: "red", hits: 18, pays: 1, wins: (n) => REDS.has(n) },
    dozen: { name: "first dozen", hits: 12, pays: 2, wins: (n) => n >= 1 && n <= 12 },
    single: { name: "17 straight up", hits: 1, pays: 35, wins: (n) => n === 17 },
  };
  const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  function betStats(b) {
    const p = b.hits / 37, ev = p * b.pays - (1 - p);
    const ex2 = p * b.pays * b.pays + (1 - p);
    return { p, ev, sd: Math.sqrt(ex2 - ev * ev) };
  }
  const spin = (r) => Math.floor(r() * 37);              // 0..36
  const payout = (b, pocket) => (b.wins(pocket) ? b.pays : -1);

  // ---------- conditional probability: a screening test ----------
  // prevalence, sensitivity (p of positive if sick), specificity (p of negative if well)
  function bayes(prev, sens, spec) {
    const tp = prev * sens, fp = (1 - prev) * (1 - spec);
    const fn = prev * (1 - sens), tn = (1 - prev) * spec;
    return { tp, fp, fn, tn, ppv: tp + fp > 0 ? tp / (tp + fp) : 0, npv: tn + fn > 0 ? tn / (tn + fn) : 0 };
  }
  // the same four cells as whole people out of `total`, rounded so they still add up
  // (largest remainder: floor everything, then hand the leftovers to the biggest fractions)
  function counts(cells, total) {
    const keys = Object.keys(cells), raw = keys.map((k) => cells[k] * total);
    const out = raw.map(Math.floor);
    let left = total - out.reduce((a, b) => a + b, 0);
    const order = keys.map((k, i) => i).sort((a, b) => (raw[b] - out[b]) - (raw[a] - out[a]) || a - b);
    for (let j = 0; left > 0; j = (j + 1) % order.length, left--) out[order[j]]++;
    return Object.fromEntries(keys.map((k, i) => [k, out[i]]));
  }

  // ---------- monte carlo: hit-or-miss on the unit square ----------
  // every f maps [0, 1] into [0, 1], so the area under it is the chance a random point lands below
  const integrands = {
    circle: { label: "√(1 − x²)", f: (x) => Math.sqrt(1 - x * x), exact: Math.PI / 4, note: "a quarter circle: π/4" },
    gauss: { label: "e^(−x²)", f: (x) => Math.exp(-x * x), exact: 0.7468241328124270, note: "(√π/2)·erf(1), with no elementary antiderivative" },
    sine: { label: "sin(πx)", f: (x) => Math.sin(Math.PI * x), exact: 2 / Math.PI, note: "2/π" },
  };

  // ---------- gambler's ruin ----------
  // win one unit with probability p, lose one otherwise, from i until 0 or n
  function ruin(p, i, n) {
    if (i <= 0) return 0;
    if (i >= n) return 1;
    if (Math.abs(p - 0.5) < 1e-12) return i / n;
    const r = (1 - p) / p;
    return (1 - Math.pow(r, i)) / (1 - Math.pow(r, n));
  }
  function duration(p, i, n) {
    if (i <= 0 || i >= n) return 0;
    if (Math.abs(p - 0.5) < 1e-12) return i * (n - i);
    const q = 1 - p;
    return i / (q - p) - (n / (q - p)) * ruin(p, i, n);
  }
  // one player's night: returns { won, steps, path } (path kept only if asked, for drawing)
  function play(r, p, i, n, keepPath, cap = 1e7) {
    let b = i, steps = 0;
    const path = keepPath ? [b] : null;
    while (b > 0 && b < n && steps < cap) {
      b += r() < p ? 1 : -1; steps++;
      if (path) path.push(b);
    }
    return { won: b >= n, steps, path };
  }

  // a normal-approximation interval for a proportion, used to say whether a tally is surprising
  function interval(hits, trials, z = 1.96) {
    if (!trials) return [0, 1];
    const p = hits / trials, h = z * Math.sqrt(p * (1 - p) / trials);
    return [Math.max(0, p - h), Math.min(1, p + h)];
  }

  root.RLProb = { rng, phi, erf, BETS, REDS, betStats, spin, payout, bayes, counts, integrands, ruin, duration, play, interval };
})(typeof window !== "undefined" ? window : globalThis);
