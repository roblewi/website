/*
 * router.js: a toy model of routing problems between a cheap model and an expensive one, for the
 * math router page. it is not fitted to anything: every number comes from the sliders.
 *
 * the model. a share e of problems is solved by the cheap model; the expensive model solves a
 * share a ≥ e, including every problem the cheap one solves. a classifier gives each problem a
 * score: normal with mean d for problems the cheap model solves and mean 0 for the rest, standard
 * deviation 1 for both, so its auc is Φ(d/√2). a problem scoring above the threshold t goes to the
 * cheap model, the rest to the expensive one, which costs r times as much.
 *
 *   p1 = P(score > t | cheap solves it) = 1 − Φ(t − d)
 *   p0 = P(score > t | it doesn't)      = 1 − Φ(t)
 *   cost (as a share of always calling the expensive model)
 *        = [e·p1 + (1 − e)·p0] / r + e·(1 − p1) + (1 − e)·(1 − p0)
 *   accuracy = e + (a − e)·(1 − p0)
 *
 * the term e·(1 − p1) is the unnecessary calls: problems the cheap model would have solved, paid
 * for at the expensive price. each one gives back (1 − 1/r) of a unit of savings.
 */
(function (root) {
  "use strict";
  const P = root.RLProb;
  const phi = P.phi;

  // Φ⁻¹ by bisection: slow next to a rational approximation, but this runs a few times per slider move
  function phiInv(u) {
    let lo = -10, hi = 10;
    for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (phi(m) < u) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  const separation = (auc) => Math.SQRT2 * phiInv(auc);

  function at(m, t) {
    const d = separation(m.auc);
    const p1 = 1 - phi(t - d), p0 = 1 - phi(t);
    const cheapShare = m.e * p1 + (1 - m.e) * p0;
    const cost = cheapShare / m.r + (1 - cheapShare);
    const accuracy = m.e + (m.a - m.e) * (1 - p0);
    const wasted = m.e * (1 - p1);                    // unnecessary expensive calls, share of all problems
    return { t, p1, p0, cheapShare, cost, accuracy, wasted, wastedCost: wasted * (1 - 1 / m.r), missed: (m.a - m.e) * p0 };
  }

  // the corners and the ideal router
  function anchors(m) {
    return {
      cheap: { cost: 1 / m.r, accuracy: m.e },
      expensive: { cost: 1, accuracy: m.a },
      // knows the answer: cheap model whenever it's right, or when neither model is
      oracle: { cost: (m.e + 1 - m.a) / m.r + (m.a - m.e), accuracy: m.a },
    };
  }

  // the whole tradeoff curve, from "everything expensive" to "everything cheap"
  function frontier(m, steps = 160) {
    const d = separation(m.auc), lo = Math.min(0, d) - 5, hi = Math.max(0, d) + 5, out = [];
    for (let k = 0; k <= steps; k++) out.push(at(m, hi - (hi - lo) * k / steps));
    return out;
  }

  root.RLRouter = { phiInv, separation, at, anchors, frontier };
})(typeof window !== "undefined" ? window : globalThis);
