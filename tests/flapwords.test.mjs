// the board's plain-text lists (data/flap/words.txt, data/flap/math.txt) parse, and every equation
// listed has been typeset into js/scenes/tex.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const window = {};
vm.runInNewContext(read("js/flapwords.js"), { window, console });
// arrays made inside the vm are from another realm: copy them out so deepEqual compares values
const J = (x) => JSON.parse(JSON.stringify(x));
const words = (t) => J(window.RLFlapParse.words(t)), math = (t) => J(window.RLFlapParse.math(t));

test("the word list parses, with a meaning for every entry", () => {
  const W = words(read("data/flap/words.txt"));
  assert.ok(W.length > 500, "most of the list should parse");
  for (const [k, g, t] of W) { assert.ok(k && g, k); assert.ok([1, 2, 3].includes(t), k); }
  const ru = W.find(([k]) => k === "память");
  assert.equal(ru[1], "па\u0301мять · pámyat' · memory", "russian: stress from the backtick, the board shows it plain");
  const ja = W.find(([k]) => k === "木漏れ日");
  assert.equal(ja[1], "komorebi · japanese · sunlight filtering through leaves");
  assert.equal(W.find(([k]) => k === "fernweh")[2], 2, "a trailing | 2 is the tier");
});

test("parsing: sections, tiers, notes, and lines without a meaning", () => {
  const W = words("# a note\nlambent | softly glowing\n[german]\nfernweh | an ache | 2\nleer |\n\n[Old Norse]\nhygge | not norse | 3\n");
  assert.deepEqual(W.map((e) => e.slice(0, 4)), [
    ["lambent", "softly glowing", 1, "english"],
    ["fernweh", "german · an ache", 2, "german"],
    ["hygge", "old norse · not norse", 3, "old norse"],
  ]);
  assert.deepEqual(math("|x| \\ge 0 | absolute value | 2\na=b | equal"), [["|x| \\ge 0", "absolute value", 2], ["a=b", "equal", 1]]);
});

test("every equation in math.txt is typeset in tex.js (if not: npm run tex)", () => {
  const T = {};
  vm.runInNewContext(read("js/scenes/tex.js"), { window: T });
  const have = new Set(T.RLTeX.map((m) => m.tex));
  const missing = math(read("data/flap/math.txt")).filter(([k]) => !have.has(k)).map(([k]) => k);
  assert.deepEqual(missing, []);
});
