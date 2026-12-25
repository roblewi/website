// node --test tests/sim.test.mjs: the math backgrounds' simulations, run without a browser.
// each scene file is loaded into a node:vm context with a seeded Math.random and a recording 2D
// context that rejects non-finite coordinates and any text containing undefined, null, or NaN.
// SIM_ROOT=<dir> runs the same tests against another checkout.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";

const ROOT = process.env.SIM_ROOT ? path.resolve(process.env.SIM_ROOT) : new URL("..", import.meta.url).pathname;
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const SHUF = (read("js/scenes.js").match(/^window\.RLShuffle = .*$/m) || ["globalThis.RLShuffle = (a) => a.sort(() => Math.random() - 0.5);"])[0].replace(/^window\./, "globalThis.");

// ---------- a 2D context that records what is drawn ----------
const BADTEXT = /undefined|null|NaN/;
function fakeCtx() {
  const log = { text: [], rects: [] };
  const state = { fillStyle: "#000" };
  const finite = (name, args) => args.forEach((a, i) => { if (typeof a === "number") assert.ok(Number.isFinite(a), `${name} arg ${i} is ${a}`); });
  const methods = {
    fillText(s, x, y) { finite("fillText", [x, y]); s = String(s); assert.ok(!BADTEXT.test(s), `drawn text: "${s}"`); log.text.push(s); },
    fillRect(x, y, w, h) { finite("fillRect", [x, y, w, h]); log.rects.push({ x, y, w, h, style: state.fillStyle }); },
    measureText(s) { return { width: String(s).length * 7 }; },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    getImageData(x, y, w, h) { return { data: new Uint8ClampedArray(Math.max(0, w * h * 4)) }; },
    createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
    setLineDash() {}, getLineDash() { return []; },
  };
  const ctx = new Proxy({}, {
    get(_, k) {
      if (k === "__log") return log;
      if (k in methods) return methods[k];
      if (k in state) return state[k];
      if (k === "canvas") return { width: 1, height: 1 };
      return (...args) => finite(String(k), args);
    },
    set(_, k, v) { state[k] = v; return true; },
  });
  return ctx;
}

// a stand-in DOM element: enough for the scene controls some backgrounds build
function el() {
  const e = { getContext: () => fakeCtx(), width: 0, height: 0, style: { setProperty() {} }, dataset: {}, hidden: false, value: "", textContent: "", innerHTML: "",
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, removeEventListener() {}, setAttribute() {}, removeAttribute() {},
    appendChild: (c) => c, append() {}, remove() {}, after() {}, before() {}, closest: () => null, focus() {}, getBoundingClientRect: () => ({ x: 0, y: 0, width: 0, height: 0, left: 0, top: 0, right: 0, bottom: 0 }) };
  e.querySelector = () => el(); e.querySelectorAll = () => [];
  return e;
}

// ---------- load scene files into a fresh browser-ish context ----------
function load(files, { seed = 1, bg = "", still = false } = {}) {
  const unlocked = [];
  const doc = {
    documentElement: { dataset: { bg }, classList: { contains: (c) => (c === "still" ? still : false), toggle() {}, add() {}, remove() {} }, style: { setProperty() {} } },
    createElement: () => el(),
    addEventListener() {}, body: el(), querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  const timers = [];                                       // delayed redraws are kept, not run
  const win = { RLScenes: {}, addEventListener() {}, devicePixelRatio: 1, RLGutter: (w) => Math.max(0, (w - 992) / 2 + 14), RLAch: { unlock: (id) => unlocked.push(id) },
    document: doc, console, Path2D: class {}, Image: class { constructor() { this.complete = false; } }, localStorage: { getItem: () => null, setItem() {} }, performance: { now: () => 0 },
    setTimeout: (fn, ms) => timers.push({ fn, ms }), clearTimeout() {}, RLLater: (fn, ms) => timers.push({ fn, ms, later: true }), RLStore: { get: () => null, set() {} }, MutationObserver: class { observe() {} disconnect() {} }, matchMedia: () => ({ matches: false, addEventListener() {} }) };
  win.window = win;                                        // window is the global object, as in a browser
  const ctx = vm.createContext(win);
  win.RLX = (e) => e.clientX; win.RLY = (e) => e.clientY;
  vm.runInContext(`(() => { let s = ${seed >>> 0} || 1; Math.random = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();`, ctx);
  vm.runInContext(SHUF, ctx);
  for (const f of files) vm.runInContext(read(f), ctx, { filename: f });
  return { win, ctx, unlocked, timers, rand: (fn) => { ctx.__r = fn; vm.runInContext("Math.random = __r", ctx); }, setBg: (b) => (doc.documentElement.dataset.bg = b) };
}
const sceneOf = (name, files, opts) => { const E = load(files, { bg: name, ...opts }); const s = E.win.RLScenes[name] || (E.win.RLParts && E.win.RLParts[name]); s._env = E; return s; };
function mount(s, w = 1440, h = 900) { const x = fakeCtx(); s.setup(x, w, h); return x; }
const texts = (x) => x.__log.text;
const clear = (x) => { x.__log.text.length = 0; x.__log.rects.length = 0; };

// ---------- the shared shuffle ----------
test("RLShuffle is uniform over the 6 orders of 3 items", () => {
  const E = load([]), counts = {};
  for (let i = 0; i < 60000; i++) { const k = E.ctx.RLShuffle([0, 1, 2]).join(""); counts[k] = (counts[k] || 0) + 1; }
  assert.equal(Object.keys(counts).length, 6);
  for (const k in counts) assert.ok(Math.abs(counts[k] - 10000) < 500, `${k}: ${counts[k]}`);
});
test("no scene sorts with a random comparator", () => {
  for (const f of ["anagram", "verse", "shuffle", "tour", "fourier", "crossword"]) assert.ok(!/sort\(\(\) => Math\.random/.test(read(`js/scenes/${f}.js`)), f);
});

// ---------- shuffle ----------
const SHUFFLE = ["js/scenes/shuffle.js"];
function shuffleIn(mode, seed = 1) {
  const s = sceneOf("shuffle", SHUFFLE, { seed }), x = mount(s);
  s.mode = mode; s.order = [mode, ...["riffle", "faro", "overhand", "piles"].filter((m) => m !== mode)];
  return [s, x];
}
const home = (d) => d.filter((c, i) => c === i).length;
const valid = (d) => { assert.equal(d.length, 52); assert.equal(new Set(d).size, 52); assert.ok(d.every((c) => Number.isInteger(c) && c >= 0 && c < 52)); };

test("every shuffled deck holds 52 different cards, in every mode, through a few cycles", () => {
  for (let seed = 1; seed <= 5; seed++) {
    const s = sceneOf("shuffle", SHUFFLE, { seed }); mount(s);
    for (let i = 0; i < 120; i++) { s.begin(i); valid(s.deck); valid(s.prev); }
  }
});
test("eight perfect out-faros restore the deck", () => {
  const [s, x] = shuffleIn("faro");
  for (let i = 0; i < 8; i++) s.begin(i);
  assert.equal(home(s.deck), 52); clear(x); s.draw(10);
  assert.ok(texts(x).includes("perfect out-faro 8 of 8")); assert.ok(texts(x).includes("in their starting place: 52 of 52"));
});
test("eight out-faros still restore the deck with motion switched off and on at every step", () => {
  for (let at = 0; at <= 8; at++) {
    const [s, x] = shuffleIn("faro");
    for (let i = 0; i < 8; i++) { if (i === at) { s.still(); s.still(); } if (s.k < 8) s.begin(i); }
    if (at === 8) s.still();
    while (s.k < 8) s.begin(99);
    assert.equal(s.mode, "faro"); assert.equal(home(s.deck), 52, `still() before faro ${at}`);
    clear(x); s.draw(10); assert.ok(texts(x).includes("in their starting place: 52 of 52"));
  }
});
test("motion toggled off and on mid-demonstration (through frame(t), as glitch.js runs it) keeps faro exact", () => {
  for (const offAt of [0, 1, 6, 14, 25]) {
    const [s] = shuffleIn("faro"); let t = 0, seen = null;
    const run = (sec) => { for (const end = t + sec; t < end; t += 1 / 30) { s.frame(t); valid(s.deck); if (s.mode === "faro" && s.k === 8) seen = home(s.deck); } };
    run(offAt); s.still(); s.still(); run(0.4); s.still(); run(60);
    assert.equal(seen, 52, `motion off at ${offAt} s`);
  }
});
test("still() uses the selected algorithm and repeated calls change nothing", () => {
  for (const mode of ["riffle", "faro", "overhand", "piles"]) {
    const [s] = shuffleIn(mode);
    s.still(); const d = [...s.deck], k = s.k, m = s.mode; s.still(); s.still();
    assert.deepEqual([...s.deck], d); assert.equal(s.k, k); assert.equal(s.mode, m); valid(s.deck);
    if (mode === "faro") { let e = [...Array(52).keys()]; for (let i = 0; i < k; i++) { const o = []; for (let j = 0; j < 26; j++) o.push(e[j], e[26 + j]); e = o; } assert.deepEqual(d, e); }
  }
});
test("shuffle zero has meaningful readouts in every mode", () => {
  for (const mode of ["riffle", "faro", "overhand", "piles"]) {
    const [s, x] = shuffleIn(mode); clear(x); s.draw(0);
    const T = texts(x).join(" | ");
    assert.ok(!/new-deck order again/.test(T), `${mode}: ${T}`);
    assert.ok(!/undefined/.test(T), `${mode}: ${T}`);
    if (mode === "overhand") assert.ok(/no packets yet/.test(T), T);
  }
});

test("the overhand readout says how much of the old order is left, and it's still a lot after twelve", () => {
  let sum = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const [s, x] = shuffleIn("overhand", seed); clear(x); s.draw(0);
    assert.ok(texts(x).some((t) => /^old order left: 100%/.test(t)), texts(x).join(" | "));
    for (let i = 0; i < 12; i++) s.begin(i);
    clear(x); s.draw(10);
    sum += +texts(x).join(" ").match(/old order left: (\d+)%/)[1];
  }
  assert.ok(sum / 40 > 65 && sum / 40 < 85, `mean ${sum / 40}`);      // 76% over many decks
});

// ---------- eigen ----------
test("dragging the dot on the trace-determinant plane picks the nearest matrix with that trace and determinant", () => {
  const s = sceneOf("eigen", ["js/scenes/eigen.js"]);
  let k = 7; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647, dist = (A, B) => Math.hypot(...A.flat().map((v, i) => v - B.flat()[i]));
  for (let n = 0; n < 300; n++) {
    const M = n < 3 ? [[[0, 0], [0, 0]], [[1, 0], [0, 1]], [[0, -1], [1, 0]]][n] : [0, 1].map(() => [0, 1].map(() => rnd() * 4 - 2));
    const tr = rnd() * 4 - 2, det = n % 5 ? rnd() * 4 - 1.5 : tr * tr / 4, N = s.reach(M, tr, det);
    assert.ok(Math.abs(N[0][0] + N[1][1] - tr) < 1e-9); assert.ok(Math.abs(N[0][0] * N[1][1] - N[0][1] * N[1][0] - det) < 1e-9);
    // no other matrix with the same trace and determinant is closer
    for (let j = 0; j < 200; j++) {
      const p = (rnd() - 0.5) * 6, b = (rnd() - 0.5) * 6; if (Math.abs(b) < 1e-3) continue;
      const O = [[tr / 2 + p, b], [(tr * tr / 4 - p * p - det) / b, tr / 2 - p]];
      assert.ok(dist(M, O) >= dist(M, N) - 1e-6, `${JSON.stringify(M)} -> ${JSON.stringify(N)}, but ${JSON.stringify(O)} is closer`);
    }
  }
});
test("a matrix set by hand stays for a minute, then the tour goes on", () => {
  const s = sceneOf("eigen", ["js/scenes/eigen.js"]); mount(s); s.frame(1); s.set([[0, 1], [-1, 0]]);
  for (let t = 2; t < 60; t += 5) { s.frame(t); assert.deepEqual(s.A.map((r) => [...r]), [[0, 1], [-1, 0]]); }
  s.frame(62); s.frame(68); assert.notDeepEqual(s.A.map((r) => [...r]), [[0, 1], [-1, 0]]);
});

// ---------- pi ----------
const PI = ["js/scenes/pi.js"];
test("colliding blocks count 31, 314, and 3141 collisions", () => {
  const s = sceneOf("pi", PI); mount(s); s.begin(2);
  const B = s.cur; assert.equal(B.name, "colliding blocks");
  for (const [k, n] of [[1, 31], [2, 314], [3, 3141]]) { B.k = k; B.start(); assert.equal(B.ev.length - 1, n, `mass 100^${k}`); for (const E of B.ev) for (const v of [E.t, E.a, E.b, E.v1, E.v2]) assert.ok(Number.isFinite(v)); }
});
for (const [w, h, label] of [[1440, 900, "desktop"], [390, 844, "phone"], [2560, 1440, "big screen"]]) {
  test(`pi blocks still frame keeps both blocks on screen (${label})`, () => {
    const s = sceneOf("pi", PI); const x = mount(s, w, h); s.begin(2); clear(x); s.still();
    const small = x.__log.rects.filter((r) => r.style === "rgba(242,239,230,0.85)"), big = x.__log.rects.filter((r) => r.style === "rgba(255,110,80,0.9)");
    assert.equal(small.length, 1, "small block drawn"); assert.equal(big.length, 1, "big block drawn");
    for (const r of [...small, ...big]) { assert.ok(r.x >= 0 && r.x + r.w <= w, `x ${r.x} in 0..${w}`); assert.ok(r.y >= 0 && r.y + r.h <= h); }
    assert.ok(texts(x).includes("3,141"), texts(x).join("|")); assert.ok(texts(x).some((t) => t === "π ≈ 3.141"));
  });
}
test("every pi method's still frame is finite and readable, twice over, and after motion resumes", () => {
  for (let m = 0; m < 5; m++) {
    const s = sceneOf("pi", PI, { seed: m + 3 }); const x = mount(s); s.begin(m);
    for (let t = 0; t < 3; t += 1 / 30) s.frame(t);      // part way through
    s.still(); s.still();
    for (let t = 3; t < 30; t += 1 / 30) s.frame(t);     // and on again
    assert.ok(texts(x).length > 0);
  }
});

// ---------- ulam ----------
const ULAM = ["js/scenes/ulam.js"];
test("ulam: a manual switch after 40 s holds for 14 s before switching back on its own", () => {
  const s = sceneOf("ulam", ULAM); mount(s, 240, 200);
  let t = 0; while (t < 40 || s.blend !== s.target) { s.frame(t); t += 1 / 30; }
  const was = s.sacks; s.toggle(); const at = t;
  assert.equal(s.flipAt, s.now); assert.ok(Math.abs(s.flipAt - at + 1 / 30) < 1e-6);
  for (; t < at + 13.9; t += 1 / 30) { s.frame(t); assert.equal(s.sacks, !was, `switched back at ${(t - at).toFixed(2)} s`); }
  for (; t < at + 16; t += 1 / 30) s.frame(t);
  assert.equal(s.sacks, was, "the automatic switch resumes after 14 s");
});
test("ulam: setup resets the switch timers", () => {
  const s = sceneOf("ulam", ULAM); const x = mount(s, 240, 200);
  for (let t = 0; t < 30; t += 1 / 30) s.frame(t); s.toggle();
  s.setup(x, 240, 200); assert.equal(s.flipAt, null); assert.equal(s.now, null); assert.equal(s.sacks, false);
});

test("ulam: euler's diagonal lights only the primes (n² + n + 41 fails from n = 40)", () => {
  const s = sceneOf("ulam", ULAM); const x = mount(s, 1440, 900); clear(x); s.draw(40000);
  const isPrime = (v) => { if (v < 2) return false; for (let d = 2; d * d <= v; d++) if (v % d === 0) return false; return true; };
  let primes = 0, composites = 0;
  for (let n = 0; n < 400; n++) { const v = n * n + n + 41; if (v <= 40000) isPrime(v) ? primes++ : composites++; }
  assert.ok(composites > 0, "the drawn range should include composite values");
  const lit = x.__log.rects.filter((r) => r.style === "#c8f169").length;
  assert.equal(lit, primes, `lit ${lit} euler squares, ${primes} of the values are prime`);
});

// ---------- pi: leaving frees the needles' layer ----------
test("pi: stop() frees the needles' full-screen layer, and coming back makes a new one", () => {
  const s = sceneOf("pi", PI); const x = mount(s); s.begin(0);
  const N = s.cur; assert.ok(N.layer, "needles draws on its own layer");
  s.stop(); assert.equal(N.layer, null);
  s.setup(x, 1440, 900); s.begin(0); assert.ok(N.layer); for (let t = 0; t < 2; t += 1 / 30) s.frame(t);
});

// ---------- ruin ----------
const RUIN = ["js/scenes/ruin.js"];
function ruinAt(bustAlsoOther) {
  const s = sceneOf("ruin", RUIN); mount(s);
  s.players.forEach((p) => { p.b = 10; }); s.players[0].b = 1; s.players[0].bet = 1;
  if (bustAlsoOther) s.players[5].b = 1;
  s._env.rand(() => 0.99);   // black: everyone loses a chip
  s.tick(); return s;
}
test("ruin: gold is first to go broke only when alone", () => {
  assert.equal(ruinAt(false).goldFirst, true);
  assert.equal(ruinAt(true).goldFirst, false, "a tie on the same spin is not 'before anyone else'");
});
test("ruin: every stake doubles up as often as the formula says, and the biggest most often", () => {
  const r = 19 / 18, th = (k) => (1 - r ** (10 / k)) / (1 - r ** (20 / k)); let last = 0;
  for (const k of [1, 2, 5, 10]) {
    const s = sceneOf("ruin", RUIN, { seed: 7 + k }); mount(s);
    if (k > 1) s.open(String(k)); assert.equal(s.stake, k); assert.equal(s.share(), k > 1 ? String(k) : "");
    for (let n = 0; n < 160; n++) { s.night(); while (s.players.some((p) => !p.end)) s.tick(); assert.ok(s.players.every((p) => p.b === 0 || p.b === 20)); }
    const { up, all } = s.total, se = Math.sqrt(0.25 / all);
    assert.equal(all, 160 * 59);
    assert.ok(Math.abs(up / all - th(k)) < 4 * se, `stake ${k}: ${up / all} against ${th(k)}`);
    assert.ok(th(k) > last); last = th(k);
    assert.equal(s._env.unlocked.includes("allin"), k === 10);
  }
  const s = sceneOf("ruin", RUIN); mount(s); s.open("3"); assert.equal(s.stake, 1, "only the stakes on the button");
});
test("ruin: the achievement fires only when its description holds", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = sceneOf("ruin", RUIN, { seed }); const x = mount(s);
    for (let t = 0; t < 400 && s.players.some((p) => !p.end); t += 0.5) s.frame(t);
    const g = s.players[0], others = s.players.filter((p) => !p.mart && p.end === "bust");
    const first = g.end === "bust" && others.every((p) => p.at > g.at);
    assert.equal(s._env.unlocked.includes("broke"), first, `seed ${seed}`);
    assert.ok(texts(x).length > 0);
  }
});

// ---------- galton ----------
const GALTON = ["js/scenes.js"];
function fall(s, balls) { const bins = new Array(s.R + 1).fill(0); s.N = balls; let n = 0; while (n < 4e5 && s.n < balls - 1) { s.tick(); n++; s.bins.forEach((v, k) => (bins[k] = v)); } return bins; }
const chi2 = (bins, law) => {                              // bins expecting fewer than five balls are pooled
  const n = bins.reduce((a, b) => a + b, 0); let c = 0, df = -1, o = 0, e = 0;
  bins.forEach((b, k) => { o += b; e += n * law[k]; if (e >= 5) { c += (o - e) ** 2 / e; df++; o = e = 0; } });
  return (c - df) / Math.sqrt(2 * df);
};
test("galton: the bins follow the law drawn over them, tilted, fair, or on pólya's urn", () => {
  for (const at of ["0.5", "0.23", "0.9", "polya"]) {
    const s = sceneOf("galton", GALTON, { seed: 9 }); s.open(at); mount(s); assert.equal(s.share(), at);
    const law = s.law(); assert.ok(Math.abs(law.reduce((a, b) => a + b, 0) - 1) < 1e-9);
    assert.ok(chi2(fall(s, 8000), law) < 4, at);
    // and the two laws really are different
    const other = sceneOf("galton", GALTON); other.open(at === "polya" ? "0.5" : "polya"); mount(other);
    assert.ok(chi2(s.bins, other.law()) > 50, at);
  }
  for (const bad of ["1", "0.99", "x", "0.5.5"]) { const s = sceneOf("galton", GALTON); s.open(bad); mount(s); assert.equal(s.share(), "", bad); }
});
test("galton: tilting empties the bins, stops at the ends, and every run draws cleanly", () => {
  const s = sceneOf("galton", GALTON), x = mount(s);
  for (let i = 0; i < 300; i++) s.frame(i);
  assert.ok(s.n > 0); s.tilt(0.71); assert.equal(s.n, 0); assert.equal(s.share(), "0.71"); assert.ok(!s._env.unlocked.length);
  s.tilt(3); assert.equal(s.p, 0.95); assert.deepEqual(s._env.unlocked, ["tilt"]);
  let urns = 0; for (let i = 0; i < 12000; i++) { const u = s.urn; s.frame(i); if (s.urn && !u) urns++; }
  assert.ok(urns > 0 && s.past.length > 3); assert.ok(texts(x).some((t) => /pólya/.test(t)));
  assert.ok(s.past.every((p) => Math.max(...p.bins) <= s.cap * 1.35), "no stack climbs into the pegs");
});

// ---------- knight's tour ----------
const TOUR = ["js/scenes/tour.js"];
const legal = (a, b) => { const dx = Math.abs(a % 8 - b % 8), dy = Math.abs(((a / 8) | 0) - ((b / 8) | 0)); return dx * dy === 2; };
test("every method's tour visits 64 different squares by legal knight moves", () => {
  const E = load(TOUR); const T = E.win.RLParts.tour;
  for (const m of ["warnsdorff", "roth", "posa", "backtrack"]) for (let start = 0; start < 64; start += 9) {
    const steps = T._search[m](start); if (!steps) continue;
    for (const S of steps) for (let i = 1; i < S.path.length; i++) assert.ok(legal(S.path[i - 1], S.path[i]), `${m} from ${start}: ${S.path[i - 1]}→${S.path[i]}`);
    const P = steps[steps.length - 1].path;
    assert.equal(P.length, 64); assert.equal(new Set(P).size, 64); assert.equal(P[0], start);
  }
});
test("a failed method falls back to warnsdorff and the readout says so", () => {
  const E = load(TOUR, { bg: "squares" }); const T = E.win.RLParts.tour; const x = fakeCtx();
  T.mode = "posa"; T.setup(x, 1440, 450);
  const posa = T._search.posa; T._search.posa = () => null;
  T.mode = "posa"; T.begin(0, 27);                       // d5
  assert.equal(T.mode, "warnsdorff"); assert.equal(T.start, 27);
  clear(x); T.draw(3, 1); assert.ok(texts(x).includes("warnsdorff's rule"), texts(x).join("|"));
  clear(x); T.still(); assert.ok(/from d5/.test(texts(x).join(" ")), texts(x).join("|"));
  T._search.posa = posa;
});

// ---------- queens ----------
test("eight queens finds 92 solutions in 12 symmetry classes", () => {
  const E = load(["js/scenes/queens.js"]); const Q = E.win.RLParts.queens; const x = fakeCtx();
  Q.setup(x, 1440, 450); Q.still();
  assert.equal(Q.sols.length, 92); assert.equal(Q.classes.size, 12);
  for (const c of Q.sols) { assert.equal(new Set(c).size, 8); for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) assert.notEqual(Math.abs(c[i] - c[j]), j - i); }
});

// ---------- anagram ----------
test("every anagram pair has exactly the same letters", () => {
  const src = read("js/scenes/anagram.js"), PAIRS = vm.runInNewContext(src.match(/const PAIRS = (\[[\s\S]*?\]\]);/)[1]);
  const freq = (s) => [...s.toLowerCase()].filter((c) => /\p{L}/u.test(c)).sort().join("");
  assert.ok(PAIRS.length > 20);
  for (const [a, b] of PAIRS) assert.equal(freq(a), freq(b), `${a} / ${b}`);
});

test("a tap on the tour's board starts there and restarts its clock", () => {
  const E = load(TOUR, { bg: "squares" }); const T = E.win.RLParts.tour; const x = fakeCtx();
  T.setup(x, 1440, 450);
  for (let t = 0; t < 12; t += 1 / 30) T.frame(t);
  const [cx, cy] = T.c(36); T.tap(cx, cy);
  assert.equal(T.start, 36); assert.ok(Math.abs(T.t0 - T.now) < 1e-9); assert.equal(T.steps[T.steps.length - 1].path[0], 36);
});

// ---------- sand ----------
const SAND = ["js/scenes/sand.js"];
test("sand: the order of toppling doesn't matter, and no grain is lost", () => {
  const { board, sweep, drop } = sceneOf("sand", SAND), a = board(40, 30, 0), b = board(40, 30, 0), n = 9000;
  drop(a, 14, 11, n); while (sweep(a));
  for (let i = 0; i < n; i++) { drop(b, 14, 11, 1); if (i % 7 === 0) sweep(b); } while (sweep(b));
  assert.deepEqual([...a.g], [...b.g]); assert.equal(a.topples, b.topples); assert.equal(a.fell, b.fell); assert.ok(a.fell > 0);
  assert.ok(a.g.every((v) => v >= 0 && v < 4)); assert.equal(a.g.reduce((s, v) => s + v, 0) + a.fell, n);
});
test("sand: the board it calls zero is the identity, and a quarter of it is enough to find it", () => {
  const { board, sweep } = sceneOf("sand", SAND), W = 24, H = 16;
  const rest = (b) => { b.box = [1, 1, b.W, b.H]; while (sweep(b)); return b; }, inside = (b, f) => { for (let y = 1; y <= b.H; y++) for (let x = 1; x <= b.W; x++) { const i = y * b.S + x; b.g[i] = f(b.g[i], i); } };
  const find = (b) => { rest(b); inside(b, (v) => 6 - v); return rest(b); }, zero = find(board(W, H, 6)), q = find(board(W / 2, H / 2, 6, true));
  for (let y = 1; y <= H; y++) for (let x = 1; x <= W; x++) assert.equal(zero.g[y * zero.S + x], q.g[Math.min(y, H + 1 - y) * q.S + Math.min(x, W + 1 - x)]);
  assert.equal(zero.topples, q.topples);
  for (let k = 0; k < 5; k++) {                      // a full board with extra grains on it settles to a pile that keeps coming back
    const p = board(W, H, 3); inside(p, (v, i) => v + ((i * (k + 3)) % 5)); rest(p); const was = [...p.g];
    inside(p, (v, i) => v + zero.g[i]); assert.deepEqual([...rest(p).g], was);
  }
});
test("sand: the straw needs one grain and a thousand topplings", () => {
  const s = sceneOf("sand", SAND); mount(s); s.begin("pile"); s.b = s.board(s.W, s.H, 3); s.b.box = [s.W, s.H, 0, 0];
  s.phase = "grown"; s.grain(700, 400, 1); for (let i = 0; i < 60; i++) s.step(1 / 30);
  assert.ok(s.last.one && s.last.n >= 1000); assert.ok(s._env.unlocked.includes("straw"));
});

// ---------- domino ----------
const DOMINO = ["js/scenes/domino.js"];
const cover = (T) => { const c = new Map(); let k = 0; T.t.forEach((d, i) => { if (!d) return; k++; for (const j of [i, i + (d <= 2 ? 1 : T.S)]) c.set(j, (c.get(j) || 0) + 1); }); return { k, c }; };
test("domino: every step is a tiling: each cell of the diamond covered once, and nothing outside it", () => {
  const { tiling, step } = sceneOf("domino", DOMINO), T = tiling(40);
  for (let n = 1; n <= 40; n++) {
    step(T, n % 2 ? 0.5 : 0.9); const { k, c } = cover(T); assert.equal(k, n * (n + 1)); assert.equal(c.size, 2 * n * (n + 1));
    for (const [i, m] of c) { assert.equal(m, 1); assert.ok(Math.abs(i % T.S + 0.5 - T.C) + Math.abs(Math.floor(i / T.S) + 0.5 - T.C) <= n); }
  }
});
test("domino: with a fair coin the 64 tilings of order 3 come up equally often", () => {
  const { tiling, step } = sceneOf("domino", DOMINO, { seed: 5 }), seen = new Map(), M = 19200;
  for (let i = 0; i < M; i++) { const T = tiling(3); step(T, 0.5); step(T, 0.5); step(T, 0.5); const s = T.t.join(""); seen.set(s, (seen.get(s) || 0) + 1); }
  assert.equal(seen.size, 64); const E = M / 64, chi = [...seen.values()].reduce((a, v) => a + (v - E) ** 2 / E, 0); assert.ok(chi < 103, `chi squared ${chi} on 63`);   // 1 in 1000
});
test("domino: outside the curve everything points one way, inside it doesn't, for both coins", () => {
  const { tiling, step } = sceneOf("domino", DOMINO, { seed: 2 }), n = 120;
  for (const p of [0.5, 0.75]) {
    const T = tiling(n); for (let i = 0; i < n; i++) step(T, p); let out = 0, stray = 0; const mid = [0, 0, 0, 0, 0];
    T.t.forEach((d, i) => {
      if (!d) return; const x = (i % T.S + (d <= 2 ? 1 : 0.5) - T.C) / n, y = (Math.floor(i / T.S) + (d <= 2 ? 0.5 : 1) - T.C) / n, r = x * x / (1 - p) + y * y / p;
      if (r < 0.25) mid[d]++;
      // which corner a point outside the curve is in: the curve touches the side x + y = 1 at (1 − p, p)
      if (r > 1.15) { out++; const top = Math.abs(y) / p > Math.abs(x) / (1 - p); if (d !== (top ? (y < 0 ? 1 : 2) : (x < 0 ? 3 : 4))) stray++; }
    });
    assert.ok(out > 1000); assert.ok(stray < out * 0.005, `${stray} of ${out}`); assert.ok(mid.slice(1).every((v) => v > 100), mid.join());
  }
});

// ---------- every scene, animated and still, switched back and forth part way through ----------
const SWEEP = [
  ["shuffle", SHUFFLE], ["pi", PI], ["ulam", ULAM], ["ruin", RUIN], ["anagram", ["js/scenes/anagram.js"]], ["verse", ["js/scenes/verse.js"]],
  ["pendulums", ["js/scenes/pendulums.js"]], ["sand", ["js/scenes/sand.js"]], ["domino", ["js/scenes/domino.js"]], ["squares", ["js/scenes/queens.js", "js/scenes/tour.js", "js/scenes/squares.js"]],
];
for (const [name, files] of SWEEP) {
  test(`${name}: finite drawing and clean text through motion on, off, and on again`, () => {
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const s = sceneOf(name, files); const x = mount(s, w, h);
      let t = 0; const run = (sec) => { for (const end = t + sec; t < end; t += 1 / 30) s.frame(t); };
      run(2.3); s.still(); s.still(); run(7.7); s.still(); run(25);
      if (s.resize) { s.resize(x, w * 0.8, h); run(1); s.still(); }
      assert.ok(texts(x).length > 0 || name === "pendulums");
    }
  });
}

test("pendulums: the captions name what the rows are doing, and the still frame shows all three", () => {
  const s = sceneOf("pendulums", ["js/scenes/pendulums.js"]); mount(s);
  const rows = (t) => { const p = Array.from({ length: 18 }, (_, k) => (((51 + k) * t / 60) % 1 + 1) % 1).sort((a, b) => a - b); return p.filter((v, i) => (i ? v - p[i - 1] : v + 1 - p[17]) > 0.02).length; };
  for (const [t, n, name] of [[30, 2, "in twos"], [20, 3, "in threes"], [40, 3, "in threes"], [15, 4, "in fours"], [45, 4, "in fours"], [0, 1, "all in step"], [60, 1, "all in step"]]) { assert.equal(rows(t), n); assert.equal(s.shape(t), name); }
  for (const t of [0.4, 7, 19, 21, 29, 33, 59.6]) assert.equal(s.shape(t), "pendulum wave", String(t));
  s.still(); assert.equal(s.shape(s.sim), "in threes");
  // each row lands on its own spot across the swing, so none hides behind another (at 20 exactly, two of them share one)
  const mean = (t, r) => [0, 1, 2, 3, 4, 5].reduce((a, i) => a + s.pos(r + 3 * i, t), 0) / 6, apart = (t) => { const m = [0, 1, 2].map((r) => mean(t, r)).sort((a, b) => a - b); return Math.min(m[1] - m[0], m[2] - m[1]); };
  assert.ok(apart(20) < 0.01); assert.ok(apart(s.sim) > 0.7, String(apart(s.sim)));
});

test("tonnetz: each move holds two voices and steps the third, and the voices stay in range", () => {
  const { lead } = sceneOf("tonnetz", ["js/scenes/tonnetz.js"]); let C = { root: 0, major: true }, v = lead(null, C), seen = 0; const steps = { P: 1, L: 1, R: 2 };
  const go = { P: (c) => ({ root: c.root, major: !c.major }), R: (c) => ({ root: (c.root + (c.major ? 9 : 3)) % 12, major: !c.major }), L: (c) => ({ root: (c.root + (c.major ? 4 : 8)) % 12, major: !c.major }) };
  let s = 1; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 6000; i++) {
    const m = "PLR"[(rnd() * 3) | 0]; C = go[m](C); const w = lead(v, C);
    assert.equal([...new Set(w.map((x) => x % 12))].sort((a, b) => a - b).join(), [C.root, (C.root + (C.major ? 4 : 3)) % 12, (C.root + 7) % 12].sort((a, b) => a - b).join(), "the right three notes");
    const d = w.map((x, k) => Math.abs(x - v[k])).sort((a, b) => a - b); assert.equal(d.slice(0, 2).join(), "0,0");
    if (d[2] < 9) { assert.equal(d[2], steps[m], m); seen++; } else assert.ok(d[2] >= 10);
    assert.ok(w.every((x) => x >= 50 && x <= 78), w.join()); v = w;
  }
  assert.ok(seen > 5400, `${seen} of 6000 were steps, the rest octave folds`);
});
