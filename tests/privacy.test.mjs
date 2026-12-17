import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { start, open } from "./helpers.mjs";

const script = readFileSync(new URL("../js/stats.js", import.meta.url), "utf8");
function simulate(search, opts = {}) {
  const data = [], store = opts.store || new Map();
  const env = {
    window: {}, URL, URLSearchParams, location: { search, hostname: "roblewi.com", pathname: "/writing" },
    navigator: { sendBeacon: (url, raw) => data.push(JSON.parse(raw)), ...opts.navigator },
    document: { getElementById: () => null, referrer: "https://www.linkedin.com/in/individual" },
    localStorage: { getItem: k => store.get(k), setItem: (k,v) => store.set(k,v), removeItem: k => store.delete(k) }
  };
  if (opts.blocked) delete env.localStorage;
  runInNewContext(script, env);
  return data;
}
test("counter omits tags, content, IDs and previous visits, and honors privacy choices", () => {
  const store = new Map([["rl-last","2026-10-01"]]);
  assert.deepEqual(simulate("?ref=person&utm_source=person", {store}), [{page:"/writing",source:"linkedin"}]);
  assert.equal(store.size, 0);
  assert.deepEqual(simulate("?notrack", {store}), []);
  assert.deepEqual(simulate("", {store}), []);
  assert.deepEqual(simulate("?track", {store}), []);
  assert.equal(simulate("", {store}).length, 1);
  assert.deepEqual(simulate("", {blocked:true}), []);
  for (const navigator of [{doNotTrack:"1"},{globalPrivacyControl:true}])
    assert.deepEqual(simulate("", {navigator}), []);
});

test("typing stays local, tab title stays put, and the map discloses public submissions", async t => {
  const env = await start();
  t.after(() => env.stop());
  const tab = await open(env);
  t.after(() => tab.close());
  const {page} = tab, external = [];
  await page.route("**/*", route => {
    const url = route.request().url();
    if (url.startsWith(env.base + "/")) return route.continue();
    if (url.endsWith("/cities")) return route.fulfill({json:[], headers:{"Access-Control-Allow-Origin":"*"}});
    external.push(url);
    return route.abort();
  });
  await page.goto(env.base + "/?bg=flap");
  const title = await page.title();
  await page.keyboard.type("qzxqzx");
  await page.waitForTimeout(1650);
  await page.keyboard.type("qzxqzx");
  await page.keyboard.press("Enter");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {value:true,configurable:true});
    document.dispatchEvent(new Event("visibilitychange"));
  });
  assert.equal(await page.title(), title);
  assert.deepEqual(external, []);
  await page.goto(env.base + "/contact");
  await page.click("a[href='/privacy']");
  await page.click("#notrack");
  await page.waitForSelector("#notrack[href='?track']");
  await page.goto(env.base + "/?bg=earth");
  await page.click(".home-open", {timeout:6000});
  assert.ok(await page.isVisible("#map-note"));
  assert.match(await page.innerText("#map-note"), /public/);
});
