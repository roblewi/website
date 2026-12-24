// node tests/crossword.test.mjs: checks the crossword background's generator without a browser.
// deterministic regressions for duplicate answers through a rebus, then a few dozen seeded grids.
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const SRC = fs.readFileSync(new URL("../js/scenes/crossword.js", import.meta.url), "utf8");
// the shared fisher-yates shuffle, from js/scenes.js
const SHUF = fs.readFileSync(new URL("../js/scenes.js", import.meta.url), "utf8").match(/^window\.RLShuffle = .*$/m)[0].replace(/^window\./, "globalThis.");
function load(seed) {
  const ctx = { window: { RLScenes: {}, addEventListener() {} }, console };
  vm.createContext(ctx);
  vm.runInContext(`(() => { let s = ${seed >>> 0} || 1; Math.random = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();`, ctx);
  vm.runInContext(SHUF, ctx);
  vm.runInContext(SRC, ctx);
  return ctx.window.RLScenes.crossword;
}
// an empty scene with no grid built, for hand-placed tests
function blank(sc, cols = 20) {
  sc.c = 30; sc.w = cols * 30; sc.h = 600; sc.cols = cols;
  sc.rows = new Map(); sc.words = []; sc.live = new Map(); sc.gone = []; sc.off = 0; sc.gen = 0; sc.drawn = -1;
  sc.fills = []; sc.pops = []; sc.num = 0; sc.numbered = 0;
  return sc;
}
const cellsOf = (sc) => [...sc.rows.values()].reduce((n, R) => n + R.filter(Boolean).length, 0);
let passed = 0;
function test(name, fn) { fn(); passed++; console.log("ok  " + name); }
const ACE = { ACE: "ACE" };

test("SURF[ACE] cannot cross itself at the ACE square", () => {
  const sc = blank(load(1)); sc._test.lexicon(["surface"], [], ACE); sc._test.odds(1);
  // across SURF[ACE] at row 5; the only entry that can read ACE down is SURF[ACE] again
  const ok = sc.tryWord(5, 2, false, 5, 0, false);
  assert.equal(ok, false, "placement must fail: the only crossing is the same answer");
  assert.equal(cellsOf(sc), 0, "no letters left behind");
  assert.equal(sc.words.length, 0, "no entries left behind");
  assert.equal(sc.live.size, 0, "no stale reservation");
  for (const R of sc.rows.values()) assert.ok(R.every((v) => v === null));
});

test("SURF[ACE] can cross a different answer at ACE (SP[ACE])", () => {
  const sc = blank(load(2)); sc._test.lexicon(["surface"], ["space"], ACE); sc._test.odds(1);
  // len 5 across: SURF[ACE] (5 squares); SP[ACE] is 3 squares and comes from the crossing search
  let ok = false;
  for (let i = 0; i < 50 && !ok; i++) ok = sc.tryWord(5, 2, false, 5, 0, false);
  assert.ok(ok);
  const ans = sc.words.map((W) => W.word).sort();
  assert.equal(ans.join(), "SPACE,SURFACE");
  const [W] = sc.words.filter((V) => V.word === "SURFACE"), [r, c] = W.cells[W.reb];
  const v = sc.cell(r, c);
  assert.equal(v.ch, "ACE"); assert.ok(v.a && v.d, "rebus square is in an across and a down entry");
  assert.equal([...sc.live.keys()].sort().join(), "SPACE,SURFACE");
});

test("ordinary SURFACE blocks SURF[ACE] elsewhere, across or down", () => {
  const sc = blank(load(3)); sc._test.lexicon(["surface"], ["space"], ACE); sc._test.odds(0);
  assert.ok(sc.tryWord(2, 2, false, 7, 0, false), "plain SURFACE across");
  sc._test.odds(1);
  for (const down of [false, true]) for (let i = 0; i < 30; i++) assert.equal(sc.tryWord(10, 3, down, 5, 0, false), false);
  assert.equal(sc.words.map((W) => W.word).join(), "SURFACE");
  assert.equal(sc.live.get("SURFACE"), 1);
  // and the other way round: SURF[ACE] first, then plain SURFACE down
  const sd = blank(load(4)); sd._test.lexicon(["surface"], ["space"], ACE); sd._test.odds(1);
  let ok = false; for (let i = 0; i < 50 && !ok; i++) ok = sd.tryWord(2, 2, false, 5, 0, false);
  assert.ok(ok); sd._test.odds(0);
  assert.equal(sd.tryWord(6, 12, true, 7, 0, false), false, "plain SURFACE down is refused");
});

test("stems and containment clash; short words only clash exactly", () => {
  const { clash } = load(5)._test;
  for (const [a, b] of [["SURF", "SURFACE"], ["PLAY", "PLAYER"], ["STATE", "STATES"], ["MAKE", "MAKING"], ["HOPE", "HOPEFUL"], ["RUN", "RUN"]]) assert.ok(clash(a, b), a + "/" + b);
  for (const [a, b] of [["ART", "START"], ["ACE", "SURFACE"], ["FUN", "SURF"], ["CARE", "SCARF"], ["MOON", "MONTH"]]) assert.ok(!clash(a, b), a + "/" + b);
});

test("a failed crossing search leaves no reservation, so the answer is free again", () => {
  const sc = blank(load(6)); sc._test.lexicon(["surface"], [], ACE); sc._test.odds(1);
  assert.equal(sc.tryWord(5, 2, false, 5, 0, false), false);
  sc._test.odds(0);
  assert.ok(sc.tryWord(5, 2, false, 7, 0, false), "plain SURFACE still placeable after the rollback");
  assert.equal(JSON.stringify([...sc.live]), '[["SURFACE",1]]');
});

test("an answer comes back once it is a screen past the top", () => {
  const sc = blank(load(7)); sc._test.lexicon(["surface"], [], ACE); sc._test.odds(0);
  assert.ok(sc.tryWord(1, 2, false, 7, 0, false));
  sc._test.lexicon([], [], ACE);                 // nothing else to lay while scrolling
  sc.gen = 10 ** 6;                              // pretend the band below is built
  sc.off = 30 * 10; sc.ensure(); assert.ok(sc.live.has("SURFACE"), "just off the top: still reserved");
  sc.off = 30 * 40; sc.ensure(); assert.ok(!sc.live.has("SURFACE"), "a screen further up: released");
  sc._test.lexicon(["surface"], [], ACE);
  assert.ok(sc.tryWord(60, 2, false, 7, 0, false));
});

// seeded grids, scrolled several screens: every invariant, every time
const stats = { grids: 0, words: 0, rebus: 0, lens: {}, syms: {}, pairs: new Set(), ms: 0 };
for (let seed = 1; seed <= 40; seed++) {
  const sc = load(seed * 7919), wide = seed % 4 !== 0, w = wide ? 1440 : 390, h = wide ? 900 : 800;
  const t0 = Date.now(); sc.setup({}, w, h); stats.ms += Date.now() - t0;
  for (let step = 0; step < 6; step++) {
    sc.off += h * 0.8; sc.drawn = Math.ceil((sc.off + h) / sc.c); sc.ensure();
    // every live entry against every other: no repeats, no shared stems
    const ans = sc.words.map((W) => W.word);
    for (let i = 0; i < ans.length; i++) for (let j = i + 1; j < ans.length; j++)
      assert.ok(!sc._test.clash(ans[i], ans[j]), `seed ${seed}: ${ans[i]} / ${ans[j]}`);
    // reservations match the entries on the page plus the recently scrolled-off ones
    const want = new Map(); for (const a of ans.concat(sc.gone.map((g) => g.a))) want.set(a, (want.get(a) || 0) + 1);
    assert.equal(JSON.stringify([...sc.live].sort()), JSON.stringify([...want].sort()), `seed ${seed}: reservations`);
    // every square belongs to an entry; every rebus square to one across and one down, both reading its symbol
    const at = new Map();
    for (const W of sc.words) W.cells.forEach(([r, c], i) => { const k = r * 1000 + c; (at.get(k) || at.set(k, []).get(k)).push([W, i]); });
    const top = Math.floor(sc.off / sc.c) - 3;
    for (const [r, R] of sc.rows) R.forEach((v, c) => {
      if (!v || r < top + 1) return;
      const E = at.get(r * 1000 + c) || [];
      assert.ok(E.length >= 1, `seed ${seed}: orphan square ${r},${c}`);
      if (sc._test.isReb(v.ch)) {
        assert.equal(E.length, 2, `seed ${seed}: rebus ${v.ch} at ${r},${c} is in ${E.length} entries`);
        assert.ok(E.some(([W]) => W.down) && E.some(([W]) => !W.down));
        assert.ok(v.ra && v.rd, "both readings stored");
      }
    });
    // runs of two or more squares are exactly the entries (no accidental words)
    const runs = new Set(sc.words.map((W) => `${W.down}:${W.cells[0]}:${W.cells.length}`));
    for (const [r, R] of sc.rows) for (let c = 0; c < sc.cols; c++) {
      if (r < top + 1 || r > sc.gen - 6) continue;
      if (R[c] && !(c > 0 && R[c - 1])) { let n = 0; while (c + n < sc.cols && R[c + n]) n++; if (n > 1) assert.ok(runs.has(`false:${r},${c}:${n}`), `seed ${seed}: stray across run at ${r},${c}`); }
      if (R[c] && !sc.cell(r - 1, c) && sc.rows.has(r - 1)) { let n = 0; while (sc.cell(r + n, c)) n++; if (n > 1 && r + n < sc.gen - 6) assert.ok(runs.has(`true:${r},${c}:${n}`), `seed ${seed}: stray down run at ${r},${c}`); }
    }
  }
  stats.grids++; stats.words += sc.words.length;
  for (const W of sc.words) {
    stats.lens[W.cells.length] = (stats.lens[W.cells.length] || 0) + 1;
    if (W.reb >= 0 && !W.down) { const v = sc.cell(...W.cells[W.reb]); stats.rebus++; stats.syms[v.ch] = (stats.syms[v.ch] || 0) + 1; if (stats.pairs.size < 14) stats.pairs.add(`${v.ch} ${W.word}/${sc.words.find((V) => V.down && V.cells.some(([a, b]) => a === W.cells[W.reb][0] && b === W.cells[W.reb][1])).word}`); }
  }
}
passed++;
console.log(`ok  ${stats.grids} seeded grids, 6 screens each: no repeats or shared stems, every rebus crossed`);
console.log(`    ${(stats.words / stats.grids).toFixed(0)} entries and ${(stats.rebus / stats.grids).toFixed(1)} rebus squares on a grid; first build ${(stats.ms / stats.grids).toFixed(0)} ms`);
console.log("    lengths", JSON.stringify(stats.lens));
console.log("    symbols", JSON.stringify(stats.syms));
console.log("    e.g.", [...stats.pairs].join(", "));
test("how it's made: plays the real builder until the page is full, and the tally adds up", () => {
  const x = new Proxy({}, { get: (o, k) => (k === "measureText" ? () => ({ width: 9, actualBoundingBoxAscent: 8 }) : () => {}), set: () => true });
  for (const [w, h, seed] of [[1740, 900, 5], [390, 800, 6]]) {
    const sc = load(seed); sc.setup(x, w, h); sc.action.run(); assert.equal(sc.share(), "made");
    let t = 0; while (sc.lab.full === null && t < 200) sc.frame(t += 1 / 30);
    assert.notEqual(sc.lab.full, null, "fills the page within a few minutes");
    const n = sc.lab.n, all = [...sc.rows.values()].flat().filter(Boolean);
    assert.equal(n.laid, sc.words.length, "entries laid less entries taken back");
    assert.ok(all.every((v) => v.built && (v.a || v.d)), "every square was shown and belongs to an entry");
    assert.equal(new Set(sc.words.map((W) => W.word)).size, sc.words.length);
    sc.action.run(); assert.equal(sc.lab, null); assert.equal(sc.share(), ""); assert.ok(sc.words.length > n.laid, "the endless one is back");
  }
});

console.log(`${passed} passed`);
