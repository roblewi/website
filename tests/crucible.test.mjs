// crucible: switching puzzles, saving progress, and forgetting puzzles
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { start, open, settle } from "./helpers.mjs";

let env;
before(async () => { env = await start(); });
after(async () => { await env.stop(); });

const title = (page) => page.textContent("#title");
const stored = (page, k) => page.evaluate((key) => JSON.parse(localStorage.getItem("crucible:" + key)), k);
const lib = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("crucible:lib") || "[]"));
const firstCell = (page) => page.locator("#grid [data-i]:not(.block)").first();
const filled = (page) => page.evaluate(() => [...document.querySelectorAll("#grid .cell")].filter((c) => /[A-Z]/.test(c.textContent)).length);

async function typeAt(page, letters) {
  await firstCell(page).click();
  for (const ch of letters) await page.keyboard.press(ch);
}

test("a ?p= link doesn't stick to the next puzzle you open", async () => {
  const t = await open(env, "/crucible/?p=puzzles/integral.ipuz");
  await t.page.waitForSelector("#solve:not([hidden])");
  assert.equal((await title(t.page)).toLowerCase(), "integral");
  await t.page.click("#home-link"); await settle(t.page, 300);
  await t.page.click("#sample"); await t.page.waitForSelector("#solve:not([hidden])");
  const sample = await title(t.page);
  assert.notEqual(sample.toLowerCase(), "integral");
  await t.page.reload(); await t.page.waitForSelector("#solve:not([hidden])");
  assert.equal(await title(t.page), sample, "reload reopened the puzzle from the old ?p= link: " + t.page.url());
  assert.deepEqual(t.errors, []);
  await t.close();
});

test("progress survives switching puzzles straight after typing", async () => {
  const t = await open(env, "/crucible/");
  await t.page.click("#sample"); await t.page.waitForSelector("#solve:not([hidden])");
  const id = (await t.page.url()).split("#")[1];
  await typeAt(t.page, ["A", "B", "C"]);
  // leave at once (inside the save delay) and open another puzzle
  await t.page.click("#home-link");
  await t.page.evaluate(() => { location.hash = ""; });
  await t.page.goto(env.base + "/crucible/?p=puzzles/integral.ipuz"); await t.page.waitForSelector("#solve:not([hidden])");
  const s = await stored(t.page, "s:" + id);
  assert.ok(s && s.fill.filter(Boolean).length >= 3, "the sample's last letters were lost");
  // and straight back: the letters are there
  await t.page.goto(env.base + "/crucible/#" + id); await t.page.waitForSelector("#solve:not([hidden])");
  assert.ok((await filled(t.page)) >= 3);
  assert.deepEqual(t.errors, []);
  await t.close();
});

test("a debounced save lands on the puzzle it was made for", async () => {
  const t = await open(env, "/crucible/?p=puzzles/integral.ipuz");
  await t.page.waitForSelector("#solve:not([hidden])");
  const a = (await t.page.url()).split("#")[1];
  await typeAt(t.page, ["Q"]);
  await t.page.evaluate(() => document.getElementById("sample").click());   // opens another puzzle inside the save delay
  await settle(t.page, 400);
  const b = (await t.page.url()).split("#")[1];
  assert.notEqual(a, b);
  const sa = await stored(t.page, "s:" + a), sb = await stored(t.page, "s:" + b);
  assert.ok(sa && sa.fill.includes("Q"), "integral lost its letter");
  assert.ok(!sb || !sb.fill.includes("Q"), "the letter was saved into the other puzzle");
  await t.close();
});

test("forget really forgets, even with a save pending or on unload", async () => {
  const t = await open(env, "/crucible/");
  await t.page.click("#sample"); await t.page.waitForSelector("#solve:not([hidden])");
  const id = (await t.page.url()).split("#")[1];
  await typeAt(t.page, ["X"]);
  await t.page.click("#home-link");
  await t.page.click("#recent .rec-x");                 // inside the save delay
  await settle(t.page, 400);
  await t.page.goto(env.base + "/crucible/"); await settle(t.page, 300);   // unload
  assert.equal(await stored(t.page, "s:" + id), null, "saved progress came back");
  assert.equal(await stored(t.page, "src:" + id), null);
  assert.ok(!(await lib(t.page)).some((x) => x.id === id), "the puzzle reappeared in the list");
  assert.deepEqual(t.errors, []);
  await t.close();
});

test("narrow screens: no sideways scroll, grid and clues reachable by keyboard", async () => {
  const t = await open(env, "/crucible/?p=puzzles/integral.ipuz", { viewport: { width: 320, height: 640 } });
  await t.page.waitForSelector("#solve:not([hidden])");
  const over = await t.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(over <= 0, `scrolls sideways by ${over}px at 320`);
  for (const m of ["reveal", "clear", "options"]) {
    await t.page.click(`summary >> text=${m}`); await settle(t.page, 150);
    const [l, r] = await t.page.evaluate(() => { const b = document.querySelector("details[open] .pop").getBoundingClientRect(); return [b.left, b.right]; });
    assert.ok(l >= 0 && r <= 320, `${m} menu spans ${Math.round(l)} to ${Math.round(r)}`);
    await t.page.click(`summary >> text=${m}`);
  }
  await t.close();
});

test("grid semantics: rows of gridcells, and clue lists can take focus", async () => {
  const t = await open(env, "/crucible/?p=puzzles/integral.ipuz");
  await t.page.waitForSelector("#solve:not([hidden])");
  const shape = await t.page.evaluate(() => {
    const g = document.getElementById("grid");
    const rows = g.querySelectorAll(':scope > [role="row"]');
    const cells = g.querySelectorAll('[role="gridcell"]');
    const orphans = [...cells].filter((c) => !c.parentElement.matches('[role="row"]')).length;
    const lists = [...document.querySelectorAll(".list-scroll")].map((l) => l.tabIndex >= 0 || !!l.querySelector("[tabindex='0'],button,a"));
    return { rows: rows.length, cells: cells.length, orphans, lists, labelled: [...cells].slice(0, 5).every((c) => (c.getAttribute("aria-label") || "").length > 0) };
  });
  assert.equal(shape.rows, 15); assert.equal(shape.orphans, 0); assert.ok(shape.cells > 0);
  assert.ok(shape.labelled, "cells should say what they are");
  assert.ok(shape.lists.every(Boolean), "clue lists should be reachable by keyboard");
  await t.close();
});

test("keyboard: tab reaches the toolbar and clue lists, and moves word to word without trapping", async () => {
  const t = await open(env, "/crucible/?p=puzzles/integral.ipuz");
  await t.page.waitForSelector("#solve:not([hidden])");
  await t.page.evaluate(() => document.activeElement && document.activeElement.blur());
  const seen = [];
  for (let i = 0; i < 40; i++) {
    await t.page.keyboard.press("Tab");
    seen.push(await t.page.evaluate(() => { const a = document.activeElement; return a.id || (a.className && String(a.className)) || a.tagName; }));
  }
  assert.ok(seen.some((x) => x === "pause"), "pause button unreachable: " + seen.join(" "));
  assert.ok(seen.filter((x) => x === "list-scroll").length >= 2, "clue lists unreachable");
  assert.ok(seen.includes("kb"), "answer box unreachable");
  // in the grid, tab goes to the next word and focus stays put
  await t.page.focus("#kb");
  const before = await t.page.textContent("#cluebar .n");
  await t.page.keyboard.press("Tab");
  assert.equal(await t.page.evaluate(() => document.activeElement.id), "kb");
  assert.notEqual(await t.page.textContent("#cluebar .n"), before);
  // from the last word, tab leaves the grid
  await t.page.evaluate(() => { const lis = document.querySelectorAll("#down li"); lis[lis.length - 1].click(); });
  await t.page.focus("#kb"); await t.page.keyboard.press("Tab");
  assert.notEqual(await t.page.evaluate(() => document.activeElement.id), "kb", "tab is trapped in the grid");
  assert.deepEqual(t.errors, []);
  await t.close();
});
