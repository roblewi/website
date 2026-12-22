// shared setup for the browser tests: one static server and one chromium per test file
import { createRequire } from "node:module";
import { serve } from "../scripts/serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

export const PAGES = ["/", "/about", "/projects", "/contact", "/privacy", "/achievements", "/prompt-injection", "/writing", "/words", "/behind-the-site", "/probability", "/math-router", "/this-or-that"];

export async function start() {
  const server = await serve(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  return { base, browser, async stop() { await browser.close(); server.close(); } };
}

// a page that collects uncaught errors and console errors (a failed request to the
// visitor-cities worker is expected offline, so it's ignored)
export async function open(env, path, opts = {}) {
  const { init, ...ctxOpts } = opts;
  const ctx = await env.browser.newContext({ viewport: { width: 1440, height: 900 }, ...ctxOpts });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await ctx.route(/workers\.dev/, (r) => r.abort());
  if (path) await page.goto(env.base + path);
  return { ctx, page, errors, async close() { await ctx.close(); } };
}

export const bg = (page) => page.evaluate(() => document.documentElement.dataset.bg);
export const settle = (page, ms = 400) => page.waitForTimeout(ms);
// true if the 2D scene canvas has anything drawn on it
export const sceneDrawn = (page) => page.evaluate(() => {
  const c = document.getElementById("scene"); if (!c || c.style.display === "none" || !c.width) return false;
  const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  for (let i = 0; i < d.length; i += 4 * 97) if (d[i] || d[i + 1] || d[i + 2]) return true;
  return false;
});
