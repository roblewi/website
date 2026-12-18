// The equations on the flap board, as [tex, gloss, tier], read from data/flap/math.txt with the same
// parser the site uses (js/flapwords.js). build-tex.cjs typesets them into js/scenes/tex.js.
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(root, "js/flapwords.js"), "utf8"), { window, console });
module.exports = window.RLFlapParse.math(fs.readFileSync(path.join(root, "data/flap/math.txt"), "utf8"));
