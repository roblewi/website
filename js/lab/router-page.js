/*
 * router-page.js: the table and bars on /math-router. the numbers and the arithmetic are in router.js.
 */
(function () {
  "use strict";
  const M = window.RLRouter, root = document.getElementById("money");
  if (!M || !root) return;
  const $ = (s) => root.querySelector(s);
  const NAMES = ["4.1 mini", "4.1", "o4-mini"];
  const usd = (v) => "$" + v.toFixed(2);
  const pct = (v) => (Math.abs(v) < 0.01 ? (v * 100).toFixed(2) : (v * 100).toFixed(1)) + "%";
  const cells = [...root.querySelectorAll("tbody td")], starts = [...root.querySelectorAll("tfoot td")];
  const cents = (v) => (Math.abs(v) < 0.0005 ? "0¢" : (v > 0 ? "+" : "−") + Math.abs(v * 100).toFixed(1) + "¢");

  function update() {
    const k = +$("#mr-price").value / 100, c = [M.COST[0], M.COST[1], M.COST[2] * k];
    const rule = $("input[name=mr-rule]:checked").value === "guess" ? M.GUESS : M.cheapest(c);
    const by = M.saved(c, rule), flat = by.flat();
    cells.forEach((td, i) => {
      const v = flat[i], a = Math.min(0.62, Math.sqrt(Math.abs(v) / 0.36) * 0.62);
      td.style.background = Math.abs(v) < 0.0005 ? "" : v > 0 ? `rgba(38,140,96,${a})` : `rgba(190,52,92,${a})`;
      td.querySelector("span").textContent = cents(v);
    });
    starts.forEach((td, g) => { td.textContent = NAMES[rule[g]]; });
    const won = flat.reduce((a, v) => a + Math.max(0, v), 0), lost = -flat.reduce((a, v) => a + Math.min(0, v), 0);
    const ladder = M.total(c, M.LADDER), mine = M.total(c, rule), best = M.perfect(c);
    for (const [id, v] of [["ladder", ladder], ["router", mine], ["perfect", best]]) {
      $(`#mr-${id} i`).style.width = (100 * v / Math.max(ladder, mine)) + "%";
      $(`#mr-${id} b`).textContent = usd(v);
    }
    $("#mr-price-v").textContent = (k * M.COST[2] * 100).toFixed(2) + "¢";
    const net = won - lost;
    $("#mr-out").innerHTML = `good guesses save ${usd(won)} and bad ones cost ${usd(lost)}, so the router ` +
      (Math.abs(net) < 0.00005 ? "breaks even." : `${net > 0 ? "saves" : "loses"} <b>${pct(Math.abs(net) / ladder)}</b>. `) +
      `perfect guesses would save ${pct((ladder - best) / ladder)}.`;
  }
  root.addEventListener("input", update);
  root.hidden = false;
  update();
})();
