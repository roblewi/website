// latitude of each IANA time zone's principal city, for the foucault background's first guess at
// where a visitor is (no permission prompt; "here" asks for the real thing). reads the tz database
// shipped with the os (zone.tab for coordinates, tzdata.zi for old names that link to them) and
// rewrites the TZ table in js/scenes/foucault.js between its /*tz*/ markers.
// usage: node scripts/build-tzlat.cjs [/usr/share/zoneinfo]
const fs = require("fs"), path = require("path");
const dir = process.argv[2] || "/usr/share/zoneinfo";
const lat = {};
for (const line of fs.readFileSync(path.join(dir, "zone.tab"), "utf8").split("\n")) {
  if (!line || line[0] === "#") continue;
  const [, co, name] = line.split("\t"), m = co.match(/^([+-])(\d\d)(\d\d)(\d\d)?/);
  lat[name] = (m[1] === "-" ? -1 : 1) * (+m[2] + +m[3] / 60 + (+m[4] || 0) / 3600);
}
for (const line of fs.readFileSync(path.join(dir, "tzdata.zi"), "utf8").split("\n")) {
  const p = line.split(" ");
  if (p[0] === "L" && lat[p[1]] !== undefined && lat[p[2]] === undefined) lat[p[2]] = lat[p[1]];
}
// grouped by region so the table stays small: {"America":"New_York:40.7,..."}
const g = {};
for (const n of Object.keys(lat).sort()) {
  const i = n.indexOf("/"), reg = i < 0 ? "" : n.slice(0, i), rest = i < 0 ? n : n.slice(i + 1);
  (g[reg] = g[reg] || []).push(rest + ":" + Math.round(lat[n] * 10) / 10);
}
const out = {}; for (const k in g) out[k] = g[k].join(",");
const file = path.join(__dirname, "..", "js", "scenes", "foucault.js"), src = fs.readFileSync(file, "utf8");
const next = src.replace(/\/\*tz\*\/[\s\S]*?\/\*\/tz\*\//, "/*tz*/" + JSON.stringify(out) + "/*/tz*/");
fs.writeFileSync(file, next);
console.log(Object.keys(lat).length + " zones, " + JSON.stringify(out).length + " bytes");
