/*
 * this-or-that.js: the page for /this-or-that. two background thumbnails at a time, pick one; the
 * math that ranks them is in rank.js. picks are kept in localStorage ("rl-picks", by name, so the
 * list survives backgrounds coming and going) and never leave the browser.
 */
(function () {
  "use strict";
  const R = window.RLRank, P = window.RLProb, $ = (id) => document.getElementById(id), box = $("tt");
  if (!box || !R || !P || !window.RLModes) return;
  // the public backgrounds, in picker order
  const names = (window.RLRegistry || []).filter((e) => !e.preview && window.RLModes.includes(e.name)).map((e) => e.name);
  if (names.length < 3) return;
  const idx = new Map(names.map((n, i) => [n, i]));

  let log = [];                                       // [winner, loser] or [a, b, 1] for a tie, by name
  try {
    log = JSON.parse(RLStore.get("rl-picks") || "[]").filter((p) => Array.isArray(p) && idx.has(p[0]) && idx.has(p[1]) && p[0] !== p[1])
      .slice(-1000).map((p) => (p[2] ? [p[0], p[1], 1] : [p[0], p[1]]));
  } catch (e) { log = []; }
  const save = () => RLStore.set("rl-picks", JSON.stringify(log));
  const r = P.rng(Math.floor(Math.random() * 4294967296));
  let f, pair;

  const chance = (p) => (p >= 0.995 ? ">99%" : p < 0.005 ? "<1%" : Math.round(p * 100) + "%");
  const list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + (a.length > 2 ? "," : "") + " or " + a[a.length - 1]);

  function draw() {
    $("tt-pair").innerHTML = pair.map((i) =>
      `<button type="button" class="tt-pick" data-i="${i}"><img src="img/bg/${names[i]}.webp" alt="" width="320" height="200"><span>${names[i]}</span></button>`).join("");
  }
  function choose() {
    const was = log.length ? log[log.length - 1].slice(0, 2).map((n) => idx.get(n)) : [];
    pair = R.next(f, was, r); draw();
  }
  function table() {
    const met = new Set(log.flatMap((p) => p.slice(0, 2))), left = names.length - met.size;
    $("tt-n").textContent = log.length ? `${log.length} ${log.length === 1 ? "pick" : "picks"}${left ? `, ${left} still to turn up` : ""}` : "";
    $("tt-undo").hidden = !log.length;
    $("tt-table").hidden = left > 0;
    if (left) return;
    const p = R.top(f, P.rng(log.length), 4000);      // same picks, same numbers
    const by = names.map((n, i) => i).sort((a, b) => f.theta[b] - f.theta[a]);
    const lo = Math.min(...by.map((i) => f.theta[i] - f.sd[i])), hi = Math.max(...by.map((i) => f.theta[i] + f.sd[i])), at = (v) => ((v - lo) / (hi - lo) * 100).toFixed(1) + "%";
    const lead = by.slice().sort((a, b) => p[b] - p[a]);
    if (p[lead[0]] >= 0.5) $("tt-say").textContent = `your favorite is ${names[lead[0]]}, ${p[lead[0]] >= 0.9 ? "almost certainly" : "probably"} (${chance(p[lead[0]])}).`;
    else { let k = 0, s = 0; while (k < 4 && s < 0.5) s += p[lead[k++]]; $("tt-say").textContent = s >= 0.5 ? `your favorite is ${list(lead.slice(0, k).map((i) => names[i]))}. too close to say which.` : "too close to call."; }
    $("tt-rows").innerHTML = by.map((i) =>
      `<li><button type="button" class="tt-go" data-bg="${names[i]}"><img src="img/bg/${names[i]}.webp" alt="" loading="lazy" width="64" height="40"><span>${names[i]}</span></button>` +
      `<span class="tt-bar" aria-hidden="true"><i style="left:${at(f.theta[i] - f.sd[i])};right:calc(100% - ${at(f.theta[i] + f.sd[i])})"></i><b style="left:${at(f.theta[i])}"></b></span>` +
      `<span class="tt-p">${chance(p[i])}</span></li>`).join("");
  }
  function refresh() { f = R.fit(names.length, log.map(([a, b, t]) => [idx.get(a), idx.get(b), t])); choose(); table(); }

  function pick(side, tie) {                          // side: 0 left, 1 right
    const w = names[pair[side]], l = names[pair[1 - side]], k = document.activeElement && document.activeElement.closest(".tt-pick");
    const at = k ? [...$("tt-pair").children].indexOf(k) : -1;
    log.push(tie ? [w, l, 1] : [w, l]); save(); refresh();
    if (at >= 0) $("tt-pair").children[at].focus({ preventScroll: true });   // the buttons are new; keep a keyboard where it was
  }
  $("tt-pair").addEventListener("click", (e) => { const b = e.target.closest(".tt-pick"); if (b) pick(+b.dataset.i === pair[0] ? 0 : 1); });
  $("tt-tie").addEventListener("click", () => pick(0, true));
  $("tt-undo").addEventListener("click", () => {      // back to the pair that was just answered
    const p = log.pop(); if (!p) return;
    save(); refresh();
    pair = [idx.get(p[0]), idx.get(p[1])];
    if (r() < 0.5) pair.reverse();
    draw();
  });
  document.addEventListener("keydown", (e) => {
    if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (e.target.closest && e.target.closest("input,textarea,select,#picker")) return;
    if (document.documentElement.classList.contains("exploring")) return;
    e.preventDefault(); pick(e.key === "ArrowLeft" ? 0 : 1);
  });
  $("tt-rows").addEventListener("click", (e) => { const b = e.target.closest(".tt-go"); if (b) window.RLSetBg(b.dataset.bg); });
  $("tt-fav").addEventListener("click", () => {
    const five = names.map((n, i) => i).sort((a, b) => f.theta[b] - f.theta[a]).slice(0, 5).map((i) => names[i]);
    if (window.RLPicker) window.RLPicker.star(five);
    $("tt-fav").textContent = "starred";
    setTimeout(() => { $("tt-fav").textContent = "star the top five"; }, 1600);
  });
  $("tt-reset").addEventListener("click", () => { log = []; save(); refresh(); $("tt-pair").scrollIntoView({ block: "nearest" }); });

  box.hidden = false; refresh();
})();
