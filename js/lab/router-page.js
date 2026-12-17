/*
 * router-page.js: the toy cost/accuracy chart on /math-router. the model is in router.js; the
 * numbers are whatever the sliders say. nothing here comes from the project's data.
 */
(function () {
  "use strict";
  const M = window.RLRouter, C = window.RLChart;
  if (!M || !C) return;
  const root = document.getElementById("tradeoff");
  if (!root) return;
  const $ = (s) => root.querySelector(s);
  const COL = C.COL;
  const pct = (v) => (v * 100).toFixed(1) + "%";
  let m, pick, curve, marks;

  // r runs on a log scale from 1.5 to 200
  const ratio = (v) => 1.5 * Math.pow(200 / 1.5, v / 100);
  function update(e) {
    const eIn = $("#m-e"), aIn = $("#m-a");
    // the expensive model solves everything the cheap one does, so a can't go below e
    if (+aIn.value < +eIn.value) { if (e && e.target === aIn) eIn.value = aIn.value; else aIn.value = eIn.value; }
    m = { r: ratio(+$("#m-r").value), e: +eIn.value / 100, a: +aIn.value / 100, auc: +$("#m-auc").value / 1000 };
    const d = M.separation(m.auc), t = -3 + (d + 6) * (1 - +$("#m-t").value / 1000);
    curve = M.frontier(m); marks = M.anchors(m); pick = M.at(m, t);
    $("#m-r-v").textContent = (m.r < 10 ? m.r.toFixed(1) : Math.round(m.r)) + "×";
    $("#m-e-v").textContent = pct(m.e).replace(".0%", "%");
    $("#m-a-v").textContent = pct(m.a).replace(".0%", "%");
    $("#m-auc-v").textContent = m.auc.toFixed(3);
    $("#m-t-v").textContent = `${pct(pick.cheapShare)} to cheap`;
    const saved = 1 - pick.cost, ideal = 1 - marks.oracle.cost;
    $(".m-out").innerHTML =
      `at this threshold the router sends ${pct(pick.cheapShare)} of problems to the cheap model. it costs <b>${pct(pick.cost)}</b> of always calling the expensive model, at <b>${pct(pick.accuracy)}</b> accuracy (the expensive model alone: ${pct(m.a)}). ` +
      `${pct(pick.wasted)} of all problems are unnecessary expensive calls, which alone cost ${pct(pick.wastedCost)} of the expensive bill. ` +
      `a perfect router would save ${pct(ideal)} of the bill. this one saves ${pct(Math.max(0, saved))}, so it keeps ${ideal > 0 ? pct(Math.max(0, saved) / ideal) : "none"} of the possible savings.`;
    ch.redraw();
  }
  const ch = C.chart(root.querySelector("canvas"), (c) => {
    if (!curve) return;
    const lo = Math.max(0, Math.min(m.e, ...curve.map((q) => q.accuracy)) - 0.05);
    c.axes({ xr: [0, 1], yr: [lo, Math.min(1.02, m.a + 0.09)], xlabel: "cost, share of always-expensive", ylabel: "accuracy", xfmt: (v) => Math.round(v * 100) + "%", yfmt: (v) => Math.round(v * 100) + "%" });
    c.line(curve.map((q) => [q.cost, q.accuracy]), COL.amber, 2);
    c.dot(marks.cheap.cost, marks.cheap.accuracy, COL.blue, 4, "always cheap");
    c.dot(marks.expensive.cost, marks.expensive.accuracy, COL.blue, 4, "always expensive", "right");
    c.dot(marks.oracle.cost, marks.oracle.accuracy, COL.green, 4, "perfect", "above");
    c.dot(pick.cost, pick.accuracy, COL.ink, 5);
  });
  root.addEventListener("input", update);
  update();
})();
