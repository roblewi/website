/*
 * zeta: the riemann zeta function walked up the critical line. as t climbs, ζ(½ + it) traces loops in
 * the complex plane, and every so often one of them runs straight through 0: a nontrivial zero. riemann
 * guessed in 1859 that all of them sit on this line. every zero up to height 3·10¹² has been checked and does
 * (platt and trudgian, 2021); for all of them it is still unproved. computed
 * live (euler–maclaurin, eight bernoulli terms). the corner button steps off the line to σ = 0.7 or 0.3,
 * where the same loops come close to 0 but, at any height drawn here, never touch it. it climbs to
 * t = 1000 (649 zeros), keeping the last 100 units of t on screen and zooming out as |ζ| grows, then
 * fades and starts again from 0.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "zeta", BG = "#0b0807";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const TMAX = 1000, DT = 0.01, SPEED = 1.6, WIN = 100, AHEAD = 2, FADE = 2.5;
  const SIGMAS = [0.5, 0.7, 0.3], FIT = { 0.5: 4.5, 0.7: 3.5, 0.3: 6 };   // largest |ζ| below t = 100, which the view is sized for
  const INK = [253, 236, 214], PAL = [[150, 52, 22], [232, 120, 52], [246, 190, 98], [255, 236, 200]];
  // the titles, typeset by mathjax at build time (same method as js/scenes/tex.js)
  const TEX = [{"w": 8.984, "h": 2.737, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"8.984ex\" height=\"2.737ex\" viewBox=\"0 -864.9 3971 1209.9\"><g stroke=\"currentColor\" fill=\"currentColor\" stroke-width=\"0\" transform=\"scale(1,-1)\"><g><g><path d=\"M296 643Q298 704 324 704Q342 704 342 687Q342 682 339 664T336 633Q336 623 337 618T338 611Q339 612 341 612Q343 614 354 616T374 618L384 619H394Q471 619 471 586Q467 548 386 546H372Q338 546 320 564L311 558Q235 506 175 398T114 190Q114 171 116 155T125 127T137 104T153 86T171 72T192 61T213 53T235 46T256 39L322 16Q389 -10 389 -80Q389 -119 364 -154T300 -202Q292 -204 274 -204Q247 -204 225 -196Q210 -192 193 -182T172 -167Q167 -159 173 -148Q180 -139 191 -139Q195 -139 221 -153T283 -168Q298 -166 310 -152T322 -117Q322 -91 302 -75T250 -51T183 -29T116 4T65 62T44 160Q44 287 121 410T293 590L302 595Q296 613 296 643Z\"></path></g><g transform=\"translate(471,0)\"><path d=\"M94 250Q94 319 104 381T127 488T164 576T202 643T244 695T277 729T302 750H315H319Q333 750 333 741Q333 738 316 720T275 667T226 581T184 443T167 250T184 58T225 -81T274 -167T316 -220T333 -241Q333 -250 318 -250H315H302L274 -226Q180 -141 137 -14T94 250Z\"></path></g><g transform=\"translate(860,0)\"><g><g transform=\"translate(220,394) scale(0.707)\"><path d=\"M213 578L200 573Q186 568 160 563T102 556H83V602H102Q149 604 189 617T245 641T273 663Q275 666 285 666Q294 666 302 660V361L303 61Q310 54 315 52T339 48T401 46H427V0H416Q395 3 257 3Q121 3 100 0H88V46H114Q136 46 152 46T177 47T193 50T201 52T207 57T213 61V578Z\"></path></g><g transform=\"translate(220,-345) scale(0.707)\"><path d=\"M109 429Q82 429 66 447T50 491Q50 562 103 614T235 666Q326 666 387 610T449 465Q449 422 429 383T381 315T301 241Q265 210 201 149L142 93L218 92Q375 92 385 97Q392 99 409 186V189H449V186Q448 183 436 95T421 3V0H50V19V31Q50 38 56 46T86 81Q115 113 136 137Q145 147 170 174T204 211T233 244T261 278T284 308T305 340T320 369T333 401T340 431T343 464Q343 527 309 573T212 619Q179 619 154 602T119 569T109 550Q109 549 114 549Q132 549 151 535T170 489Q170 464 154 447T109 429Z\"></path></g><rect width=\"553.6\" height=\"60\" x=\"120\" y=\"220\"></rect></g></g><g transform=\"translate(1875.8,0)\"><path d=\"M56 237T56 250T70 270H369V420L370 570Q380 583 389 583Q402 583 409 568V270H707Q722 262 722 250T707 230H409V-68Q401 -82 391 -82H389H387Q375 -82 369 -68V230H70Q56 237 56 250Z\"></path></g><g transform=\"translate(2876,0)\"><path d=\"M184 600Q184 624 203 642T247 661Q265 661 277 649T290 619Q290 596 270 577T226 557Q211 557 198 567T184 600ZM21 287Q21 295 30 318T54 369T98 420T158 442Q197 442 223 419T250 357Q250 340 236 301T196 196T154 83Q149 61 149 51Q149 26 166 26Q175 26 185 29T208 43T235 78T260 137Q263 149 265 151T282 153Q302 153 302 143Q302 135 293 112T268 61T223 11T161 -11Q129 -11 102 10T74 74Q74 91 79 106T122 220Q160 321 166 341T173 380Q173 404 156 404H154Q124 404 99 371T61 287Q60 286 59 284T58 281T56 279T53 278T49 278T41 278H27Q21 284 21 287Z\"></path></g><g transform=\"translate(3221,0)\"><path d=\"M26 385Q19 392 19 395Q19 399 22 411T27 425Q29 430 36 430T87 431H140L159 511Q162 522 166 540T173 566T179 586T187 603T197 615T211 624T229 626Q247 625 254 615T261 596Q261 589 252 549T232 470L222 433Q222 431 272 431H323Q330 424 330 420Q330 398 317 385H210L174 240Q135 80 135 68Q135 26 162 26Q197 26 230 60T283 144Q285 150 288 151T303 153H307Q322 153 322 145Q322 142 319 133Q314 117 301 95T267 48T216 6T155 -11Q125 -11 98 4T59 56Q57 64 57 83V101L92 241Q127 382 128 383Q128 385 77 385H26Z\"></path></g><g transform=\"translate(3582,0)\"><path d=\"M60 749L64 750Q69 750 74 750H86L114 726Q208 641 251 514T294 250Q294 182 284 119T261 12T224 -76T186 -143T145 -194T113 -227T90 -246Q87 -249 86 -250H74Q66 -250 63 -250T58 -247T55 -238Q56 -237 66 -225Q221 -64 221 250T66 725Q56 737 55 738Q55 746 60 749Z\"></path></g></g></g></svg>"}, {"w": 10.08, "h": 2.262, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"10.08ex\" height=\"2.262ex\" viewBox=\"0 -750 4455.4 1000\"><g stroke=\"currentColor\" fill=\"currentColor\" stroke-width=\"0\" transform=\"scale(1,-1)\"><g><g><path d=\"M296 643Q298 704 324 704Q342 704 342 687Q342 682 339 664T336 633Q336 623 337 618T338 611Q339 612 341 612Q343 614 354 616T374 618L384 619H394Q471 619 471 586Q467 548 386 546H372Q338 546 320 564L311 558Q235 506 175 398T114 190Q114 171 116 155T125 127T137 104T153 86T171 72T192 61T213 53T235 46T256 39L322 16Q389 -10 389 -80Q389 -119 364 -154T300 -202Q292 -204 274 -204Q247 -204 225 -196Q210 -192 193 -182T172 -167Q167 -159 173 -148Q180 -139 191 -139Q195 -139 221 -153T283 -168Q298 -166 310 -152T322 -117Q322 -91 302 -75T250 -51T183 -29T116 4T65 62T44 160Q44 287 121 410T293 590L302 595Q296 613 296 643Z\"></path></g><g transform=\"translate(471,0)\"><path d=\"M94 250Q94 319 104 381T127 488T164 576T202 643T244 695T277 729T302 750H315H319Q333 750 333 741Q333 738 316 720T275 667T226 581T184 443T167 250T184 58T225 -81T274 -167T316 -220T333 -241Q333 -250 318 -250H315H302L274 -226Q180 -141 137 -14T94 250Z\"></path></g><g transform=\"translate(860,0)\"><path d=\"M96 585Q152 666 249 666Q297 666 345 640T423 548Q460 465 460 320Q460 165 417 83Q397 41 362 16T301 -15T250 -22Q224 -22 198 -16T137 16T82 83Q39 165 39 320Q39 494 96 585ZM321 597Q291 629 250 629Q208 629 178 597Q153 571 145 525T137 333Q137 175 145 125T181 46Q209 16 250 16Q290 16 318 46Q347 76 354 130T362 333Q362 478 354 524T321 597Z\"></path><path d=\"M78 60Q78 84 95 102T138 120Q162 120 180 104T199 61Q199 36 182 18T139 0T96 17T78 60Z\" transform=\"translate(500,0)\"></path><path d=\"M55 458Q56 460 72 567L88 674Q88 676 108 676H128V672Q128 662 143 655T195 646T364 644H485V605L417 512Q408 500 387 472T360 435T339 403T319 367T305 330T292 284T284 230T278 162T275 80Q275 66 275 52T274 28V19Q270 2 255 -10T221 -22Q210 -22 200 -19T179 0T168 40Q168 198 265 368Q285 400 349 489L395 552H302Q128 552 119 546Q113 543 108 522T98 479L95 458V455H55V458Z\" transform=\"translate(778,0)\"></path></g><g transform=\"translate(2360.2,0)\"><path d=\"M56 237T56 250T70 270H369V420L370 570Q380 583 389 583Q402 583 409 568V270H707Q722 262 722 250T707 230H409V-68Q401 -82 391 -82H389H387Q375 -82 369 -68V230H70Q56 237 56 250Z\"></path></g><g transform=\"translate(3360.4,0)\"><path d=\"M184 600Q184 624 203 642T247 661Q265 661 277 649T290 619Q290 596 270 577T226 557Q211 557 198 567T184 600ZM21 287Q21 295 30 318T54 369T98 420T158 442Q197 442 223 419T250 357Q250 340 236 301T196 196T154 83Q149 61 149 51Q149 26 166 26Q175 26 185 29T208 43T235 78T260 137Q263 149 265 151T282 153Q302 153 302 143Q302 135 293 112T268 61T223 11T161 -11Q129 -11 102 10T74 74Q74 91 79 106T122 220Q160 321 166 341T173 380Q173 404 156 404H154Q124 404 99 371T61 287Q60 286 59 284T58 281T56 279T53 278T49 278T41 278H27Q21 284 21 287Z\"></path></g><g transform=\"translate(3705.4,0)\"><path d=\"M26 385Q19 392 19 395Q19 399 22 411T27 425Q29 430 36 430T87 431H140L159 511Q162 522 166 540T173 566T179 586T187 603T197 615T211 624T229 626Q247 625 254 615T261 596Q261 589 252 549T232 470L222 433Q222 431 272 431H323Q330 424 330 420Q330 398 317 385H210L174 240Q135 80 135 68Q135 26 162 26Q197 26 230 60T283 144Q285 150 288 151T303 153H307Q322 153 322 145Q322 142 319 133Q314 117 301 95T267 48T216 6T155 -11Q125 -11 98 4T59 56Q57 64 57 83V101L92 241Q127 382 128 383Q128 385 77 385H26Z\"></path></g><g transform=\"translate(4066.4,0)\"><path d=\"M60 749L64 750Q69 750 74 750H86L114 726Q208 641 251 514T294 250Q294 182 284 119T261 12T224 -76T186 -143T145 -194T113 -227T90 -246Q87 -249 86 -250H74Q66 -250 63 -250T58 -247T55 -238Q56 -237 66 -225Q221 -64 221 250T66 725Q56 737 55 738Q55 746 60 749Z\"></path></g></g></g></svg>"}, {"w": 10.08, "h": 2.262, "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"10.08ex\" height=\"2.262ex\" viewBox=\"0 -750 4455.4 1000\"><g stroke=\"currentColor\" fill=\"currentColor\" stroke-width=\"0\" transform=\"scale(1,-1)\"><g><g><path d=\"M296 643Q298 704 324 704Q342 704 342 687Q342 682 339 664T336 633Q336 623 337 618T338 611Q339 612 341 612Q343 614 354 616T374 618L384 619H394Q471 619 471 586Q467 548 386 546H372Q338 546 320 564L311 558Q235 506 175 398T114 190Q114 171 116 155T125 127T137 104T153 86T171 72T192 61T213 53T235 46T256 39L322 16Q389 -10 389 -80Q389 -119 364 -154T300 -202Q292 -204 274 -204Q247 -204 225 -196Q210 -192 193 -182T172 -167Q167 -159 173 -148Q180 -139 191 -139Q195 -139 221 -153T283 -168Q298 -166 310 -152T322 -117Q322 -91 302 -75T250 -51T183 -29T116 4T65 62T44 160Q44 287 121 410T293 590L302 595Q296 613 296 643Z\"></path></g><g transform=\"translate(471,0)\"><path d=\"M94 250Q94 319 104 381T127 488T164 576T202 643T244 695T277 729T302 750H315H319Q333 750 333 741Q333 738 316 720T275 667T226 581T184 443T167 250T184 58T225 -81T274 -167T316 -220T333 -241Q333 -250 318 -250H315H302L274 -226Q180 -141 137 -14T94 250Z\"></path></g><g transform=\"translate(860,0)\"><path d=\"M96 585Q152 666 249 666Q297 666 345 640T423 548Q460 465 460 320Q460 165 417 83Q397 41 362 16T301 -15T250 -22Q224 -22 198 -16T137 16T82 83Q39 165 39 320Q39 494 96 585ZM321 597Q291 629 250 629Q208 629 178 597Q153 571 145 525T137 333Q137 175 145 125T181 46Q209 16 250 16Q290 16 318 46Q347 76 354 130T362 333Q362 478 354 524T321 597Z\"></path><path d=\"M78 60Q78 84 95 102T138 120Q162 120 180 104T199 61Q199 36 182 18T139 0T96 17T78 60Z\" transform=\"translate(500,0)\"></path><path d=\"M127 463Q100 463 85 480T69 524Q69 579 117 622T233 665Q268 665 277 664Q351 652 390 611T430 522Q430 470 396 421T302 350L299 348Q299 347 308 345T337 336T375 315Q457 262 457 175Q457 96 395 37T238 -22Q158 -22 100 21T42 130Q42 158 60 175T105 193Q133 193 151 175T169 130Q169 119 166 110T159 94T148 82T136 74T126 70T118 67L114 66Q165 21 238 21Q293 21 321 74Q338 107 338 175V195Q338 290 274 322Q259 328 213 329L171 330L168 332Q166 335 166 348Q166 366 174 366Q202 366 232 371Q266 376 294 413T322 525V533Q322 590 287 612Q265 626 240 626Q208 626 181 615T143 592T132 580H135Q138 579 143 578T153 573T165 566T175 555T183 540T186 520Q186 498 172 481T127 463Z\" transform=\"translate(778,0)\"></path></g><g transform=\"translate(2360.2,0)\"><path d=\"M56 237T56 250T70 270H369V420L370 570Q380 583 389 583Q402 583 409 568V270H707Q722 262 722 250T707 230H409V-68Q401 -82 391 -82H389H387Q375 -82 369 -68V230H70Q56 237 56 250Z\"></path></g><g transform=\"translate(3360.4,0)\"><path d=\"M184 600Q184 624 203 642T247 661Q265 661 277 649T290 619Q290 596 270 577T226 557Q211 557 198 567T184 600ZM21 287Q21 295 30 318T54 369T98 420T158 442Q197 442 223 419T250 357Q250 340 236 301T196 196T154 83Q149 61 149 51Q149 26 166 26Q175 26 185 29T208 43T235 78T260 137Q263 149 265 151T282 153Q302 153 302 143Q302 135 293 112T268 61T223 11T161 -11Q129 -11 102 10T74 74Q74 91 79 106T122 220Q160 321 166 341T173 380Q173 404 156 404H154Q124 404 99 371T61 287Q60 286 59 284T58 281T56 279T53 278T49 278T41 278H27Q21 284 21 287Z\"></path></g><g transform=\"translate(3705.4,0)\"><path d=\"M26 385Q19 392 19 395Q19 399 22 411T27 425Q29 430 36 430T87 431H140L159 511Q162 522 166 540T173 566T179 586T187 603T197 615T211 624T229 626Q247 625 254 615T261 596Q261 589 252 549T232 470L222 433Q222 431 272 431H323Q330 424 330 420Q330 398 317 385H210L174 240Q135 80 135 68Q135 26 162 26Q197 26 230 60T283 144Q285 150 288 151T303 153H307Q322 153 322 145Q322 142 319 133Q314 117 301 95T267 48T216 6T155 -11Q125 -11 98 4T59 56Q57 64 57 83V101L92 241Q127 382 128 383Q128 385 77 385H26Z\"></path></g><g transform=\"translate(4066.4,0)\"><path d=\"M60 749L64 750Q69 750 74 750H86L114 726Q208 641 251 514T294 250Q294 182 284 119T261 12T224 -76T186 -143T145 -194T113 -227T90 -246Q87 -249 86 -250H74Q66 -250 63 -250T58 -247T55 -238Q56 -237 66 -225Q221 -64 221 250T66 725Q56 737 55 738Q55 746 60 749Z\"></path></g></g></g></svg>"}];
  const titles = TEX.map((m) => {
    const im = new Image();
    im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(m.svg.replace(/currentColor/g, `rgb(${INK})`));
    return { im, w: m.w, h: m.h };
  });

  // ζ(σ + it) by euler–maclaurin summation, N ≈ t/2 terms: good to ~1e-9 at any height drawn here
  const B = [1 / 6, -1 / 30, 1 / 42, -1 / 30, 5 / 66, -691 / 2730, 7 / 6, -3617 / 510];
  const FACT = [2, 24, 720, 40320, 3628800, 479001600, 87178291200, 20922789888000];
  const LOG = [0], AMP = {};                          // log n and n^-σ, kept as the climb needs more terms
  function zeta(sig, t) {
    const N = Math.max(12, Math.ceil(Math.abs(t) / 2) + 10);
    const A = AMP[sig] || (AMP[sig] = [0]);
    while (LOG.length < N) LOG.push(Math.log(LOG.length));
    while (A.length < N) A.push(Math.exp(-sig * LOG[A.length]));
    let re = 0, im = 0;
    for (let n = 1; n < N; n++) { const a = A[n], l = LOG[n]; re += a * Math.cos(t * l); im -= a * Math.sin(t * l); }
    const L = Math.log(N), aN = Math.exp(-sig * L), cN = Math.cos(t * L) * aN, sN = -Math.sin(t * L) * aN;   // N^-s
    const nr = N * cN, ni = N * sN, dr = sig - 1, dd = dr * dr + t * t;                                       // N^(1-s) / (s-1)
    re += (nr * dr + ni * t) / dd; im += (ni * dr - nr * t) / dd;
    re += cN / 2; im += sN / 2;
    let pr = sig, pi = t, qr = cN / N, qi = sN / N;                                                         // s(s+1)…, N^(-s-2k+1)
    for (let k = 0; k < 8; k++) {
      const c = B[k] / FACT[k];
      re += c * (pr * qr - pi * qi); im += c * (pr * qi + pi * qr);
      const a1 = sig + 2 * k + 1, a2 = sig + 2 * k + 2;
      const r1 = pr * a1 - pi * t, i1 = pr * t + pi * a1; pr = r1 * a2 - i1 * t; pi = r1 * t + i1 * a2;
      qr /= N * N; qi /= N * N;
    }
    return [re, im];
  }
  function golden(f, a, b) {                          // minimise f on [a, b]
    const g = (Math.sqrt(5) - 1) / 2;
    let c = b - g * (b - a), d = a + g * (b - a), fc = f(c), fd = f(d);
    for (let i = 0; i < 40; i++) { if (fc < fd) { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); } }
    return (a + b) / 2;
  }
  // the path is computed a little ahead of the pen, in chunks, so the climb has no ceiling. each path
  // keeps its own copy of where the zeros are: it watches |ζ(½ + it)| over the same stretch of t, and
  // every dip that refines to 0 is a zero (on the line it is the pass itself; off it, the closest pass
  // within ±0.4 of it is what gets listed)
  const cache = {};
  function makePath(sig, i0) {
    return { sig, i0, n: i0, re: [], im: [], mod: [], lmod: sig === 0.5 ? null : [], blk: [], scan: i0 + 1, zs: [], zi: 0, near: [] };
  }
  function path(sig, T) {                             // the line from 0 (it numbers the zeros), the others over [T - WIN, T]
    const need = sig === 0.5 ? 0 : Math.max(0, Math.round((T - WIN) / DT));
    let P = cache[sig];
    if (!P || P.i0 > need) P = cache[sig] = makePath(sig, need);
    extend(P, T);
    return P;
  }
  const absAt = (sig, t) => Math.hypot(...zeta(sig, t));
  function extend(P, T) {
    const want = Math.round((T + AHEAD) / DT), on = !P.lmod;
    if (P.n >= want) return;
    const end = want + Math.round(4 / DT);            // compute a few units past what is needed
    for (let i = P.n; i < end; i++) {
      const t = i * DT, z = zeta(P.sig, t), m = Math.hypot(z[0], z[1]), j = i - P.i0;
      P.re[j] = z[0]; P.im[j] = z[1]; P.mod[j] = m;
      if (!on) { const Q = cache[0.5]; P.lmod[j] = Q && i >= Q.i0 && i < Q.n ? Q.mod[i - Q.i0] : absAt(0.5, t); }
      const b = Math.floor(j / 100); P.blk[b] = Math.max(P.blk[b] || 0, m);
    }
    P.n = end;
    const L = on ? P.mod : P.lmod;
    for (; P.scan < P.n - 1; P.scan++) {               // dips of |ζ(½ + it)| that reach 0
      const j = P.scan - P.i0; if (j < 1) continue;
      if (L[j] < L[j - 1] && L[j] <= L[j + 1] && L[j] < 0.5) {
        const t0 = golden((t) => absAt(0.5, t), (P.scan - 1) * DT, (P.scan + 1) * DT);
        if (absAt(0.5, t0) < 1e-3) P.zs.push(t0);
      }
    }
    for (; P.zi < P.zs.length; P.zi++) {               // and what the curve does near each one
      const t0 = P.zs[P.zi], c = Math.round(t0 / DT);
      if (on) { P.near.push({ t: t0, m: absAt(0.5, t0) }); continue; }
      if (c + 41 >= P.n) break;                       // not enough of the path past it yet
      let best = c;
      for (let i = Math.max(P.i0 + 1, c - 40); i < c + 40; i++) if (P.mod[i - P.i0] < P.mod[best - P.i0]) best = i;
      const t = golden((s) => absAt(P.sig, s), Math.max(0, (best - 1) * DT), (best + 1) * DT);
      const prev = P.near[P.near.length - 1];
      if (!prev || Math.abs(prev.t - t) > 0.02) P.near.push({ t, m: absAt(P.sig, t) });   // two zeros close together can share one pass
    }
  }

  const scene = {
    accent: "#f0a45a", bg: BG,
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h; this.G = Math.max(0, (w - 992) / 2 + 14); this.tall = w < 700 || this.G < 150;
      const full = document.documentElement.classList.contains("exploring") && w >= 700;   // explore: the whole screen
      this.si = this.si || 0; this.P = path(SIGMAS[this.si], this.t || 0); this.zoom = this.zoom || 1;
      this.base = full ? Math.min(w * 0.1, h * 0.19) : this.tall ? Math.min(w * 0.16, h * 0.07) : Math.min(w * 0.065, h * 0.13);
      this.ox = full ? w * 0.36 : this.tall ? w * 0.3 : Math.max(this.base * 1.5, this.G * 0.52);
      this.oy = this.tall && !full ? h * 0.7 : h * 0.5;
      if (full) { this.tall = false; this.G = Math.min(this.G || 300, w * 0.24); }   // the zeros list sits in the right quarter
      if (this.t == null) { this.t = 0; this.t0 = null; }
      this.flash = [];
    },
    col(u, a) {
      const k = Math.min(PAL.length - 2, Math.floor(u * (PAL.length - 1))), f = u * (PAL.length - 1) - k;
      return `rgba(${PAL[k].map((v, i) => Math.round(v + (PAL[k + 1][i] - v) * f))},${a})`;
    },
    draw(now) {
      const { x, w, h, ox, oy } = this, sig = SIGMAS[this.si], on = sig === 0.5, T = this.t;
      const P = this.P = path(sig, T), unit = this.base * this.zoom, o = P.i0, Wn = Math.round(WIN / DT);
      const last = Math.min(P.n - 1, Math.floor(T / DT)), first = Math.max(o, last - Wn);
      const X = (i) => ox + P.re[i - o] * unit, Y = (i) => oy - P.im[i - o] * unit;
      x.fillStyle = BG; x.fillRect(0, 0, w, h);
      // axes, the point 1 (where ζ has its pole, off this line) and 0
      x.strokeStyle = "rgba(253,236,214,0.09)"; x.lineWidth = 1;
      x.beginPath(); x.moveTo(0, Math.round(oy) + 0.5); x.lineTo(w, Math.round(oy) + 0.5); x.moveTo(Math.round(ox) + 0.5, 0); x.lineTo(Math.round(ox) + 0.5, h); x.stroke();
      const fs = Math.max(11, Math.min(13, h * 0.015));
      x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(253,236,214,0.35)"; x.textAlign = "left";
      x.fillText("0", ox - fs * 0.9, oy + fs + 4); x.fillText("1", ox + unit + 4, oy + fs + 4); x.fillText("i", ox + 6, oy - unit - 4);
      x.fillRect(ox + unit - 0.5, oy - 4, 1, 8); x.fillRect(ox - 4, oy - unit - 0.5, 8, 1);
      // the trace: the last WIN units of t, faint behind (the oldest fading out once the climb passes
      // WIN), bright for the last few
      const tail = Math.round(4 / DT), seg = 40;
      x.lineCap = "round"; x.lineJoin = "round";
      for (let k = first; k < last; k += seg) {
        const e = Math.min(last, k + seg), recent = e > last - tail;
        const old = 0.3 * Math.min(1, (k - (last - Wn)) / (0.3 * Wn));
        x.strokeStyle = this.col(Math.min(1, (k - first) / Wn), recent ? 0.3 + 0.7 * (1 - (last - e) / tail) : old);
        x.lineWidth = recent ? 1.8 : 1.1;
        x.beginPath(); x.moveTo(X(k), Y(k)); for (let i = k + 1; i <= e; i++) x.lineTo(X(i), Y(i)); x.stroke();
      }
      // the radius from 0 to the pen, and the pen
      const hx = X(last), hy = Y(last);
      x.strokeStyle = "rgba(253,236,214,0.18)"; x.lineWidth = 1; x.setLineDash([3, 4]);
      x.beginPath(); x.moveTo(ox, oy); x.lineTo(hx, hy); x.stroke(); x.setLineDash([]);
      x.fillStyle = `rgb(${INK})`; x.beginPath(); x.arc(hx, hy, 3.2, 0, 7); x.fill();
      x.strokeStyle = "rgba(253,236,214,0.6)"; x.beginPath(); x.arc(ox, oy, 2.5, 0, 7); x.stroke();
      // a ring for each pass that has just happened
      for (const f of this.flash) {
        const a = (now - f.at) / 1.6; if (a < 0 || a > 1) continue;
        x.strokeStyle = on ? `rgba(255,236,200,${(1 - a) * 0.9})` : `rgba(240,164,90,${(1 - a) * 0.7})`;
        x.lineWidth = 1.5; x.beginPath(); x.arc(ox, oy, 4 + a * unit * 0.6, 0, 7); x.stroke();
        if (!on) { x.setLineDash([2, 3]); x.beginPath(); x.arc(ox, oy, Math.max(2, f.m * unit), 0, 7); x.stroke(); x.setLineDash([]); }
      }
      // the list: zeros on the line, or the near misses off it
      const seen = P.near.filter((z) => z.t <= T);
      const lx = Math.max(14, w * 0.02);
      if (!this.tall) {
        const rx = w - this.G + 26, lh = Math.max(15, Math.min(19, h * 0.021));
        let ry = Math.max(96, h * 0.16);
        x.textAlign = "left"; x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(253,236,214,0.5)";
        x.fillText(on ? "zeros found" : "closest passes", rx, ry); ry += lh * 1.4;
        const max = Math.floor((h - 80 - ry) / lh), from = Math.max(0, seen.length - max);
        seen.slice(from).forEach((z, j) => {
          const i = from + j, fresh = Math.max(0, 1 - (now - (this.flash.find((f) => f.k === i) || { at: -9 }).at) / 1.6);
          x.fillStyle = `rgba(253,236,214,${0.55 + 0.45 * fresh})`;
          x.fillText(on ? `${("ρ" + sub(i + 1)).padEnd(3)}  ½ + ${z.t.toFixed(4)}i` : `t ${z.t.toFixed(2).padStart(6)}  |ζ| ${z.m.toFixed(3)}`, rx, ry + j * lh);
        });
      }
      // label, bottom left
      const ti = titles[this.si], th = Math.round(fs * 2.1), tw = th * ti.w / ti.h;
      if (ti.im.complete && ti.im.naturalWidth) x.drawImage(ti.im, lx, h - fs * 3.6 - th, tw, th);
      x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(253,236,214,0.55)"; x.textAlign = "left";
      x.fillText(`t = ${T.toFixed(2).padStart(6)}   |ζ| = ${P.mod[last - o].toFixed(3)}`, lx, h - fs * 2.2);
      x.fillStyle = "rgba(253,236,214,0.4)";
      if (this.tall) x.fillText(on ? `${seen.length} zeros, all on the line` : "close to 0, never 0 this low", lx, h - fs * 0.8);
    },
    frame(now) {
      if (this.t0 === null) this.t0 = now;
      const sig = SIGMAS[this.si];
      if (this.restart) { this.restart = false; this.flash = []; this.P = path(sig, this.t); }
      const dt = Math.min(0.1, now - (this.prev || now)); this.prev = now;
      if (this.flash.length > 40) this.flash = this.flash.filter((f) => now - f.at < 2);
      if (this.t < TMAX) {
        const t1 = Math.min(TMAX, this.t + dt * SPEED), P = this.P = path(sig, t1);
        if (sig !== 0.5) path(0.5, t1);               // keep the line going too, so stepping back onto it is instant
        for (let k = P.near.length - 1; k >= 0 && P.near[k].t > this.t; k--) if (P.near[k].t <= t1) this.flash.push({ k, at: now, m: P.near[k].m });
        this.t = t1; this.end = null; this.fade = 0;
      } else {                                         // the top: fade out, then climb again from 0
        if (this.end == null) this.end = now;
        this.fade = Math.min(1, (now - this.end) / FADE);
        if (this.fade >= 1) { this.t = 0; this.flash = []; this.end = null; this.fade = 0; this.zoom = 1; }
      }
      // zoom out as |ζ| grows with height, so the loops stay on screen
      const P = this.P, b0 = Math.floor((Math.max(P.i0, Math.floor(this.t / DT) - WIN / DT) - P.i0) / 100), b1 = Math.floor((Math.floor(this.t / DT) - P.i0) / 100);
      let M = 0; for (let b = Math.max(0, b0); b <= b1 && b < P.blk.length; b++) M = Math.max(M, P.blk[b]);
      const goal = Math.min(1, FIT[sig] / Math.max(M, 1e-9));
      this.zoom += (goal - this.zoom) * Math.min(1, dt * 0.8);
      this.draw(now);
      if (this.fade) { veil(this, this.fade); }
    },
    still() { this.t = 60; this.flash = []; this.zoom = 1; this.draw(0); RLLater(() => this.draw(0), 300); },
    action: {
      label: () => `σ = ${["½", "0.7", "0.3"][scene.si]}`,
      title: "step off the critical line, or back onto it",
      run: () => {
        scene.si = (scene.si + 1) % SIGMAS.length; scene.restart = true;
        if (scene.si !== 0 && window.RLAch) RLAch.unlock("sigma");
      },
    },
  };
  function veil(sc, a) { const c = sc.x; c.fillStyle = BG; c.globalAlpha = a; c.fillRect(0, 0, sc.w, sc.h); c.globalAlpha = 1; }
  function sub(n) { return String(n).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[d]); }
  window.RLScenes[NAME] = scene;
})();
