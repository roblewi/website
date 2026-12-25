/*
 * registry.js: every background, in picker order, with what the picker shows (group, a one-line
 * hint; thumbnails are img/bg/<name>.webp) and the files that make it. glitch.js loads a scene's
 * files the first time it's shown and never before, so a page only fetches what it draws. opening
 * the picker loads thumbnails, not scenes. a scene with no files lives in scenes.js, flow.js,
 * attractor.js, or glitch.js (thermal), which every page loads.
 *
 * adding a scene: put it in js/scenes/<name>.js (it sets window.RLScenes[name]), add a line here,
 * and a thumbnail. changing one: bump its ?v= here. a scene loaded the old way, with its own
 * <script> tag, still works and shows up under "more".
 * extras: files a scene wants but can draw without, fetched once the page has loaded.
 */
(function () {
  "use strict";
  window.RLRegistry = [
    // chess
    { name: "1-0", group: "chess", hint: "famous games replayed, the opening named as it goes" },
    { name: "squares", group: "chess", hint: "a knight's tour above, eight queens below", files: ["/js/scenes/queens.js?v=7", "/js/scenes/tour.js?v=9", "/js/scenes/squares.js?v=3"] },
    // words
    { name: "flap", group: "words", hint: "a split-flap board of rare words and equations" },
    { name: "crossword", group: "words", hint: "a crossword that goes on forever", files: ["/js/scenes/crossword.js?v=10"] },
    { name: "verse", group: "words", hint: "poems written out by hand", files: ["/js/scenes/verse.js?v=9"] },
    { name: "anagram", group: "words", hint: "same letters, new phrase", preview: true, files: ["/js/scenes/anagram.js?v=4"] },
    { name: "numerals", group: "words", hint: "the time in ten number systems", files: ["/js/scenes/numerals.js?v=4"] },
    // math
    { name: "eigen", group: "math", hint: "the flow of a 2×2 matrix", files: ["/js/scenes/eigen.js?v=6"] },
    { name: "fourier", group: "math", hint: "circles drawing coastlines and letters", files: ["/js/scenes/glyphs.js?v=1", "/js/scenes/fourier.js?v=10"] },
    { name: "zeta", group: "math", hint: "ζ walked up the critical line, past a thousand", files: ["/js/scenes/zeta.js?v=6"] },
    { name: "penrose", group: "math", hint: "an endless zoom into a tiling that never repeats", files: ["/js/scenes/penrose.js?v=7"] },
    { name: "tonnetz", group: "math", hint: "chords walking euler's lattice", files: ["/js/scenes/tonnetz.js?v=11"] },
    { name: "pendulums", group: "math", hint: "a pendulum wave", files: ["/js/scenes/pendulums.js?v=6"] },
    { name: "foucault", group: "math", hint: "a pendulum the earth turns under, at your latitude", files: ["/js/scenes/foucault.js?v=3"] },
    { name: "dragon", group: "math", hint: "curves that grow by copying themselves", files: ["/js/scenes/dragon.js?v=7"] },
    { name: "sand", group: "math", hint: "one grain too many", files: ["/js/scenes/sand.js?v=1"] },
    { name: "domino", group: "math", hint: "random tilings that freeze at the corners", files: ["/js/scenes/domino.js?v=1"] },
    { name: "ulam", group: "math", hint: "primes on a spiral", files: ["/js/scenes/ulam.js?v=4"] },
    // chance
    { name: "pi", group: "chance", hint: "seven ways to find π: needles, polygons, colliding blocks, coprime pairs, a rolling wheel, the agm, and lattice points", files: ["/js/scenes/pi.js?v=13"] },
    { name: "galton", group: "chance", hint: "a quincunx" },
    { name: "shuffle", group: "chance", hint: "how many riffles mix a deck", files: ["/js/scenes/shuffle.js?v=5"] },
    { name: "ruin", group: "chance", hint: "sixty gamblers on red", files: ["/js/scenes/ruin.js?v=4"] },
    // fields
    { name: "contour", group: "fields", hint: "a survey map that drifts", files: ["/js/scenes/contour.js?v=11"] },
    { name: "perlin", group: "fields", hint: "perlin noise taken apart", files: ["/js/scenes/perlin.js?v=3"] },
    { name: "flow", group: "fields", hint: "one point followed through a 3d flow (lorenz, aizawa, thomas, halvorsen): the path, in the order it happens" },
    { name: "attractor", group: "fields", hint: "a 2d map applied to a cloud of points at once: where everything ends up, not how" },
    { name: "strata", group: "fields", hint: "gases settling by weight", files: ["/js/scenes/strata.js?v=7"] },
    { name: "life", group: "fields", hint: "conway's game of life" },
    { name: "thermal", group: "fields", hint: "a thermal camera on a smeared signal" },
    { name: "earth", group: "fields", hint: "the earth right now, lit by the sun, with cities visitors have added", files: ["/js/scenes/earth.js?v=16"] },
    // previews: only by ?bg= link, never in the picker or the b key
    { name: "palimpsest", group: "words", hint: "earlier drafts under the text", preview: true, files: ["/js/scenes/palimpsest.js?v=3"] },
    { name: "palimpsest-a", group: "words", hint: "a study for palimpsest", preview: true, files: ["/js/scenes/palimpsest-studies.js?v=2"] },
    { name: "palimpsest-b", group: "words", hint: "a study for palimpsest", preview: true, files: ["/js/scenes/palimpsest-studies.js?v=2"] },
    { name: "palimpsest-c", group: "words", hint: "a study for palimpsest", preview: true, files: ["/js/scenes/palimpsest-studies.js?v=2"] },
  ];
  window.RLRegistryExtras = { flap: ["/js/scenes/tex.js?v=3"] };   // typeset math on the board
})();
