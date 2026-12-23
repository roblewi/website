/*
 * router.js: what the math router saved, worked out from two tables in the paper
 * (papers/math-router.pdf): the confusion matrix on 472 test problems, and the average output cost
 * of one call to each model.
 *
 * truth t is the first model that solves a problem: 0 is gpt-4.1 mini, 1 is gpt-4.1, 2 is o4-mini,
 * and 3 means none of them did. guess g is what the classifier said. as in the paper, a bigger model
 * is assumed to solve whatever a smaller one can, and a class 3 problem ends with o4-mini.
 *
 * starting at model s, you pay for s if it is big enough, and otherwise for every model from s up to
 * the one that works:
 *
 *   cost(s, t) = c[s]                  if s ≥ t
 *              = c[s] + … + c[t]       if s < t
 *
 * the ladder always starts at 0. a rule is four starting models, one for each guess.
 */
(function (root) {
  "use strict";
  const COUNTS = [      // COUNTS[truth][guess]
    [70, 26, 19, 3],
    [34, 59, 52, 11],
    [9, 12, 62, 15],
    [7, 9, 14, 70],
  ];
  const COST = [0.0006672, 0.003672, 0.0112068];   // dollars a problem
  const LADDER = [0, 0, 0, 0], GUESS = [0, 1, 2, 2];
  const G = [0, 1, 2, 3];

  function cost(c, s, t) {
    const top = Math.min(t, 2);
    if (s >= top) return c[s];
    let sum = 0;
    for (let k = s; k <= top; k++) sum += c[k];
    return sum;
  }
  // the bill for the whole test set under a rule, and for knowing the truth and starting wherever is cheapest
  const total = (c, rule, n = COUNTS) => G.reduce((a, t) => a + G.reduce((b, g) => b + n[t][g] * cost(c, rule[g], t), 0), 0);
  const perfect = (c, n = COUNTS) => G.reduce((a, t) => a + n[t].reduce((x, y) => x + y) * Math.min(...[0, 1, 2].map((s) => cost(c, s, t))), 0);
  // cell by cell, what a rule saves against the ladder (negative: it costs more)
  const saved = (c, rule, n = COUNTS) => G.map((t) => G.map((g) => n[t][g] * (cost(c, 0, t) - cost(c, rule[g], t))));
  // the average cost of each starting model, over the problems that got guess g
  function averages(c, g, n = COUNTS) {
    const all = G.reduce((a, t) => a + n[t][g], 0);
    return [0, 1, 2].map((s) => G.reduce((a, t) => a + n[t][g] * cost(c, s, t), 0) / all);
  }
  const cheapest = (c, n = COUNTS) => G.map((g) => { const a = averages(c, g, n); return a.indexOf(Math.min(...a)); });

  root.RLRouter = { COUNTS, COST, LADDER, GUESS, cost, total, perfect, saved, averages, cheapest };
})(typeof window !== "undefined" ? window : globalThis);
