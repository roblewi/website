/* what the things on the boards mean. hover (or tap) a word or an equation on flap, or the shape on
 * fourier, and a note says what it is; words with plain letters, russian included, can also be typed.
 * keys are exactly as the boards show them. */
(function () {
  "use strict";
  // flap's words and equations carry their own glosses (js/flapwords.js, js/scenes/tex.js). these are
  // the rest: words that can be typed but are kept off the board (some are from my poems, some are
  // longing words the board has enough of)
  const G = {
    "sehnsucht": "german · a deep, wistful longing",
    "dor": "romanian · longing for someone or somewhere",
    "añoranza": "spanish · longing, nostalgia",
    "hiraeth": "welsh · homesickness for a home you can't return to",
    "ossuary": "a place where bones are kept",
    "dogsbody": "someone given all the drudge work",
    "vestibule": "an entrance hall",
    "tchotchkes": "small trinkets",
    "gelid": "icy; extremely cold",
    "vestige": "a trace of something that's gone",
    "theseus": "whose ship, replaced plank by plank, is a puzzle about identity",
    "pyrrhic": "won at too great a cost",
    "bezels": "the rims that hold a gem, a watch face, or a screen",
    "detritus": "debris",
    "bazaar": "a market of stalls",
    "emaciated": "abnormally thin",
    "bombilla": "spanish · the metal straw for drinking mate",
  };
  const lists = () => { (window.RLFlap || []).forEach(([k, g]) => { G[k] = g; }); (window.RLFlapMath || []).forEach(([k, g]) => { G[k] = g; }); };
  lists(); window.addEventListener("rl-flapwords", lists);     // the lists arrive a moment after the page
  // equations' glosses come with tex.js, which loads after the page does: picked up the first time they're asked for
  let texIn = false;
  const tex = () => { if (!texIn && window.RLTeX) { texIn = true; window.RLTeX.forEach((m) => { if (m.g && !has(m.tex)) G[m.tex] = m.g; }); } };
  const has = (k) => Object.prototype.hasOwnProperty.call(G, k);
  const stress = (g) => g.replace(/(.)\u0301/g, '<span class="st">$1</span>');
  window.RLGloss = {
    get: (k) => { tex(); return k && has(k) ? stress(G[k]) : null; },
    add(k, g) { if (k && g && !has(k)) G[k] = g; },
    isTex: (k) => /[\\^_=]/.test(k || ""),
    // single plain words (latin or cyrillic letters) are also typeable
    typeable: () => Object.keys(G).filter((k) => /^[a-zа-яё]{4,}$/.test(k)),
    say(k) { tex(); const g = G[k]; return g == null ? null : g; },
  };
})();
