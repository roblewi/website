// narrow-screen layout with real (non-overlay) scrollbars. headless chromium hides scrollbars by
// default, which makes innerWidth and the usable width the same and hides overflow of up to 15px,
// so this file launches its own chromium with them on and compares against clientWidth.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { serve } from "../scripts/serve.mjs";
import { PAGES } from "./helpers.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const WIDTHS = [320, 340, 360, 375, 390, 414, 768, 1024, 1440];
let server, base, browser;
before(async () => {
  server = await serve(0); base = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
});
after(async () => { await browser.close(); server.close(); });

async function page(w, path) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
  await ctx.route(/workers\.dev/, (r) => r.abort());
  const p = await ctx.newPage(); await p.goto(base + path); await p.waitForTimeout(300);
  return { p, close: () => ctx.close() };
}
// what pokes past the usable width, for the failure message
const measure = (p) => p.evaluate(() => {
  const d = document.documentElement, cw = d.clientWidth, off = [];
  for (const el of document.querySelectorAll("body *")) {
    if (getComputedStyle(el).position === "fixed") continue;
    const r = el.getBoundingClientRect();
    if (r.width && r.right > cw + 0.5) off.push(el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : "") + "@" + Math.round(r.right));
  }
  return { cw, sw: d.scrollWidth, tall: d.scrollHeight > d.clientHeight, scrollbar: innerWidth - cw, off: off.slice(0, 5) };
});

test("no page scrolls sideways at any width, measured against clientWidth with a visible scrollbar", async () => {
  for (const w of WIDTHS) for (const path of [...PAGES, "/crucible/"]) {
    const t = await page(w, path);
    const m = await measure(t.p);
    if (m.tall) assert.ok(m.scrollbar > 0, `${path} at ${w}px: expected a visible scrollbar (got ${m.scrollbar}px)`);
    assert.ok(m.sw <= m.cw, `${path} at ${w}px: scrollWidth ${m.sw} > clientWidth ${m.cw}: ${m.off.join(", ")}`);
    await t.close();
  }
});

test("phones: the switches share the mark's row, nav below, even with sound on and a long scene name", async () => {
  for (const w of [320, 340, 360, 375, 390, 414, 560, 700]) {
    const t = await page(w, "/about?bg=pendulums");
    if (await t.p.locator("#sound-toggle").count()) { await t.p.click("#sound-toggle"); await t.p.waitForTimeout(150); }
    const rows = await t.p.evaluate(() => {
      const mid = (e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; };
      const sig = document.querySelector("header.bar .sig"), nav = document.querySelector("header.bar nav");
      const sw = ["motion-toggle", "sound-toggle", "sound-volume", "bg-toggle"].map((id) => document.getElementById(id)).filter((e) => e && e.offsetParent);
      return { sig: mid(sig), sw: sw.map((e) => [e.id, mid(e), e.getBoundingClientRect().right]), nav: nav.getBoundingClientRect().top, cw: document.documentElement.clientWidth };
    });
    for (const [id, y, right] of rows.sw) {
      assert.ok(Math.abs(y - rows.sig) < 8, `${w}px: ${id} is not on the mark's row`);
      assert.ok(right <= rows.cw, `${w}px: ${id} runs past the edge`);
      assert.ok(y < rows.nav, `${w}px: ${id} sits below the nav`);
    }
    assert.ok((await measure(t.p)).sw <= rows.cw, `${w}px: header scrolls sideways`);
    // the state is still readable to everyone: text for screen readers, the pressed state for the eye
    assert.equal(await t.p.textContent("#motion-toggle"), "motion: on");
    await t.close();
  }
});

test("phones: exploring, the way back takes the nav's row and the switches stay on screen", async () => {
  for (const w of [320, 390, 700]) {
    const t = await page(w, "/?bg=eigen");
    await t.p.click("[data-explore]"); await t.p.waitForSelector("[data-s=shut]"); await t.p.click("[data-s=shut]"); await t.p.waitForTimeout(300);
    const m = await t.p.evaluate(() => {
      const box = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; };
      return { sig: box("header.bar .sig"), back: box("#explore-pill .pk-back"), motion: box("#motion-toggle"), sound: box("#sound-toggle"), shutter: box("[data-s=shut]"), cw: document.documentElement.clientWidth };
    });
    for (const k of ["back", "motion", "sound", "shutter"]) assert.ok(m[k].right <= m.cw, `${k} runs off at ${w}px: ${m[k].right} > ${m.cw}`);
    assert.ok(m.shutter.left >= m.back.right, `the shutter runs into the way back at ${w}px`);
    assert.ok(m.back.top >= m.sig.bottom - 6, `the way back sits under the mark at ${w}px`);
    await t.close();
  }
});
