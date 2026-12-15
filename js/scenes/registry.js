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
    { name: "1-0", group: "chess", hint: "famous games replayed, the opening named as it goes. click for the next game" },
    { name: "squares", group: "chess", hint: "a knight's tour above, eight queens below. the corner button sets the queens' pace; tap the tour's board to start it there", files: ["/js/scenes/queens.js?v=7", "/js/scenes/tour.js?v=9", "/js/scenes/squares.js?v=3"] },
    // words
    { name: "flap", group: "words", hint: "type any word to put it on the board" },
    { name: "crossword", group: "words", hint: "click an empty entry to fill it in", files: ["/js/scenes/crossword.js?v=9"] },
    { name: "verse", group: "words", hint: "poems written out by hand. click to finish the line", files: ["/js/scenes/verse.js?v=9"] },
    { name: "anagram", group: "words", hint: "same letters, new phrase. click to turn them over", preview: true, files: ["/js/scenes/anagram.js?v=4"] },
    { name: "numerals", group: "words", hint: "the time in ten number systems. the corner button counts aloud", files: ["/js/scenes/numerals.js?v=4"] },
    // math
    { name: "eigen", group: "math", hint: "the flow of a 2×2 matrix. click for a new one", files: ["/js/scenes/eigen.js?v=5"] },
    { name: "fourier", group: "math", hint: "circles drawing coastlines and letters. the slider sets how many", files: ["/js/scenes/glyphs.js?v=1", "/js/scenes/fourier.js?v=10"] },
    { name: "zeta", group: "math", hint: "ζ walked up the critical line, past a thousand. the corner button steps off it", files: ["/js/scenes/zeta.js?v=6"] },
    { name: "penrose", group: "math", hint: "an endless zoom into a tiling that never repeats. the corner button colors tiles by direction", files: ["/js/scenes/penrose.js?v=6"] },
    { name: "tonnetz", group: "math", hint: "chords walking euler's lattice. click a triangle; tempo bottom right", files: ["/js/scenes/tonnetz.js?v=10"] },
    { name: "pendulums", group: "math", hint: "a pendulum wave. click to let them go again; time bottom right", files: ["/js/scenes/pendulums.js?v=5"] },
    { name: "foucault", group: "math", hint: "a pendulum the earth turns under, at your latitude. click to let it go; drag the globe", files: ["/js/scenes/foucault.js?v=1"] },
    { name: "dragon", group: "math", hint: "curves that grow by copying themselves. click for the next", files: ["/js/scenes/dragon.js?v=5"] },
    { name: "ulam", group: "math", hint: "primes on a spiral. click to switch spirals", files: ["/js/scenes/ulam.js?v=3"] },
    // chance
    { name: "pi", group: "chance", hint: "five ways to find π: needles, polygons, colliding blocks, coprime pairs, and a rolling wheel", files: ["/js/scenes/pi.js?v=10"] },
    { name: "galton", group: "chance", hint: "a quincunx. hold the corner button for a stream" },
    { name: "shuffle", group: "chance", hint: "how many riffles mix a deck. click to hurry it", files: ["/js/scenes/shuffle.js?v=4"] },
    { name: "ruin", group: "chance", hint: "sixty gamblers on red. hover or tap a line to see whose it is; click for a new night", files: ["/js/scenes/ruin.js?v=3"] },
    // fields
    { name: "contour", group: "fields", hint: "a survey map that drifts. move the pointer to raise a hill", files: ["/js/scenes/contour.js?v=8"] },
    { name: "perlin", group: "fields", hint: "perlin noise taken apart. click a point to see its value made; the corner button adds octaves", files: ["/js/scenes/perlin.js?v=3"] },
    { name: "flow", group: "fields", hint: "one point followed through a 3d flow (lorenz, aizawa, thomas, halvorsen): the path, in the order it happens" },
    { name: "attractor", group: "fields", hint: "a 2d map applied to a cloud of points at once: where everything ends up, not how. click to grow another" },
    { name: "strata", group: "fields", hint: "gases settling by weight. click to vent a puff; the corner button sets the heat", files: ["/js/scenes/strata.js?v=6"] },
    { name: "life", group: "fields", hint: "conway's game of life. drag to bring cells alive; the corner button lets them decay" },
    { name: "thermal", group: "fields", hint: "a thermal camera on a smeared signal. click to change the palette" },
    { name: "home", group: "fields", hint: "the earth right now. drag to spin it; add your city bottom right", files: ["/js/scenes/home.js?v=11"] },
    // previews: only by ?bg= link, never in the picker or the b key
    { name: "palimpsest", group: "words", hint: "drag across the text to scrape back to earlier drafts", preview: true, files: ["/js/scenes/palimpsest.js?v=3"] },
    { name: "palimpsest-a", group: "words", hint: "a study for palimpsest", preview: true, files: ["/js/scenes/palimpsest-studies.js?v=2"] },
    { name: "palimpsest-b", group: "words", hint: "a study for palimpsest", preview: true, files: ["/js/scenes/palimpsest-studies.js?v=2"] },
    { name: "palimpsest-c", group: "words", hint: "a study for palimpsest", preview: true, files: ["/js/scenes/palimpsest-studies.js?v=2"] },
  ];
  window.RLRegistryExtras = { flap: ["/js/scenes/tex.js?v=3"] };   // typeset math on the board
})();
