// Renders the math shown on the flap board to SVG once, so the site needs no TeX library at runtime.
// The equations, their glosses, and how rare each one is live in flap-math.cjs.
// Glyph outlines are shared: each one is stored once in G, and each formula refers to them by id
// (flap's texImg puts the ones a formula needs back into its svg).
// Usage: (cd somewhere with mathjax-full installed) node /path/to/build-tex.cjs > js/scenes/tex.js
const { mathjax } = require("mathjax-full/js/mathjax.js");
const { TeX } = require("mathjax-full/js/input/tex.js");
require("mathjax-full/js/input/tex/AllPackages.js");
const { SVG } = require("mathjax-full/js/output/svg.js");
const { liteAdaptor } = require("mathjax-full/js/adaptors/liteAdaptor.js");
const { RegisterHTMLHandler } = require("mathjax-full/js/handlers/html.js");
const F = require("./flap-math.cjs");
const adaptor = liteAdaptor(); RegisterHTMLHandler(adaptor);
const doc = mathjax.document("", { InputJax: new TeX({ packages: ["base", "ams"] }), OutputJax: new SVG({ fontCache: "local" }) });
const G = {}, seen = new Set();
const out = F.map(([tex, g, t]) => {
  if (seen.has(tex)) throw new Error("duplicate: " + tex); seen.add(tex);
  const node = doc.convert(tex, { display: true });
  let svg = adaptor.innerHTML(node);
  if (/data-mjx-error|merror/.test(svg)) throw new Error("tex error: " + tex);
  const w = parseFloat(/width="([\d.]+)ex"/.exec(svg)[1]), h = parseFloat(/height="([\d.]+)ex"/.exec(svg)[1]);
  svg = svg.replace(/<defs>([\s\S]*?)<\/defs>/, (_, d) => {
    d.replace(/<path id="MJX-\d+-([^"]+)" d="([^"]*)"[^>]*>(<\/path>)?/g, (_, id, p) => { G[id] = p; return ""; });
    return "";
  });
  svg = svg.replace(/xlink:href="#MJX-\d+-/g, 'href="#').replace(/ xmlns:xlink="[^"]*"/, "")
    .replace(/ (role|focusable|aria-hidden|style)="[^"]*"/g, "").replace(/ data-[a-z-]+="[^"]*"/g, "").replace(/<title>[\s\S]*?<\/title>/g, "");
  return { tex, g, t, w, h, svg };
});
process.stdout.write("/* math for the flap board, typeset by mathjax at build time (scripts/build-tex.cjs from scripts/flap-math.cjs).\n * g is the gloss, t the tier (1 common, 3 rare); glyph outlines are shared in RLTeXGlyphs. */\n" +
  "window.RLTeXGlyphs = " + JSON.stringify(G) + ";\nwindow.RLTeX = " + JSON.stringify(out) + ";\n");
