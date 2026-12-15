// delayed redraws (RLLater) and the motion switch: a still frame's second draw must never land on
// another scene, on another layout, or on a scene that has started moving again
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { start, open, settle } from "./helpers.mjs";

let env;
before(async () => { env = await start(); });
after(async () => { await env.stop(); });

const snap = (page) => page.evaluate(() => {
  const c = document.getElementById("scene"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  let h = 0; for (let i = 0; i < d.length; i += 4 * 13) h = (h * 31 + d[i] + 3 * d[i + 1] + 7 * d[i + 2]) >>> 0; return h;
});

// every scene whose still() queues a second draw
for (const from of ["zeta", "numerals", "squares", "flap"]) {
  test(`${from}: its delayed redraw never paints over the next scene (motion off)`, async () => {
    const t = await open(env, `/?bg=${from}`, { reducedMotion: "reduce" });
    await settle(t.page, 700);
    await t.page.evaluate(() => window.RLSetBg(document.documentElement.dataset.bg === "pi" ? "shuffle" : "pi"));
    await t.page.evaluate(() => window.RLSetBg(document.documentElement.dataset.bg));   // no-op guard
    const leaving = from;
    await t.page.evaluate((n) => window.RLSetBg(n), leaving);                            // queue its redraw again...
    await t.page.evaluate(() => window.RLSetBg("pi"));                                    // ...and leave inside the 300 ms
    await t.page.waitForFunction(() => document.documentElement.dataset.bg === "pi");
    await settle(t.page, 100); const a = await snap(t.page);
    await settle(t.page, 600); const b = await snap(t.page);
    assert.equal(a, b, `${from} drew over pi after the switch`);
    assert.deepEqual(t.errors, []);
    await t.close();
  });
}

test("squares: the queens' delayed redraw stays in the bottom half (the seam survives)", async () => {
  const t = await open(env, "/?bg=squares", { reducedMotion: "reduce" });
  const seam = () => t.page.evaluate(() => {
    const c = document.getElementById("scene"), k = (window.RLK || 1) * Math.min(devicePixelRatio || 1, 2);
    const y = Math.round(Math.round(innerHeight / (window.RLK || 1) / 2) * k), d = c.getContext("2d").getImageData(0, y, c.width, 1).data;
    let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s;
  });
  await settle(t.page, 100); const a = await seam();
  await settle(t.page, 600); const b = await seam();
  assert.ok(a > 0); assert.equal(b, a);
  await t.close();
});

test("a delayed still redraw doesn't land after motion is switched back on", async () => {
  const t = await open(env, "/?bg=zeta", { reducedMotion: "reduce" });
  await settle(t.page, 700);
  const n = await t.page.evaluate(async () => {
    const z = window.RLScenes.zeta;
    window.RLSetBg("pi"); window.RLSetBg("zeta");                 // zeta.still() queues its 300 ms redraw
    document.getElementById("motion-toggle").click();             // motion on: zeta animates from here
    const orig = z.draw; let late = 0;
    z.draw = function (t) { if (t === 0) late++; return orig.apply(this, arguments); };
    await new Promise((ok) => setTimeout(ok, 500)); z.draw = orig; return late;
  });
  assert.equal(n, 0, "the still frame's redraw landed on the running animation");
  await t.close();
});
