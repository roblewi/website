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
