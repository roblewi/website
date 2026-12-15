// builds the gazetteer for the home background: every place in geonames (via the all-the-cities
// npm package, cc-by geonames.org) with at least 10,000 people.
//   data/cities.txt     id, name, country, admin code; biggest first. the page loads it for the
//                       city box, only when someone starts typing
//   worker/cities.txt   id, lat, lon, name, country, admin. the worker's whitelist: it stores a
//                       city only if its id is here, so nothing a visitor types is ever kept
// usage: node scripts/build-cities.cjs <path to node_modules/all-the-cities>
const fs = require("fs"), path = require("path");
const cities = require(path.resolve(process.argv[2]));
const clean = (s) => String(s).replace(/[\t\n\r]/g, " ").trim();
const list = cities.filter((c) => c.population >= 10000)
  .sort((a, b) => b.population - a.population);
const root = path.join(__dirname, "..");
fs.writeFileSync(path.join(root, "data/cities.txt"),
  list.map((c) => [c.cityId, clean(c.name), c.country, c.country === "US" ? c.adminCode : ""].join("\t")).join("\n") + "\n");
fs.writeFileSync(path.join(root, "worker/cities.txt"),
  "\n" + list.map((c) => [c.cityId, c.loc.coordinates[1].toFixed(3), c.loc.coordinates[0].toFixed(3), clean(c.name), c.country, c.country === "US" ? c.adminCode : ""].join("\t")).join("\n") + "\n");
console.log(list.length, "places");
