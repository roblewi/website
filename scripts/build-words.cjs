// builds data/words.txt: the english words flap will write when a visitor types one.
//
//   node scripts/build-words.cjs <2of12id.txt> <ldnoobw-en.txt>
//
// sources
//   2of12id.txt   12dicts (alt12dicts), by Alan Beale, public domain:
//                 https://raw.githubusercontent.com/en-wl/wordlist/v1/alt12dicts/2of12id.txt
//                 each line is a headword, its part of speech, and its inflected forms; all of them count
//   ldnoobw-en    "List of Dirty, Naughty, Obscene, and Otherwise Bad Words", CC BY 4.0:
//                 https://raw.githubusercontent.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words/master/en
//                 every single-word entry is taken out, with its common endings
//   EXTRA below   slurs the blocklist misses that 12dicts has; checked by hand, kept here so the list
//                 rebuilds the same way. words that are mostly ordinary (cracker, fairy, spade) stay
//
// the output is one lowercase word per line, sorted. js/eggs.js fetches it whole, once, the first time
// someone types on flap; the typed word itself never leaves the page.
const fs = require("fs"), path = require("path");
const [dictPath, badPath] = process.argv.slice(2);
if (!dictPath || !badPath) { console.error("usage: node scripts/build-words.cjs <2of12id.txt> <ldnoobw-en.txt>"); process.exit(1); }

const words = new Set();
for (const line of fs.readFileSync(dictPath, "utf8").split(/\r?\n/)) {
  for (let tok of line.split(/\s+/)) {
    tok = tok.replace(/^[~(){}!@|+?\-]+|[~(){}!@|+?\-:,]+$/g, "").toLowerCase();
    if (/^[a-z][a-z'-]*[a-z]$/.test(tok)) words.add(tok);
  }
}

const EXTRA = ["chink", "coolie", "dyke", "gook", "gringo", "gyp", "gypped", "gypsy", "gypsies", "homo", "honky", "hunky",
  "jewed", "kraut", "mongoloid", "mulatto", "queer", "redskin", "retard", "retarded", "squaw"];
const ENDINGS = ["", "s", "es", "ed", "d", "ing", "er", "ers", "y", "ies", "ier", "iest", "ish", "head", "heads", "hole", "holes"];
let cut = 0;
const bad = fs.readFileSync(badPath, "utf8").split(/\r?\n/).map((s) => s.trim().toLowerCase()).filter(Boolean).concat(EXTRA);
for (const b of bad) {
  const stems = new Set([b.replace(/\s+/g, ""), b.replace(/\s+/g, "-")]);
  if (!/\s/.test(b)) stems.add(b);
  for (const s of stems) for (const e of ENDINGS) if (words.delete(s + e)) cut++;
}

// ordinary words the endings above catch by accident (butt + er, spic + y, cock + ed): put back
const KEEP = ["butter", "butters", "buttes", "butted", "butting", "spices", "spiced", "spicing", "spicy", "spicier", "spiciest",
  "monger", "mongers", "dicker", "dickers", "cocked", "cocking", "cocky", "cockier", "cockiest", "escort", "escorts", "escorted",
  "escorting", "domination", "dominations", "fingering", "fingerings", "snowballing", "vibratory", "spunky", "spunkier", "spunkiest"];
for (const k of KEEP) words.add(k);

const out = [...words].sort();
fs.writeFileSync(path.join(__dirname, "..", "data", "words.txt"), out.join("\n") + "\n");
console.log(`${out.length} words (${cut} taken out by the blocklist)`);
