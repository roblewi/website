/*
 * rank.js: the math behind /this-or-that, kept apart from the page so it can be tested in node
 * (tests/rank.test.mjs). no dom, no Math.random.
 *
 * the model is bradley and terry's: every background has a strength θ, and i is picked over j with
 * probability 1 / (1 + e^(θj − θi)). a normal prior with spread S on each θ keeps the answer finite
 * (without it, something that has never lost would have infinite strength) and stands in for "no idea yet".
 *
 *   fit(n, picks)            the most likely θ given the picks, and the covariance around it.
 *                            picks are [winner, loser] or [i, j, 1] for "can't choose", which counts
 *                            as half a win each
 *   next(f, last, r)         which two to show: the pair whose answer is hardest to call and would
 *                            settle the most, leaning toward the top of the table, never repeating
 *                            anything from the round before if there's a choice
 *   top(f, r, draws)         the chance that each one is really the favorite, by drawing whole
 *                            tables from the fit and counting who comes first
 */
(function (root) {
  "use strict";
  const S = 1.5;
  const win = (d) => 1 / (1 + Math.exp(-d));

  // lower-triangular L with A = L·Lᵀ (A symmetric, positive definite)
  function cholesky(A) {
    const n = A.length, L = A.map(() => new Array(n).fill(0));
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
      let s = A[i][j];
      for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
      L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j];
    }
    return L;
  }
  function inverse(A) {
    const n = A.length, L = cholesky(A), out = A.map(() => new Array(n));
    for (let c = 0; c < n; c++) {
      const y = new Array(n).fill(0);
      for (let i = 0; i < n; i++) { let s = i === c ? 1 : 0; for (let k = 0; k < i; k++) s -= L[i][k] * y[k]; y[i] = s / L[i][i]; }
      for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < n; k++) s -= L[k][i] * y[k]; y[i] = s / L[i][i]; }
      for (let i = 0; i < n; i++) out[i][c] = y[i];
    }
    return out;
  }

  // newton's method on the log posterior. it is strictly concave, so there is one peak; the step is
  // halved whenever a full one would overshoot it
  function fit(n, picks) {
    let t = new Array(n).fill(0), H;
    const logp = (v) => {
      let s = 0;
      for (const x of v) s -= x * x / (2 * S * S);
      for (const [i, j, tie] of picks) { const d = v[i] - v[j]; s += tie ? (Math.log(win(d)) + Math.log(win(-d))) / 2 : Math.log(win(d)); }
      return s;
    };
    const slope = (v) => {
      const g = v.map((x) => -x / (S * S));
      H = v.map((_, i) => v.map((_, j) => (i === j ? 1 / (S * S) : 0)));
      for (const [i, j, tie] of picks) {
        const p = win(v[i] - v[j]), e = (tie ? 0.5 : 1) - p, w = p * (1 - p);
        g[i] += e; g[j] -= e; H[i][i] += w; H[j][j] += w; H[i][j] -= w; H[j][i] -= w;
      }
      return g;
    };
    let cov, at = logp(t);
    for (let it = 0; it < 50; it++) {
      const g = slope(t); cov = inverse(H);
      const step = cov.map((row) => row.reduce((s, c, k) => s + c * g[k], 0));
      if (Math.max(...step.map(Math.abs)) < 1e-9) break;
      let a = 1, v, l;
      do { v = t.map((x, i) => x + a * step[i]); l = logp(v); a /= 2; } while (l < at && a > 1e-6);
      t = v; at = l;
    }
    return { theta: t, cov, sd: cov.map((row, i) => Math.sqrt(row[i])) };
  }

  const LEAN = 0.35;                                  // how strongly the choice of pair leans to the top (0: not at all)
  function next(f, last, r) {
    const n = f.theta.length, hi = Math.max(...f.theta), old = new Set(last || []);
    let best = null, bs = -1;
    for (const fresh of [true, false]) {
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        if (fresh ? old.has(i) || old.has(j) : old.has(i) && old.has(j)) continue;
        const p = win(f.theta[i] - f.theta[j]), v = f.cov[i][i] + f.cov[j][j] - 2 * f.cov[i][j];
        const s = p * (1 - p) * v * Math.exp(LEAN * (f.theta[i] + f.theta[j] - 2 * hi)) * (1 + 0.02 * r());
        if (s > bs) { bs = s; best = [i, j]; }
      }
      if (best) break;
    }
    if (!best) best = [0, 1];
    return r() < 0.5 ? best : [best[1], best[0]];     // which side a background lands on is a coin flip
  }

  function top(f, r, draws) {
    const n = f.theta.length, L = cholesky(f.cov), c = new Array(n).fill(0), z = new Array(n);
    for (let d = 0; d < draws; d++) {
      for (let i = 0; i < n; i++) z[i] = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
      let w = 0, bv = -Infinity;
      for (let i = 0; i < n; i++) { let v = f.theta[i]; for (let k = 0; k <= i; k++) v += L[i][k] * z[k]; if (v > bv) { bv = v; w = i; } }
      c[w]++;
    }
    return c.map((k) => k / draws);
  }

  root.RLRank = { S, win, fit, next, top, cholesky, inverse };
})(typeof window === "undefined" ? globalThis : window);
