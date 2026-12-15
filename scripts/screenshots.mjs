// Takes desktop + mobile screenshots of every page into ../screenshots.
// Usage: node scripts/screenshots.mjs [baseUrl]   (server must be running)
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const base = process.argv[2] || "http://127.0.0.1:8080/";
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "screenshots");
await mkdir(out, { recursive: true });
const pages = ["index", "about", "projects", "contact"];
const views = {
  desktop: { viewport: { width: 1440, height: 900 } },
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const problems = [];
for (const [name, opts] of Object.entries(views)) {
  for (const reduced of [false, true]) {
    const ctx = await browser.newContext({ ...opts, reducedMotion: reduced ? "reduce" : "no-preference" });
    const page = await ctx.newPage();
    page.on("console", (m) => { if ((m.type() === "error" || m.type() === "warning") && !m.text().includes("ReadPixels")) problems.push(`${name} ${m.text()}`); });
    page.on("pageerror", (e) => problems.push(`${name} pageerror ${e.message}`));
    for (const p of (reduced ? ["index"] : pages)) {
      await page.goto(base + p + ".html");
      await page.waitForTimeout(2500);
      const tag = reduced ? `${p}-${name}-reduced-motion` : `${p}-${name}`;
      await page.screenshot({ path: join(out, `${tag}.png`), fullPage: true });
      if (!reduced && p === "projects") {   // fixed canvas: check it still fills the viewport mid-scroll
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
        await page.waitForTimeout(800);
        await page.screenshot({ path: join(out, `${tag}-scrolled-viewport.png`) });
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      if (overflow) problems.push(`${tag}: horizontal overflow`);
      const webgl = await page.evaluate(() => !document.documentElement.classList.contains("no-webgl"));
      if (!webgl) problems.push(`${tag}: WebGL fallback used`);
    }
    await ctx.close();
  }
}
await browser.close();
console.log(problems.length ? "PROBLEMS:\n" + problems.join("\n") : "no problems detected");
