// on-demand scene loading: what a page fetches, and what happens when fetching goes wrong
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { start, open, bg, settle, sceneDrawn } from "./helpers.mjs";

let env;
before(async () => { env = await start(); });
after(async () => { await env.stop(); });

const sceneFiles = (urls) => urls.filter((u) => /\/js\/scenes\/(?!registry)[a-z0-9-]+\.js/.test(u)).map((u) => u.match(/scenes\/([a-z0-9-]+)\.js/)[1]);

test("a page fetches only the scene it shows; the picker fetches thumbnails, not scenes", async () => {
  const t = await open(env);
  const urls = []; t.page.on("request", (r) => urls.push(r.url()));
  await t.page.goto(env.base + "/?bg=flap"); await t.page.waitForLoadState("load"); await settle(t.page, 800);
  assert.deepEqual(sceneFiles(urls).sort(), ["attractor", "tex"], "flap needs only attractor.js (always on) and, after load, tex.js");
  urls.length = 0;
  await t.page.click("#bg-toggle"); await settle(t.page, 800);
  assert.deepEqual(sceneFiles(urls), [], "opening the picker fetched scene code");
  assert.ok(urls.some((u) => /img\/bg\/.+\.webp/.test(u)), "thumbnails should load");
  await t.page.click('#picker .pk-go[data-bg="fourier"]'); await settle(t.page, 800);
  assert.deepEqual(sceneFiles(urls).sort(), ["fourier", "glyphs"]);
  assert.equal(await bg(t.page), "fourier");
  assert.deepEqual(t.errors, []);
  await t.close();
});

test("a deep link loads its scene straight away, previews included", async () => {
  for (const n of ["squares", "palimpsest", "palimpsest-b", "earth"]) {
    const t = await open(env, "/projects?bg=" + n);
    await t.page.waitForFunction((x) => document.documentElement.dataset.bg === x, n, { timeout: 5000 });
    await settle(t.page, 500);
    assert.ok(await sceneDrawn(t.page), n + " drew nothing");
    assert.deepEqual(t.errors, [], n);
    await t.close();
  }
});

test("a scene that fails to load falls back to flap, and can be tried again", async () => {
  const t = await open(env);
  let block = true;
  await t.ctx.route(/\/js\/scenes\/zeta\.js/, (r) => (block ? r.abort() : r.continue()));
  await t.page.goto(env.base + "/?bg=flap"); await settle(t.page, 500);
  await t.page.evaluate(() => window.RLSetBg("zeta")); await settle(t.page, 800);
  assert.equal(await bg(t.page), "flap");
  assert.equal(await t.page.textContent("#bg-toggle"), "bg: flap");
  block = false;
  await t.page.evaluate(() => window.RLSetBg("zeta")); await settle(t.page, 800);
  assert.equal(await bg(t.page), "zeta");
  await t.close();
});

test("switching faster than scenes load ends on the last one asked for", async () => {
  const t = await open(env);
  await t.ctx.route(/\/js\/scenes\/(penrose|ulam|dragon)\.js/, async (r) => { await new Promise((ok) => setTimeout(ok, 400)); r.continue(); });
  await t.page.goto(env.base + "/?bg=flap"); await settle(t.page, 500);
  for (const n of ["penrose", "ulam", "dragon", "eigen"]) await t.page.evaluate((x) => window.RLSetBg(x), n);
  await settle(t.page, 1500);
  assert.equal(await bg(t.page), "eigen");
  assert.equal(await t.page.textContent("#bg-toggle"), "bg: eigen");
  assert.equal(await t.page.evaluate(() => localStorage.getItem("glitch-bg")), "eigen");
  assert.deepEqual(t.errors, []);
  await t.close();
});

test("a still scene's delayed redraw doesn't paint over the next scene", async () => {
  const t = await open(env, "/?bg=zeta", { reducedMotion: "reduce" });
  await settle(t.page, 600);
  await t.page.evaluate(() => window.RLSetBg("flap"));   // zeta.still() queued a redraw 300ms out
  await t.page.evaluate(() => window.RLSetBg("zeta"));
  await t.page.evaluate(() => window.RLSetBg("life"));
  const calls = await t.page.evaluate(async () => {
    const z = window.RLScenes.zeta, orig = z.draw; let n = 0;
    z.draw = function () { n++; return orig.apply(this, arguments); };
    await new Promise((ok) => setTimeout(ok, 500)); z.draw = orig; return n;
  });
  assert.equal(calls, 0, "zeta drew after it was switched away");
  await t.close();
});

test("flap gets its typeset math once the page has loaded", async () => {
  const t = await open(env, "/?bg=flap");
  await t.page.waitForLoadState("load"); await settle(t.page, 800);
  assert.ok(await t.page.evaluate(() => Array.isArray(window.RLTeX) && window.RLTeX.length > 10));
  await t.close();
});

test("eigen: the dot and the entries can be dragged, and a drag isn't a click", async () => {
  const t = await open(env, "/?bg=eigen"); await settle(t.page, 900);
  const at = (f) => t.page.evaluate(f), A = () => at(() => window.RLScenes.eigen.A.flat());
  const g = await at(() => { const g = window.RLScenes.eigen.grid, k = window.RLK || 1; return { x: g.ox * k, y: g.oy * k, u: g.sc * k, bx: (g.bx + g.cw / 2) * k, by: (g.top + g.rh / 2) * k }; });
  const tr = (m) => m[0] + m[3], det = (m) => m[0] * m[3] - m[1] * m[2];
  await t.page.mouse.move(g.x + g.u, g.y - g.u); await t.page.mouse.down(); await t.page.mouse.move(g.x + 0.02 * g.u, g.y - 2 * g.u, { steps: 5 }); await t.page.mouse.up();
  await settle(t.page, 300); let m = await A();
  assert.ok(Math.abs(tr(m)) < 1e-9, "caught by the center line"); assert.ok(Math.abs(det(m) - 2) < 0.1, String(det(m)));
  await t.page.mouse.move(g.bx, g.by); assert.equal(await at(() => document.documentElement.style.cursor), "ns-resize");
  await t.page.mouse.down(); await t.page.mouse.move(g.bx, g.by - 40, { steps: 4 }); await t.page.mouse.up(); await settle(t.page, 300);
  const n = await A(); assert.ok(Math.abs(n[0] - m[0] - 0.5) < 0.06, `${m} -> ${n}`); assert.deepEqual(n.slice(1), m.slice(1));
  // the parabola: a spiral about to become a node
  await t.page.mouse.move(g.x + g.u, g.y - 2 * g.u); await t.page.mouse.down(); await t.page.mouse.move(g.x + g.u, g.y - 0.26 * g.u, { steps: 5 }); await t.page.mouse.up();
  assert.ok(await at(() => JSON.parse(localStorage.getItem("rl-ach")).got.fence));
  assert.deepEqual(t.errors, []); await t.close();
});

test("galton: a sideways drag tilts the board, and a click doesn't", async () => {
  const t = await open(env, "/?bg=galton"); await settle(t.page, 500);
  const p = () => t.page.evaluate(() => window.RLScenes.galton.p), y = 300;
  await t.page.mouse.click(60, y); assert.equal(await p(), 0.5);
  await t.page.mouse.move(60, y); await t.page.mouse.down(); await t.page.mouse.move(160, y, { steps: 6 }); const a = await p(); assert.ok(a > 0.55, String(a));
  await t.page.mouse.move(900, y, { steps: 6 }); await t.page.mouse.up(); assert.equal(await p(), 0.95);
  await t.page.mouse.move(200, y); assert.equal(await p(), 0.95, "let go");
  assert.ok(await t.page.evaluate(() => JSON.parse(localStorage.getItem("rl-ach")).got.tilt));
  assert.deepEqual(t.errors, []); await t.close();
});

test("pendulums: a sideways drag is time, a click starts over", async () => {
  const t = await open(env, "/?bg=pendulums"); await settle(t.page, 600);
  const at = () => t.page.evaluate(() => window.RLScenes.pendulums.sim), y = 300;
  await t.page.mouse.move(40, y); await t.page.mouse.down(); const a = await at(); await t.page.mouse.move(240, y, { steps: 5 }); const b = await at();
  assert.ok(b - a > 2, `${a} -> ${b}`); await settle(t.page, 300); assert.equal(await at(), b, "held still");
  await t.page.mouse.move(2, y, { steps: 5 }); assert.ok(await at() < a); assert.ok(await at() >= 0);
  await t.page.mouse.move(240, y); await t.page.mouse.up(); const c = await at(); await settle(t.page, 300); assert.ok(await at() > c && await at() < c + 1, "runs on from where it was left");
  await t.page.mouse.click(40, y); assert.ok(await at() < 0.3);
  assert.deepEqual(t.errors, []); await t.close();
});

test("the shutter: frames pile up brightest-first, the print saves, and it lets go when the scene changes", async () => {
  const t = await open(env, "/?bg=pendulums"); await settle(t.page, 700);
  const at = (f) => t.page.evaluate(f), state = () => at(() => window.RLShutter.state());
  await t.page.click("[data-explore]"); await t.page.waitForSelector("[data-s=shut]");
  // the same pixels, summed over a coarse copy: a print only ever gets brighter
  const light = () => at(() => { const c = document.createElement("canvas"); c.width = 160; c.height = 100; const x = c.getContext("2d"); x.drawImage(document.getElementById("print"), 0, 0, 160, 100); return x.getImageData(0, 0, 160, 100).data.reduce((a, v) => a + v, 0); });
  await t.page.click("[data-s=shut]"); await settle(t.page, 400); const a = await light(); await settle(t.page, 1500); const b = await light();
  assert.ok(b > a * 1.005, `${a} -> ${b}`);
  await t.page.click("[data-s=shut]"); assert.equal(await state(), "done"); const c = await light(); await settle(t.page, 400); assert.equal(await light(), c, "a closed shutter takes no more light");
  const [d] = await Promise.all([t.page.waitForEvent("download"), t.page.click("[data-s=save]")]); assert.match(d.suggestedFilename(), /^pendulums(-\d+s)?\.png$/);
  await t.page.keyboard.press("Escape"); assert.equal(await state(), "off"); assert.ok(await at(() => document.documentElement.classList.contains("exploring")), "the first escape only drops the print");
  await t.page.click("[data-s=shut]"); await at(() => window.RLSetBg("ruin")); await settle(t.page, 900); assert.equal(await state(), "off");
  assert.deepEqual(t.errors, []); await t.close();
});

test("the explore bar stays inside a phone, hint, shutter, and all", async () => {
  for (const width of [390, 320]) {
    const t = await open(env, "/?bg=galton", { viewport: { width, height: 700 } }); await t.page.click("[data-explore]"); await t.page.waitForSelector("[data-s=shut]");
    const over = () => t.page.evaluate(() => [...document.querySelectorAll("header button")].filter((b) => b.offsetParent && b.getBoundingClientRect().right > innerWidth + 0.5).map((b) => b.textContent));
    assert.deepEqual(await over(), []);
    await t.page.click("[data-s=shut]"); await settle(t.page, 200); assert.deepEqual(await over(), []);
    await t.page.click("[data-s=shut]"); assert.deepEqual(await over(), []);
    assert.deepEqual(t.errors, []); await t.close();
  }
});

test("a finished print doesn't cover the next background", async () => {
  const t = await open(env, "/?bg=galton");
  await t.page.click("[data-explore]"); await t.page.waitForSelector("[data-s=shut]");
  await t.page.click("[data-s=shut]"); await settle(t.page, 300); await t.page.click("[data-s=shut]");
  assert.equal(await t.page.evaluate(() => window.RLShutter.state()), "done");
  await t.page.keyboard.press("b");
  await t.page.waitForFunction(() => window.RLShutter.state() === "off" && document.getElementById("print").hidden);
  assert.deepEqual(t.errors, []); await t.close();
});

test("the shutter with motion off takes one frame, the camera's included", async () => {
  for (const n of ["zeta", "thermal"]) {
    const t = await open(env, "/?bg=" + n, { reducedMotion: "reduce" }); await settle(t.page, 700);
    await t.page.click("[data-explore]"); await t.page.waitForSelector("[data-s=shut]"); await t.page.click("[data-s=shut]");
    assert.equal(await t.page.evaluate(() => window.RLShutter.state()), "done");
    const lit = await t.page.evaluate(() => { const c = document.createElement("canvas"); c.width = 160; c.height = 100; const x = c.getContext("2d"); x.drawImage(document.getElementById("print"), 0, 0, 160, 100); const p = x.getImageData(0, 0, 160, 100).data; let k = 0; for (let i = 0; i < p.length; i += 4) if (p[i] + p[i + 1] + p[i + 2] > 60) k++; return k; });
    assert.ok(lit > 50, `${n}: ${lit}`); assert.deepEqual(t.errors, []); await t.close();
  }
});

test("a link can carry which matrix, curve, or attractor, and a bad one is ignored", async () => {
  const say = (t, n) => t.page.evaluate((x) => window.RLScenes[x].share(), n);
  for (const [n, at] of [["eigen", "0.5_-1.25_1_0.5"], ["ruin", "5"], ["galton", "0.3"], ["galton", "polya"], ["sand", "zero"], ["domino", "9"], ["crossword", "made"], ["dragon", "terdragon_r"], ["dragon", "levy-c-curve_l"], ["attractor", "-1.4_1.6_1_0.7_2"]]) {
    const t = await open(env, `/?bg=${n}&at=${at}`); await settle(t.page, 1200);
    if (n === "attractor" && await t.page.evaluate(() => !!window.RLScenes.attractor.fb)) { await t.close(); continue; }   // no float targets here: the cpu version has nothing to share
    assert.equal(await say(t, n), at);
    // and the picker's link says the same
    const link = await t.page.evaluate(async () => { let got = ""; Object.defineProperty(navigator, "clipboard", { value: { writeText: (s) => { got = s; return Promise.resolve(); } }, configurable: true }); document.getElementById("bg-toggle").click(); document.querySelector('[data-do="link"]').click(); return got; });
    assert.equal(new URL(link).searchParams.get("at"), at); assert.equal(new URL(link).searchParams.get("bg"), n);
    assert.deepEqual(t.errors, []); await t.close();
  }
  for (const u of ["eigen&at=9_9_9_9", "eigen&at=%3Cscript%3E", "dragon&at=nope", "attractor&at=0_0_0_0_0", "attractor&at=1_2", "zeta&at=1", "ruin&at=3", "galton&at=2", "sand&at=one", "domino&at=2"]) {
    const t = await open(env, "/?bg=" + u); await settle(t.page, 500); assert.deepEqual(t.errors, [], u); assert.ok(await sceneDrawn(t.page), u); await t.close();
  }
});

test("on new year's eve flap counts down, turns the year over, and keeps the two rows to itself", async () => {
  const row = (p, d) => p.evaluate((d) => { const f = RLScenes.flap; return f.cr < 0 ? null : f.grid[f.cr + d].map((c) => c.to).join("").trim(); }, d);
  const at = async (time, opts) => {
    const t = await open(env, null, opts); await t.page.clock.install({ time: new Date(time) });
    await t.page.goto(env.base + "/?bg=flap"); await t.page.waitForLoadState("load"); await settle(t.page, 700); return t;
  };
  let t = await at("2026-12-31T09:15:30");
  assert.equal(await row(t.page, 0), "2027"); assert.match(await row(t.page, 1), /^14:4[34]$/);
  await t.page.setViewportSize({ width: 900, height: 700 }); await settle(t.page, 500);
  assert.equal(await row(t.page, 0), "2027"); assert.match(await row(t.page, 1), /^14:4[34]$/);
  await t.page.evaluate(() => { for (let k = 0; k < 200; k++) RLScenes.flap.place(k % RLScenes.flap.rows, true); });
  assert.equal(await row(t.page, 0), "2027", "a word landed on the clock");
  assert.deepEqual(t.errors, []); await t.close();

  t = await at("2026-12-31T23:59:56");
  assert.match(await row(t.page, 1), /^00:0[1-4]$/);
  await t.page.waitForFunction(() => RLScenes.flap.ny && !RLScenes.flap.ny.eve, null, { timeout: 9000 });
  await settle(t.page, 5000);
  assert.equal(await row(t.page, 0), "2027"); assert.equal(await row(t.page, 1), "");
  const n = await t.page.evaluate(() => { const D = new Set(RLNewYear.DAY.map((d) => d[0])); return RLScenes.flap.grid.filter((r) => D.has(r.map((c) => c.to).join("").trim())).length; });
  assert.ok(n >= 8, "only " + n + " greetings");
  assert.ok(await t.page.evaluate(() => /midnight/.test(JSON.stringify(localStorage))), "no achievement");
  assert.deepEqual(t.errors, []); await t.close();

  t = await at("2026-12-30T23:59:50");
  assert.equal(await row(t.page, 0), null); await t.close();
});

test("the year's clock: hours and minutes, then minutes and seconds, by the visitor's own midnight", async () => {
  const t = await open(env, "/?bg=flap");
  const got = await t.page.evaluate(() => {
    const { turnOfYear: T, clockFace: F } = RLNewYear, d = (...a) => T(new Date(...a));
    return [F(86400), F(3600), F(3599), F(61), F(1), d(2026, 11, 31, 0, 0, 0).left, d(2026, 11, 31, 23, 59, 59).left, d(2027, 0, 1, 0, 0, 0), d(2027, 0, 2), d(2026, 11, 30, 23, 59)];
  });
  assert.deepEqual(got, ["24:00", "01:00", "59:59", "01:01", "00:01", 86400, 1, { eve: false, year: 2027 }, null, null]);
  await t.close();
});
