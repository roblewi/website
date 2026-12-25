/* achievements: the things a visitor can find on this site. progress lives in localStorage only
 * ("rl-ach"); nothing leaves the browser. other scripts call RLAch.unlock(id). /achievements lists them. */
(function () {
  "use strict";
  const LIST = [
    // [id, name, hint (shown while locked), how (shown once found)]
    ["switch", "change of scenery", "the header has a button that isn't a page.", "switched the background."],
    ["picker", "catalogue", "that button opens something.", "opened the background picker."],
    ["scrape", "underneath", "some text has an earlier version under it.", "scraped a palimpsest back to an earlier draft."],
    ["explore", "nothing in the way", "put the page away for a while.", "explored a background with the page out of the way."],
    ["exposed", "long exposure", "explore has a camera. leave the shutter open.", "held the shutter open for ten seconds."],
    ["ten", "window shopping", "ten of them, at least.", "saw ten backgrounds."],
    ["all", "grand tour", "every last one.", "saw every background."],
    ["summon", "summoner", "type a background's name.", "typed a background's name to jump to it."],
    ["word", "lexicon", "anfractuous, for instance. type it.", "made a rare word define itself."],
    ["words", "word hoard", "find five different words.", "made five rare words define themselves."],
    ["rosetta", "rosetta", "some words on the board can't be typed. hover one.", "hovered a word in another script."],
    ["qed", "q.e.d.", "hover an equation.", "hovered an equation and got its name."],
    ["shiny", "shiny", "on flap, one word in a hundred is special. keep watching.", "saw a shiny word land on flap."],
    ["board", "departures", "on flap, a hundred different words.", "saw a hundred different words land on flap."],
    ["midnight", "auld lang syne", "on flap, stay up on december 31.", "watched the board turn over to a new year."],
    ["keys", "rtfm", "a single key will tell you the rest.", "pressed ? for the keys."],
    ["still", "stillness", "make it all stop.", "turned the motion off."],
    ["rainbow", "no leprechauns here", "the name in the corner, nineteen times, quickly.", "clicked the name nineteen times."],
    ["flip", "транслит", "the two letters in the corner. hover.", "turned rl into рл."],
    ["melt", "meltdown", "move slowly across a big title.", "melted a title."],
    ["console", "under the hood", "the console has a greeting, and a function.", "called hello() in the console."],
    ["poke", "hands on", "the background is not just to look at.", "clicked a background."],
    ["pokes", "tinkerer", "and not just one of them. ten.", "clicked ten different backgrounds."],
    ["drop", "galton's assistant", "on galton, the corner button. hold it.", "dropped balls on galton."],
    ["tilt", "tilt", "on galton, lean on the machine.", "tipped the galton board as far as it goes."],
    ["listen", "turn it up", "the header has one more switch. it starts off.", "turned the sound on."],
    ["earful", "earful", "with the sound on, listen to ten backgrounds.", "heard ten backgrounds."],
    ["sound", "tonnetz, aloud", "on tonnetz, with the sound on.", "heard the chords."],
    ["presto", "presto", "on tonnetz, change the tempo.", "sped up (or slowed down) the chords."],
    ["thermal", "false color", "on thermal, click.", "changed the thermal palette."],
    ["palette", "colorist", "on thermal, a palette of your own.", "published a thermal palette."],
    ["fourier", "convergence", "on fourier, take the circles away.", "drew a shape with one circle."],
    ["ghosts", "sixth sense", "on fourier, there's more than one shape if you ask.", "turned the ghosts on."],
    ["broke", "first one out", "on ruin, keep an eye on the gold line.", "watched the martingale player go broke before anyone else."],
    ["allin", "all in", "on ruin, stop nibbling.", "bet the whole stack on one spin."],
    ["comeback", "comeback kid", "on ruin, find the player who came back from the brink.", "followed the night's biggest comeback."],
    ["mate", "1-0", "watch a famous game to the very end.", "watched a famous game to its result."],
    ["builder", "constructor", "on crossword, see how it's made. all of it.", "watched a crossword fill the page from nothing."],
    ["fence", "on the fence", "on eigen, find the line between spinning and not.", "balanced a matrix between a spiral and a node."],
    ["sigma", "off the line", "on zeta, step off one half.", "moved zeta off the critical line."],
    ["aloud", "раз, два, три", "on numerals, the corner button.", "counted the seconds aloud in eight languages."],
    ["boil", "heat death", "on strata, turn the heat all the way up.", "heated the gases until the layers mixed."],
    ["penrose", "five-fold", "on penrose, the corner button.", "colored the penrose tiles by direction."],
    ["instep", "in step", "on pendulums, wait for the whole minute.", "watched the pendulums fall back into step."],
    ["straw", "the last straw", "on sand, one grain can do it.", "set off a thousand topplings with a single grain."],
    ["arctic", "north of 66", "on domino, wait for the corners to freeze.", "watched a random tiling grow its arctic circle."],
    ["pegs", "eppur si muove", "on foucault, let the pendulum knock down every peg.", "watched the floor turn under a pendulum until every peg fell."],
    ["chime", "carillon", "on pendulums, turn the sound on.", "heard the pendulums play."],
    ["home", "you are here", "on earth, put your city on the map.", "added a city to the map for everyone."],
    ["null", "null island", "on earth, where bad data ends up.", "found 0°, 0°."],
    ["dead", "what have you done?", "on life, the corner button. then wait.", "let every cell on life die."],
    ["fbm", "octaves", "on perlin, the corner button.", "stacked octaves of perlin noise into fractal noise."],
    ["fiveways", "seven ways round", "on pi, see every way of finding π.", "watched all seven ways to π."],
    ["noodles", "al dente", "on pi, bend the needles.", "threw buffon's noodles."],
    ["queens", "ninety-two", "on squares, let the queens finish their search.", "watched every solution to eight queens turn up."],
    ["paper", "homework", "one of the links on the home page is a problem set.", "opened problems and explorations."],
    ["pages", "cartographer", "every page in the nav.", "visited home, about, projects, and contact."],
    ["lost", "lost", "go somewhere that doesn't exist.", "found the 404 page."],
    ["owl", "night owl", "visit between 1 and 5 in the morning.", "visited in the small hours."],
    ["found", "meta", "you're looking at it.", "found this page."],
    ["done", "completionist", "everything else.", "found everything."],
  ];
  // on a phone there's no hovering and no keyboard, so the hints say what to tap instead
  if (matchMedia("(hover: none), (pointer: coarse)").matches) {
    const T = {
      summon: "you don't need the button. hold a finger on the background and type its name.",
      word: "anfractuous, for instance. hold a finger on the background and write it.",
      rosetta: "some words on the board can't be typed. tap one.",
      qed: "tap an equation.",
      keys: "hold a finger on the background, then ask the question mark.",
      rainbow: "the letters in the corner, nineteen times, quickly.",
      flip: "the two letters in the corner. tap.",
      melt: "tap a big title.",
      console: "the console has a greeting. no console on a phone? hold the background and say hello.",
      thermal: "on thermal, tap.",
    };
    LIST.forEach((a) => { if (T[a[0]]) a[2] = T[a[0]]; });
  }
  const KEY = "rl-ach";
  // saved state is whatever the browser kept: take only well-formed parts, so a bad value can't stop the page
  const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } };
  const strings = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
  let S = load();
  const got = {};
  if (S.got && typeof S.got === "object" && !Array.isArray(S.got)) for (const k in S.got) if (typeof S.got[k] === "string") got[k] = S.got[k];
  S.got = got; S.bgs = strings(S.bgs); S.pokes = strings(S.pokes); S.words = strings(S.words); S.pages = strings(S.pages); S.days = strings(S.days);
  const was = (b) => (b === "globe" || b === "home" ? "earth" : b);   // globe was renamed home, then earth
  S.bgs = [...new Set(S.bgs.map(was))]; S.pokes = [...new Set(S.pokes.map(was))];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const byId = Object.fromEntries(LIST.map((a) => [a[0], a]));
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

  let toastEl = null, hide = 0;
  function toast(a) {
    if (!document.body) { document.addEventListener("DOMContentLoaded", () => toast(a), { once: true }); return; }
    if (!toastEl) {
      toastEl = document.createElement("div"); toastEl.className = "toast ach";
      toastEl.setAttribute("role", "status"); toastEl.setAttribute("aria-live", "polite");
      toastEl.addEventListener("click", (e) => {
        if (e.target.closest(".toast-x")) { clearTimeout(hide); toastEl.classList.remove("on"); return; }
        location.href = "/achievements";
      });
      document.body.appendChild(toastEl);
    }
    const n = LIST.filter((x) => S.got[x[0]]).length;
    toastEl.innerHTML = `<button type="button" class="toast-x" aria-label="close" title="close">×</button><small>found · ${n}/${LIST.length}</small><br><b>${a[1]}</b> · ${a[3]}`;
    toastEl.classList.add("on");
    clearTimeout(hide); hide = setTimeout(() => toastEl.classList.remove("on"), 5200);
  }
  function unlock(id) {
    const a = byId[id]; if (!a || S.got[id]) return false;
    S.got[id] = today(); save();
    if (document.documentElement.dataset.page === "achievements" && window.RLAchRender) window.RLAchRender();
    toast(a);
    const rest = LIST.filter((x) => x[0] !== "done" && !S.got[x[0]]);
    if (!rest.length && !S.got.done) setTimeout(() => unlock("done"), 5600);
    return true;
  }
  function add(list, v) { if (list.includes(v)) return false; list.push(v); save(); return true; }

  // per-visit bookkeeping
  const page = document.documentElement.dataset.page || "";
  if (page && add(S.pages, page)) {}
  if (["home", "about", "projects", "contact"].every((p) => S.pages.includes(p))) unlock("pages");
  if (page === "404") unlock("lost");
  if (page === "achievements") unlock("found");
  const h = new Date().getHours(); if (h >= 1 && h < 5) unlock("owl");
  // if a find was retired after someone had everything else, completionist still arrives
  if (!S.got.done && !LIST.some((x) => x[0] !== "done" && !S.got[x[0]])) setTimeout(() => unlock("done"), 1500);

  // backgrounds seen: watch the data-bg attribute that glitch.js keeps current
  const root = document.documentElement;
  let first = null;
  function seen() {
    const bg = root.dataset.bg; if (!bg) return;
    if (first === null) first = bg; else if (bg !== first) unlock("switch");
    add(S.bgs, bg);
    const all = window.RLModes || [];
    if (S.bgs.length >= 10) unlock("ten");
    if (all.length && all.every((m) => S.bgs.includes(m))) unlock("all");
  }
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.attributeName === "data-bg") { if (m.oldValue) add(S.bgs, m.oldValue); seen(); }
      if (m.attributeName === "class") {
        if (root.classList.contains("rainbow")) unlock("rainbow");
      }
    }
  }).observe(root, { attributes: true, attributeFilter: ["data-bg", "class"], attributeOldValue: true });
  seen();

  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("a,button");
    if (!t) return;
    if (t.id === "motion-toggle") setTimeout(() => { if (root.classList.contains("still")) unlock("still"); }, 0);
    if (t.matches && t.matches('a[href*="problems-and-explorations"]')) unlock("paper");
    if (t.id === "scene-act") { if (root.dataset.bg === "galton") unlock("drop"); }
  }, true);
  document.addEventListener("pointerdown", (e) => {
    if (e.target.id === "scene-act" && root.dataset.bg === "galton") unlock("drop");
    if (root.classList.contains("still") || !e.target.closest || e.target.closest("a,button,input,textarea,select,label,.panel,header,.toast,.scene-ctl")) return;
    const bg = root.dataset.bg; if (!bg) return;
    unlock("poke");
    if (bg === "thermal") unlock("thermal");
    if (add(S.pokes, bg) && S.pokes.length >= 10) unlock("pokes");
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "m" && !e.ctrlKey && !e.metaKey) setTimeout(() => { if (root.classList.contains("still")) unlock("still"); }, 0);
  });

  window.hello = function () { unlock("console"); return "hello. you found the console. there's a list of everything else at /achievements."; };
  window.RLAch = {
    unlock, list: LIST, state: () => S,
    word(w) { add(S.words, w); unlock("word"); if (S.words.length >= 5) unlock("words"); },
    reset() { S = { got: {}, bgs: [], pokes: [], words: [], pages: [], days: [] }; save(); },
  };
})();
