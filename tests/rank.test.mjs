// node --test tests/rank.test.mjs: the ranking behind /this-or-that, then the page itself.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { start, open, bg, settle } from "./helpers.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ctx = vm.createContext({ Math, Number, Object, Set, Array });
for (const f of ["js/lab/prob.js", "js/lab/rank.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
const P = ctx.RLProb, R = ctx.RLRank;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ""} ${a} vs ${b} (tolerance ${tol})`);

test("no picks: every strength is zero with the prior's spread, and everyone is equally likely to be the favorite", () => {
  const f = R.fit(5, []);
  for (let i = 0; i < 5; i++) { near(f.theta[i], 0, 1e-12); near(f.sd[i], R.S, 1e-9); }
  for (const p of R.top(f, P.rng(1), 40000)) near(p, 0.2, 0.01);
});

test("one pick: the peak solves θ/S² = 1 − win(2θ), worked by bisection", () => {
  let lo = 0, hi = 5; for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (m / (R.S * R.S) < 1 - R.win(2 * m)) lo = m; else hi = m; }
  const f = R.fit(3, [[0, 1]]);
  near(f.theta[0], lo, 1e-8); near(f.theta[1], -lo, 1e-8); near(f.theta[2], 0, 1e-12);
});

test("the fit is a peak, whatever the picks: the slope is zero there and the covariance inverts the curvature", () => {
  const r = P.rng(3), n = 9, picks = [];
  for (let k = 0; k < 60; k++) { const i = Math.floor(r() * n); let j = Math.floor(r() * (n - 1)); if (j >= i) j++; picks.push(r() < 0.15 ? [i, j, 1] : [i, j]); }
  const f = R.fit(n, picks), t = f.theta, g = t.map((x) => -x / (R.S * R.S)), H = t.map((_, i) => t.map((_, j) => (i === j ? 1 / (R.S * R.S) : 0)));
  for (const [i, j, tie] of picks) {
    const p = R.win(t[i] - t[j]), e = (tie ? 0.5 : 1) - p, w = p * (1 - p);
    g[i] += e; g[j] -= e; H[i][i] += w; H[j][j] += w; H[i][j] -= w; H[j][i] -= w;
  }
  g.forEach((v) => near(v, 0, 1e-8, "slope"));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) near(H[i].reduce((s, h, k) => s + h * f.cov[k][j], 0), i === j ? 1 : 0, 1e-6, "H·cov");
  // a landslide doesn't run off to infinity
  const l = R.fit(4, Array.from({ length: 300 }, () => [0, 1])); assert.ok(l.theta.every(Number.isFinite) && l.theta[0] < 10);
});

test("the chance of being the favorite, for two, matches the normal cdf", () => {
  const f = R.fit(2, [[0, 1], [0, 1], [1, 0]]), v = f.cov[0][0] + f.cov[1][1] - 2 * f.cov[0][1];
  near(R.top(f, P.rng(8), 60000)[0], P.phi((f.theta[0] - f.theta[1]) / Math.sqrt(v)), 0.008);
});

test("pairs: never a repeat from the last round, and everything turns up by 32 picks", () => {
  for (let s = 0; s < 8; s++) {
    const r = P.rng(s), n = 27, th = Array.from({ length: n }, () => 3 * r()), picks = [], seen = new Set();
    let last = [];
    for (let k = 0; k < 32; k++) {
      const q = R.next(R.fit(n, picks), last, r);
      assert.ok(q[0] !== q[1] && !last.includes(q[0]) && !last.includes(q[1]));
      q.forEach((i) => seen.add(i)); last = q; picks.push(r() < R.win(th[q[0]] - th[q[1]]) ? [...q] : [q[1], q[0]]);
    }
    assert.equal(seen.size, n, `seed ${s}`);
  }
  assert.equal(new Set(R.next(R.fit(3, []), [0, 1], P.rng(1))).size, 2);   // too few to avoid it: still a pair
});

let env;
before(async () => { env = await start(); });
after(async () => { await env.stop(); });
const picks = (t) => t.page.evaluate(() => JSON.parse(localStorage.getItem("rl-picks") || "[]"));

test("the page: picking, ties, undo, arrows, the table, stars, and starting over", async () => {
  const t = await open(env, "/this-or-that?bg=numerals", { reducedMotion: "reduce" }), $ = (s) => t.page.locator(s);
  const pair = () => $(".tt-pick span").allTextContents();
  assert.equal(await $("#tt-table").isVisible(), false);
  let [a, b] = await pair();
  await $(".tt-pick").nth(1).click();
  assert.deepEqual(await picks(t), [[b, a]]);
  await $("#tt-undo").click();
  assert.deepEqual(await picks(t), []);
  assert.deepEqual((await pair()).sort(), [a, b].sort(), "undo brings the same two back");
  [a, b] = await pair(); await $("#tt-tie").click();
  assert.deepEqual(await picks(t), [[a, b, 1]]);
  [a, b] = await pair(); await t.page.keyboard.press("ArrowLeft");
  assert.deepEqual((await picks(t))[1], [a, b]);
  // someone who loves zeta, then goes down the alphabet
  for (let k = 0; k < 70; k++) {
    const [x, y] = await pair();
    await t.page.keyboard.press(x === "zeta" || (y !== "zeta" && x < y) ? "ArrowLeft" : "ArrowRight");
  }
  const rows = await $("#tt-rows .tt-go span").allTextContents(), all = await t.page.evaluate(() => RLModes.length);
  assert.equal(rows.length, all); assert.ok(rows.indexOf("zeta") < 3, `zeta never lost after the first two rounds, but came ${rows.indexOf("zeta") + 1}`);
  // the table is the fit of what's stored, in order
  const names = await t.page.evaluate(() => RLRegistry.filter((e) => !e.preview && RLModes.includes(e.name)).map((e) => e.name));
  const f = R.fit(names.length, (await picks(t)).map(([x, y, tie]) => [names.indexOf(x), names.indexOf(y), tie]));
  assert.deepEqual(rows, names.map((n, i) => i).sort((x, y) => f.theta[y] - f.theta[x]).map((i) => names[i]));
  assert.match(await $("#tt-say").textContent(), /^(your favorite is|too close)/);
  await $("#tt-fav").click();
  assert.deepEqual(await t.page.evaluate(() => JSON.parse(localStorage.getItem("rl-fav"))), rows.slice(0, 5));
  await $('#tt-rows .tt-go[data-bg="zeta"]').click(); await settle(t.page, 800);
  assert.equal(await bg(t.page), "zeta");
  await t.page.reload(); await settle(t.page);
  assert.equal((await picks(t)).length, 72); assert.deepEqual(await $("#tt-rows .tt-go span").allTextContents(), rows, "the same table after a reload");
  await $("#tt-reset").click();
  assert.deepEqual(await picks(t), []); assert.equal(await $("#tt-table").isVisible(), false);
  assert.deepEqual(t.errors, []);
  await t.close();
});

test("the page survives stored nonsense", async () => {
  for (const v of ["null", "{", '[1,["zeta"],["zeta","zeta"],["nope","zeta"],["zeta","flap"]]']) {
    const t = await open(env, "/this-or-that", { init: `localStorage.setItem("rl-picks", ${JSON.stringify(v)})` });
    assert.equal(await t.page.locator(".tt-pick").count(), 2, v);
    assert.deepEqual(t.errors, [], v);
    await t.close();
  }
});
