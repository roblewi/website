// browser regression tests for the site: node --test tests/
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { start, open, bg, settle, sceneDrawn, PAGES } from "./helpers.mjs";

let env;
before(async () => { env = await start(); });
after(async () => { await env.stop(); });

const WIDTHS = [320, 375, 390, 768, 1024, 1440, 1920];

test("every page loads without errors at every width, with no sideways scroll", async () => {
  for (const w of WIDTHS) {
    const t = await open(env, null, { viewport: { width: w, height: 900 } });
    for (const p of PAGES) {
      await t.page.goto(env.base + p); await settle(t.page, 300);
      const over = await t.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(over <= 0, `${p} at ${w}px scrolls sideways by ${over}px`);
      assert.equal(await t.page.locator("h1").count(), 1, `${p} should have one h1`);
    }
    assert.deepEqual(t.errors, [], `errors at ${w}px`);
    await t.close();
  }
});

test("missing paths, nested or not, get the 404 page with working links and explore", async () => {
  for (const p of ["/nope", "/a/b/c", "/papers/missing.pdf/x"]) {
    const t = await open(env);
    const res = await t.page.goto(env.base + p);
    assert.equal(res.status(), 404);
    await settle(t.page);
    assert.equal(await t.page.evaluate(() => document.documentElement.dataset.page), "404");
    const css = await t.page.evaluate(() => getComputedStyle(document.querySelector("header.bar")).display);
    assert.notEqual(css, "inline", `${p}: stylesheet did not load`);
    const ex = t.page.locator("[data-explore]");
    if (await ex.count()) {
      await ex.first().click(); await settle(t.page, 200);
      assert.ok(await t.page.evaluate(() => document.documentElement.classList.contains("exploring")), `${p}: explore link does nothing`);
    }
    assert.deepEqual(t.errors, [], p);
    await t.close();
  }
});

test("every public scene runs, draws, and survives a resize", async () => {
  const t = await open(env, "/");
  await settle(t.page, 600);
  const modes = await t.page.evaluate(() => window.RLModes);
  assert.ok(modes.length >= 20, "scene list looks short: " + modes.length);
  assert.ok(!modes.includes("palimpsest"), "a preview scene is listed publicly");
  for (const m of modes) {
    await t.page.evaluate((n) => window.RLSetBg(n), m);
    await t.page.waitForFunction((n) => document.documentElement.dataset.bg === n, m, { timeout: 5000 });
    await settle(t.page, 500);
    if (m !== "thermal") assert.ok(await sceneDrawn(t.page), `${m} drew nothing`);
    assert.equal(await t.page.textContent("#bg-toggle"), "bg: " + m);
  }
  await t.page.setViewportSize({ width: 600, height: 800 }); await settle(t.page, 400);
  assert.deepEqual(t.errors, []);
  await t.close();
});

test("rapid switching ends on the scene the button names", async () => {
  const t = await open(env, "/?bg=flap");
  await settle(t.page, 500);
  await t.page.mouse.click(5, 400);
  for (let i = 0; i < 25; i++) await t.page.keyboard.press(i % 7 === 6 ? "Shift+B" : "b");
  await settle(t.page, 1500);
  const now = await bg(t.page);
  assert.equal(await t.page.textContent("#bg-toggle"), "bg: " + now);
  assert.equal(await t.page.evaluate(() => localStorage.getItem("glitch-bg")), now);
  for (const n of ["fourier", "earth", "squares", "zeta", "flap"]) await t.page.evaluate((x) => window.RLSetBg(x), n);
  await settle(t.page, 1500);
  assert.equal(await bg(t.page), "flap");
  if (await t.page.evaluate(() => !document.documentElement.classList.contains("still"))) assert.ok(await sceneDrawn(t.page));
  assert.deepEqual(t.errors, []);
  await t.close();
});

test("deep links pick the scene, follow renames, and open previews", async () => {
  const cases = [["?bg=fourier", "fourier"], ["?bg=globe", "earth"], ["?bg=home", "earth"], ["?bg=queens", "squares"], ["?bg=palimpsest", "palimpsest"], ["?bg=nonsense", null]];
  for (const [q, want] of cases) {
    const t = await open(env, "/about" + q);
    await settle(t.page, 800);
    const got = await bg(t.page);
    if (want) assert.equal(got, want, q); else assert.ok(got, "unknown ?bg= should still show a scene");
    assert.deepEqual(t.errors, [], q);
    await t.close();
  }
});

test("favorites persist and the picker keeps keyboard focus", async () => {
  const t = await open(env, "/?bg=flap");
  await settle(t.page, 500);
  await t.page.click("#bg-toggle");
  assert.equal(await t.page.evaluate(() => document.activeElement.dataset.bg), "flap", "focus starts on the current tile");
  await t.page.keyboard.press("Tab");
  assert.ok(await t.page.evaluate(() => document.activeElement.classList.contains("pk-fav")));
  await t.page.keyboard.press("Enter");
  assert.equal(await t.page.evaluate(() => document.activeElement.dataset.fav), "flap", "focus stays on the star after favoriting");
  await t.page.evaluate(() => window.RLPicker.sync());           // a re-render while open
  assert.ok(await t.page.evaluate(() => document.getElementById("picker").contains(document.activeElement)), "re-render dropped focus");
  await t.page.keyboard.press("Escape");
  assert.equal(await t.page.evaluate(() => document.activeElement.id), "bg-toggle", "focus returns to the button");
  await t.page.reload(); await settle(t.page, 500);
  assert.deepEqual(await t.page.evaluate(() => JSON.parse(localStorage.getItem("rl-fav"))), ["flap"]);
  await t.page.click("#bg-toggle");
  assert.ok(await t.page.locator("#picker h3", { hasText: "favorites" }).count());
  await t.page.keyboard.press("ArrowRight");
  const tiles = t.page.locator("#picker .pk-go");
  await tiles.nth(3).focus(); const name = await tiles.nth(3).getAttribute("data-bg");
  await t.page.keyboard.press("Enter"); await settle(t.page, 800);
  assert.equal(await bg(t.page), name);
  assert.deepEqual(t.errors, []);
  await t.close();
});

test("explore hides the page, Esc brings it back, and focus returns where it was", async () => {
  const t = await open(env, "/?bg=flap");
  await settle(t.page, 500);
  const link = t.page.locator(".explore-link [data-explore]");
  await link.focus(); await t.page.keyboard.press("Enter"); await settle(t.page, 200);
  assert.ok(await t.page.evaluate(() => document.documentElement.classList.contains("exploring")));
  assert.equal(await t.page.evaluate(() => document.activeElement.className), "pk-back");
  await t.page.keyboard.press("Escape"); await settle(t.page, 200);
  assert.ok(!(await t.page.evaluate(() => document.documentElement.classList.contains("exploring"))));
  assert.ok(await t.page.evaluate(() => document.activeElement && document.activeElement.matches(".explore-link [data-explore]")), "focus should return to the explore link");
  assert.deepEqual(t.errors, []);
  await t.close();
});

test("reduced motion: every page shows a still frame without errors", async () => {
  const t = await open(env, null, { reducedMotion: "reduce" });
  for (const p of PAGES) {
    await t.page.goto(env.base + p); await settle(t.page, 400);
    assert.ok(await t.page.evaluate(() => document.documentElement.classList.contains("still")), p);
  }
  await t.page.evaluate(() => window.RLSetBg("fourier")); await settle(t.page, 600);
  assert.ok(await sceneDrawn(t.page), "a still scene should still draw once");
  assert.deepEqual(t.errors, []);
  await t.close();
});

test("without WebGL the 2D scenes still run and thermal is skipped", async () => {
  const init = () => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : orig.call(this, k, ...a); };
  };
  const t = await open(env, "/?bg=fourier", { init });
  await settle(t.page, 800);
  assert.equal(await bg(t.page), "fourier");
  assert.ok(await sceneDrawn(t.page), "2D scene should draw without WebGL");
  assert.ok(!(await t.page.evaluate(() => window.RLModes.includes("thermal"))), "thermal needs WebGL");
  assert.ok(await t.page.isVisible("#bg-toggle"), "the picker should still be offered");
  await t.page.evaluate(() => window.RLSetBg("flap")); await settle(t.page, 400);
  assert.equal(await bg(t.page), "flap");
  assert.deepEqual(t.errors, []);
  await t.close();
});

test("with storage blocked, every page still works", async () => {
  const init = () => {
    const boom = () => { throw new DOMException("blocked", "SecurityError"); };
    Object.defineProperty(window, "localStorage", { get: boom, configurable: true });
  };
  const t = await open(env, null, { init });
  for (const p of PAGES) { await t.page.goto(env.base + p); await settle(t.page, 400); }
  await t.page.evaluate(() => window.RLSetBg && window.RLSetBg("fourier")); await settle(t.page, 400);
  assert.deepEqual(t.errors, []);
  await t.close();
});

test("malformed saved data is ignored, not fatal", async () => {
  const bad = [
    { "rl-ach": '{"got":5,"bgs":"x","pages":null,"pokes":{}}', "rl-fav": '{"a":1}', "glitch-bg": "nope", glitch: "maybe" },
    { "rl-ach": "not json", "rl-fav": "[1,2,null]" },
    { "rl-ach": "null", "rl-fav": "null" },
  ];
  for (const data of bad) {
    const t = await open(env, null);
    await t.ctx.addInitScript((d) => { if (!sessionStorage.getItem("seeded")) { for (const k in d) localStorage.setItem(k, d[k]); sessionStorage.setItem("seeded", "1"); } }, data);
    await t.page.goto(env.base + "/achievements"); await settle(t.page, 500);
    assert.ok(await t.page.locator("#ach-list li").count() > 10, "achievements list should render");
    await t.page.goto(env.base + "/"); await settle(t.page, 400);
    await t.page.click("#bg-toggle");
    assert.ok(await t.page.evaluate(() => !document.getElementById("picker").hidden), "picker should open");
    assert.ok(await t.page.evaluate(() => window.RLAch.unlock("console") !== undefined));
    assert.deepEqual(t.errors, [], JSON.stringify(data));
    await t.close();
  }
});

test("achievements persist across pages, and a dismissed toast leaves nothing focusable", async () => {
  const t = await open(env, "/");
  await settle(t.page, 400);
  await t.page.evaluate(() => window.hello());
  await t.page.click(".toast.ach .toast-x"); await settle(t.page, 600);
  const focusable = await t.page.evaluate(() => {
    const t = document.querySelector(".toast.ach"); const x = t && t.querySelector("button");
    return !!x && x.tabIndex >= 0 && !t.inert && getComputedStyle(t).visibility !== "hidden" && !t.hidden;
  });
  assert.ok(!focusable, "the hidden toast's close button is still in the tab order");
  await t.page.goto(env.base + "/achievements"); await settle(t.page, 400);
  assert.ok(await t.page.locator("#ach-list li.got", { hasText: "hello" }).count() || await t.page.locator("#ach-list li.got").count() >= 2);
  assert.deepEqual(t.errors, []);
  await t.close();
});

test("achievements page does not shift as it loads", async () => {
  for (const w of [375, 1440]) {
    const t = await open(env, null, { viewport: { width: w, height: 812 } });
    await t.ctx.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true });
    });
    await t.page.goto(env.base + "/achievements"); await settle(t.page, 1500);
    const cls = await t.page.evaluate(() => window.__cls);
    assert.ok(cls < 0.05, `CLS ${cls.toFixed(3)} at ${w}px`);
    await t.close();
  }
});

test("keyboard: skip link, nav, and header controls are reachable in order", async () => {
  const t = await open(env, "/about");
  await settle(t.page, 400);
  const seen = [];
  for (let i = 0; i < 9; i++) {
    await t.page.keyboard.press("Tab");
    seen.push(await t.page.evaluate(() => { const a = document.activeElement; return a.id || a.textContent.trim().slice(0, 20); }));
  }
  for (const want of ["home", "about", "projects", "contact", "motion-toggle", "bg-toggle"]) assert.ok(seen.includes(want), `tab order misses ${want}: ${seen}`);
  await t.close();
});
