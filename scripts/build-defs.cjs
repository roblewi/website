// builds data/defs/<letter>.json: a short definition for each word in data/words.txt, so a word a visitor
// writes on flap can show what it means on hover, the way flap's own words do.
//
//   node scripts/build-defs.cjs <wordnet dict folder> <2of12id.txt> <ldnoobw-en.txt>
//
// sources
//   WordNet 3.1, Princeton University (license in data/defs/LICENSE, which has to travel with the files):
//     https://wordnetcode.princeton.edu/wn3.1.dict.tar.gz   (the "dict" folder inside)
//   2of12id.txt and ldnoobw-en: see scripts/build-words.cjs. 12dicts says which headword an inflected
//     form belongs to (ran → run); the blocklist drops any definition that uses one of its words
//
// each word gets the definition of its most common sense (the part of speech whose first sense has the
// highest tagged count), without wordnet's example sentences. an inflected form gets its headword's,
// marked "run: ...". the files are split by first letter so a hover fetches about 1/26 of them, once.
const fs = require("fs"), path = require("path");
const [wn, idPath, badPath] = process.argv.slice(2);
if (!wn || !idPath || !badPath) { console.error("usage: node scripts/build-defs.cjs <wordnet dict> <2of12id.txt> <ldnoobw-en.txt>"); process.exit(1); }
const root = path.join(__dirname, "..");
const words = fs.readFileSync(path.join(root, "data", "words.txt"), "utf8").split("\n").filter(Boolean);
const bad = fs.readFileSync(badPath, "utf8").split(/\r?\n/).map((s) => s.trim().toLowerCase()).filter((s) => s && !/\s/.test(s));
const badRe = new RegExp("\\b(" + bad.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")\\b", "i");

// wordnet: lemma → [{ count, gloss }] per part of speech, most common first
const POS = { noun: "n", verb: "v", adj: "a", adv: "r" };
const senses = new Map();
for (const p of Object.keys(POS)) {
  const data = fs.readFileSync(path.join(wn, "data." + p));
  const gloss = (off) => {
    let end = data.indexOf(10, off); const line = data.toString("utf8", off, end);
    const g = line.slice(line.indexOf("| ") + 2);
    return g.split(/;\s*"/)[0].replace(/\s*;\s*$/, "").trim();   // the definition, without the quoted examples
  };
  for (const line of fs.readFileSync(path.join(wn, "index." + p), "utf8").split("\n")) {
    if (!line || line.startsWith(" ")) continue;
    const f = line.trim().split(" "), lemma = f[0], nsyn = +f[2], np = +f[3], tagged = +f[5 + np];
    const first = +f[6 + np];
    if (!nsyn || !/^[a-z][a-z'-]*$/.test(lemma)) continue;
    const L = senses.get(lemma) || []; L.push({ count: tagged, gloss: gloss(first), p }); senses.set(lemma, L);
  }
}
const best = (lemma) => {
  const L = senses.get(lemma); if (!L) return null;
  return L.slice().sort((a, b) => b.count - a.count)[0].gloss;
};

// 12dicts: inflected form → headword
const head = new Map();
for (const line of fs.readFileSync(idPath, "utf8").split(/\r?\n/)) {
  const toks = line.split(/\s+/).map((t) => t.replace(/^[~(){}!@|+?\-]+|[~(){}!@|+?\-:,]+$/g, "").toLowerCase()).filter(Boolean);
  if (!toks.length) continue;
  for (const t of toks.slice(1)) if (/^[a-z][a-z'-]*$/.test(t) && !head.has(t)) head.set(t, toks[0]);
}

const out = {}; let n = 0, dropped = 0;
for (const w of words) {
  // an inflected form reads as its headword first (running → run, not the football play)
  let lemma = head.has(w) && senses.has(head.get(w)) ? head.get(w) : w, g = best(lemma);
  if (!g) continue;
  if (badRe.test(g)) { dropped++; continue; }
  g = g.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));   // the hover tip sets it as html
  const k = w[0]; (out[k] = out[k] || {})[w] = lemma === w ? g : lemma + ": " + g; n++;
}
const dir = path.join(root, "data", "defs"); fs.mkdirSync(dir, { recursive: true });
let bytes = 0;
for (const [k, o] of Object.entries(out)) { const s = JSON.stringify(o); fs.writeFileSync(path.join(dir, k + ".json"), s); bytes += s.length; }
console.log(`${n} of ${words.length} words defined in ${Object.keys(out).length} files, ${(bytes / 1e6).toFixed(1)} MB (${dropped} definitions dropped by the blocklist)`);
