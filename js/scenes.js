/*
 * scenes.js: the 2D backgrounds behind the "bg:" button (glitch.js owns the
 * WebGL ones). Each scene draws on its own canvas and exposes
 *   setup(ctx, w, h)  frame(t)  still()
 * All of them are cheap enough for a laptop at 30 fps and dim enough that the
 * panels stay readable. still() is what reduced motion gets.
 */
// pointer position in the scenes' logical coordinates (glitch.js scales scenes up on big screens by RLK)
window.RLX = (e) => e.clientX / (window.RLK || 1);
window.RLY = (e) => e.clientY / (window.RLK || 1);
// localStorage that never throws: blocked storage (private modes, strict settings) just means nothing is remembered
window.RLStore = {
  get(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} },
};
// a scene's delayed redraw (still() often draws twice, once fonts settle): it only lands if that scene is
// still showing, and glitch.js cancels any left when the background changes
(function () {
  const pending = new Set();
  window.RLLater = (fn, ms) => {
    const bg = document.documentElement.dataset.bg;
    const id = setTimeout(() => { pending.delete(id); if (document.documentElement.dataset.bg === bg) fn(); }, ms);
    pending.add(id); return id;
  };
  window.RLCancelLater = () => { pending.forEach(clearTimeout); pending.clear(); };
})();
// fisher-yates, in place: every order equally likely (sorting by a random comparator is biased)
window.RLShuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
window.RLGutter = (w) => (document.documentElement.classList.contains("exploring") ? 0 : Math.max(0, (w - 992) / 2 + 14));
(function () {
  "use strict";
  const BG = "#07060a", INK = "#f2efe6", HOT = "#b8a5ef", COLD = "#dcd7cc", VIOLET = "#8a83a3", DIM = "#6b6575";
  const SERIF = 'Georgia, "Times New Roman", serif';
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace';
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  function scanlines(x, w, h, a) {
    x.fillStyle = `rgba(0,0,0,${a})`;
    for (let y = 0; y < h; y += 3) x.fillRect(0, y, w, 1);
  }

  // ---------- 1-0: a famous game, a different one each time, replayed move by move ----------
  // the moves were checked for legality with python-chess when this list was written
  const GAMES = [{"who":"lewison – cummings","where":"charlotte open 2025, round 6","nick":"the last-round win","res":"1-0","san":["d4","d5","c4","c6","Nc3","Nf6","Bg5","e6","e3","Bd6","Nf3","Nbd7","cxd5","exd5","Bd3","h6","Bxf6","Nxf6","h3","O-O","O-O","Re8","Qc2","Bd7","Ne2","Qc7","a3","a5","Rfc1","g5","Nc3","g4","hxg4","Bxg4","Bf5","Kh8","Bxg4","Nxg4","g3","Qd7","Re1","Nf6","Kg2","Ne4","Rh1","Qg4","Nxe4","dxe4","Nd2","Re6","Nxe4","Rxe4","Rxh6+","Kg7","Rxd6","Re6","Rxe6","fxe6","Rh1","Rh8","Rxh8","Kxh8","Qb3","b5","Qc3","Qe4+","Kf1","Kg8","Qxa5","Qd3+","Ke1","Qb1+","Ke2","Qxb2+","Kf3","Qb3","Qd8+","Kf7","Qc7+","Kf6","Qxc6","Qb1","Qe4","Qh1+","Kf4","Qh6+","Kg4","Qg5+","Kh3","Qh5+","Qh4+","Qxh4+","gxh4","Kf5","h5","Kg5","Kg3","Kxh5","Kf4","Kg6","Ke5","Kf7","e4","Ke7","d5","exd5","exd5","Kd7","f4","Ke7","d6+","Kd7","f5","Ke8","Ke6","Kd8","f6","Ke8","d7+"],"uci":["d2d4","d7d5","c2c4","c7c6","b1c3","g8f6","c1g5","e7e6","e2e3","f8d6","g1f3","b8d7","c4d5","e6d5","f1d3","h7h6","g5f6","d7f6","h2h3","e8g8","e1g1","f8e8","d1c2","c8d7","c3e2","d8c7","a2a3","a7a5","f1c1","g7g5","e2c3","g5g4","h3g4","d7g4","d3f5","g8h8","f5g4","f6g4","g2g3","c7d7","c1e1","g4f6","g1g2","f6e4","e1h1","d7g4","c3e4","d5e4","f3d2","e8e6","d2e4","e6e4","h1h6","h8g7","h6d6","e4e6","d6e6","f7e6","a1h1","a8h8","h1h8","g7h8","c2b3","b7b5","b3c3","g4e4","g2f1","h8g8","c3a5","e4d3","f1e1","d3b1","e1e2","b1b2","e2f3","b2b3","a5d8","g8f7","d8c7","f7f6","c7c6","b3b1","c6e4","b1h1","f3f4","h1h6","f4g4","h6g5","g4h3","g5h5","e4h4","h5h4","g3h4","f6f5","h4h5","f5g5","h3g3","g5h5","g3f4","h5g6","f4e5","g6f7","e3e4","f7e7","d4d5","e6d5","e4d5","e7d7","f2f4","d7e7","d5d6","e7d7","f4f5","d7e8","e5e6","e8d8","f5f6","d8e8","d6d7"],"ev":[36,28,30,38,35,30,-19,35,41,63,63,67,51,51,54,57,-41,-35,-47,-40,-47,-42,-50,-32,-69,-52,-77,-29,-64,-17,-36,57,55,117,37,252,201,208,-116,7,-95,57,42,178,179,353,202,206,176,206,224,506,500,501,234,388,364,419,433,438,441,446,353,496,478,531,426,419,444,448,451,453,435,455,461,516,523,526,530,533,535,537,537,555,556,569,577,583,585,632,685,693,617,663,727,754,783,821,999,999,999,999,999,999,999,999,999,999,999,999,999,999,"M7","M6","M6","M5","M3","M2","M2"],"q":["","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","?!","","","?","?!","","?!","","?!","","?!","?!","","","","!!","?!","","","?!","?!","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","",""],"mine":true,"op":[[0,"A40","queen's pawn game"],[2,"D06","queen's gambit"],[3,"D10","slav defense"]]},{"who":"anderssen – kieseritzky","where":"london 1851","nick":"the immortal game","res":"1-0","san":["e4","e5","f4","exf4","Bc4","Qh4+","Kf1","b5","Bxb5","Nf6","Nf3","Qh6","d3","Nh5","Nh4","Qg5","Nf5","c6","g4","Nf6","Rg1","cxb5","h4","Qg6","h5","Qg5","Qf3","Ng8","Bxf4","Qf6","Nc3","Bc5","Nd5","Qxb2","Bd6","Bxg1","e5","Qxa1+","Ke2","Na6","Nxg7+","Kd8","Qf6+","Nxf6","Be7#"],"uci":["e2e4","e7e5","f2f4","e5f4","f1c4","d8h4","e1f1","b7b5","c4b5","g8f6","g1f3","h4h6","d2d3","f6h5","f3h4","h6g5","h4f5","c7c6","g2g4","h5f6","h1g1","c6b5","h2h4","g5g6","h4h5","g6g5","d1f3","f6g8","c1f4","g5f6","b1c3","f8c5","c3d5","f6b2","f4d6","c5g1","e4e5","b2a1","f1e2","b8a6","f5g7","e8d8","f3f6","g8f6","d6e7"],"ev":[33,35,-55,-43,-67,-47,-54,21,17,35,39,26,-31,62,-68,-63,-44,24,-70,-52,-45,170,146,172,171,171,175,243,242,253,256,449,346,381,-146,250,153,161,192,"M2","M1","M1","M1","M1","#"],"q":["","","","","","","","","","","","","","","?!","","","","","","","?!","!","!","!","","","","","","","?!","","","??","??","","","","??","","","","",""],"op":[[0,"B00","king's pawn game"],[2,"C30","king's gambit"],[3,"C33","king's gambit accepted"],[4,"C33","king's gambit accepted: bishop's gambit"],[7,"C33","king's gambit accepted: bishop's gambit, bryan countergambit"]]},{"who":"anderssen – dufresne","where":"berlin 1852","nick":"the evergreen game","res":"1-0","san":["e4","e5","Nf3","Nc6","Bc4","Bc5","b4","Bxb4","c3","Ba5","d4","exd4","O-O","d3","Qb3","Qf6","e5","Qg6","Re1","Nge7","Ba3","b5","Qxb5","Rb8","Qa4","Bb6","Nbd2","Bb7","Ne4","Qf5","Bxd3","Qh5","Nf6+","gxf6","exf6","Rg8","Rad1","Qxf3","Rxe7+","Nxe7","Qxd7+","Kxd7","Bf5+","Ke8","Bd7+","Kf8","Bxe7#"],"uci":["e2e4","e7e5","g1f3","b8c6","f1c4","f8c5","b2b4","c5b4","c2c3","b4a5","d2d4","e5d4","e1g1","d4d3","d1b3","d8f6","e4e5","f6g6","f1e1","g8e7","c1a3","b7b5","b3b5","a8b8","b5a4","a5b6","b1d2","c8b7","d2e4","g6f5","c4d3","f5h5","e4f6","g7f6","e5f6","h8g8","a1d1","h5f3","e1e7","c6e7","a4d7","e8d7","d3f5","d7e8","f5d7","e8f8","a3e7"],"ev":[33,35,36,35,20,18,-11,-5,-13,0,-14,0,-18,43,48,41,43,44,-31,-25,-68,75,57,66,52,94,43,164,176,450,449,507,78,70,57,58,4,398,424,"M2","M2","M2","M1","M1","M1","M1","#"],"q":["","","","","","","","","","","","","","","","","","","","","","?!","","","!","","","?!","","?!","","","?","","","","","??","!!","?!","","","","","","",""],"op":[[0,"B00","king's pawn game"],[2,"C40","king's knight opening"],[3,"C44","king's knight opening: normal variation"],[4,"C50","italian game"],[5,"C50","italian game: giuoco piano"],[6,"C51","italian game: evans gambit"],[7,"C51","italian game: evans gambit accepted"],[9,"C52","italian game: evans gambit, main line"],[11,"C52","italian game: evans gambit, pierce defense"],[13,"C52","italian game: evans gambit, dufresne defense"]]},{"who":"morphy – duke karl and count isouard","where":"paris opera 1858","nick":"the opera game","res":"1-0","san":["e4","e5","Nf3","d6","d4","Bg4","dxe5","Bxf3","Qxf3","dxe5","Bc4","Nf6","Qb3","Qe7","Nc3","c6","Bg5","b5","Nxb5","cxb5","Bxb5+","Nbd7","O-O-O","Rd8","Rxd7","Rxd7","Rd1","Qe6","Bxd7+","Nxd7","Qb8+","Nxb8","Rd8#"],"uci":["e2e4","e7e5","g1f3","d7d6","d2d4","c8g4","d4e5","g4f3","d1f3","d6e5","f1c4","g8f6","f3b3","d8e7","b1c3","c7c6","c1g5","b7b5","c3b5","c6b5","c4b5","b8d7","e1c1","a8d8","d1d7","d8d7","h1d1","e7e6","b5d7","f6d7","b3b8","d7b8","d1d8"],"ev":[33,35,36,63,60,108,90,132,157,143,119,241,222,236,214,218,221,329,369,539,556,557,559,572,569,582,575,701,692,"M1","M1","M1","#"],"q":["","","","","","","","","","","","?!","","","","","","","","","","","","","","","","","","","","",""],"op":[[0,"B00","king's pawn game"],[2,"C40","king's knight opening"],[3,"C41","philidor defense"]]},{"who":"d. byrne – fischer","where":"new york 1956","nick":"the game of the century","res":"0-1","san":["Nf3","Nf6","c4","g6","Nc3","Bg7","d4","O-O","Bf4","d5","Qb3","dxc4","Qxc4","c6","e4","Nbd7","Rd1","Nb6","Qc5","Bg4","Bg5","Na4","Qa3","Nxc3","bxc3","Nxe4","Bxe7","Qb6","Bc4","Nxc3","Bc5","Rfe8+","Kf1","Be6","Bxb6","Bxc4+","Kg1","Ne2+","Kf1","Nxd4+","Kg1","Ne2+","Kf1","Nc3+","Kg1","axb6","Qb4","Ra4","Qxb6","Nxd1","h3","Rxa2","Kh2","Nxf2","Re1","Rxe1","Qd8+","Bf8","Nxe1","Bd5","Nf3","Ne4","Qb8","b5","h4","h5","Ne5","Kg7","Kg1","Bc5+","Kf1","Ng3+","Ke1","Bb4+","Kd1","Bb3+","Kc1","Ne2+","Kb1","Nc3+","Kc1","Rc2#"],"uci":["g1f3","g8f6","c2c4","g7g6","b1c3","f8g7","d2d4","e8g8","c1f4","d7d5","d1b3","d5c4","b3c4","c7c6","e2e4","b8d7","a1d1","d7b6","c4c5","c8g4","f4g5","b6a4","c5a3","a4c3","b2c3","f6e4","g5e7","d8b6","f1c4","e4c3","e7c5","f8e8","e1f1","g4e6","c5b6","e6c4","f1g1","c3e2","g1f1","e2d4","f1g1","d4e2","g1f1","e2c3","f1g1","a7b6","a3b4","a8a4","b4b6","c3d1","h2h3","a4a2","g1h2","d1f2","h1e1","e8e1","b6d8","g7f8","f3e1","c4d5","e1f3","f2e4","d8b8","b7b5","h3h4","h7h5","f3e5","g8g7","h2g1","f8c5","g1f1","e4g3","f1e1","c5b4","e1d1","d5b3","d1c1","g3e2","c1b1","e2c3","b1c1","a2c2"],"ev":[30,30,29,48,41,49,31,54,17,20,-23,14,17,34,29,81,72,87,16,18,-200,-211,-212,-213,-216,-223,-261,-223,-224,-230,-232,-240,-224,-228,-546,-560,-547,-559,-567,-568,-561,-571,-572,-565,-569,-577,-583,-576,-644,-636,-664,-651,-669,-658,-703,-717,-715,-731,-730,-727,-739,-747,-749,-715,-858,-864,-999,-999,-999,-999,"-M3","-M2","-M2","-M2","-M2","-M2","-M2","-M1","-M1","-M1","-M1","#"],"q":["","","","","","","","","","","","","","","","","","","","","?!","","","","","","","","","","","","","!","?!","","","!","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","",""],"op":[[0,"A04","zukertort opening"],[2,"A15","english opening: anglo-indian defense, king's knight variation"],[3,"A15","english opening: anglo-indian defense, king's indian formation"]]},{"who":"kasparov – topalov","where":"wijk aan zee 1999","nick":"kasparov's immortal","res":"1-0","san":["e4","d6","d4","Nf6","Nc3","g6","Be3","Bg7","Qd2","c6","f3","b5","Nge2","Nbd7","Bh6","Bxh6","Qxh6","Bb7","a3","e5","O-O-O","Qe7","Kb1","a6","Nc1","O-O-O","Nb3","exd4","Rxd4","c5","Rd1","Nb6","g3","Kb8","Na5","Ba8","Bh3","d5","Qf4+","Ka7","Rhe1","d4","Nd5","Nbxd5","exd5","Qd6","Rxd4","cxd4","Re7+","Kb6","Qxd4+","Kxa5","b4+","Ka4","Qc3","Qxd5","Ra7","Bb7","Rxb7","Qc4","Qxf6","Kxa3","Qxa6+","Kxb4","c3+","Kxc3","Qa1+","Kd2","Qb2+","Kd1","Bf1","Rd2","Rd7","Rxd7","Bxc4","bxc4","Qxh8","Rd3","Qa8","c3","Qa4+","Ke1","f4","f5","Kc1","Rd2","Qa7"],"uci":["e2e4","d7d6","d2d4","g8f6","b1c3","g7g6","c1e3","f8g7","d1d2","c7c6","f2f3","b7b5","g1e2","b8d7","e3h6","g7h6","d2h6","c8b7","a2a3","e7e5","e1c1","d8e7","c1b1","a7a6","e2c1","e8c8","c1b3","e5d4","d1d4","c6c5","d4d1","d7b6","g2g3","c8b8","b3a5","b7a8","f1h3","d6d5","h6f4","b8a7","h1e1","d5d4","c3d5","b6d5","e4d5","e7d6","d1d4","c5d4","e1e7","a7b6","f4d4","b6a5","b2b4","a5a4","d4c3","d6d5","e7a7","a8b7","a7b7","d5c4","c3f6","a4a3","f6a6","a3b4","c2c3","b4c3","a6a1","c3d2","a1b2","d2d1","h3f1","d8d2","b7d7","d2d7","f1c4","b5c4","b2h8","d7d3","h8a8","c4c3","a8a4","d1e1","f3f4","f7f5","b1c1","d3d2","a4a7"],"ev":[33,54,56,57,59,74,74,87,81,87,42,44,35,33,29,32,28,21,12,44,34,44,41,71,43,73,39,38,37,41,38,37,11,39,-35,0,-37,-38,-56,-53,-47,-42,-43,-41,-41,-37,-39,68,90,93,74,93,68,93,76,78,70,103,67,57,80,240,248,267,300,311,311,294,296,289,288,289,291,289,287,286,285,340,293,384,378,396,384,442,452,457,462],"q":["","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","!","","","!!","","","","!","","!","","","!","","","","?!","","","","","!","","!","","!!","","!!","","","","","","","","","","","","","",""],"op":[[0,"B00","king's pawn game"],[1,"B00","pirc defense"]]},{"who":"deep blue – kasparov","where":"new york 1997, game 6","nick":"the machine wins a match","res":"1-0","san":["e4","c6","d4","d5","Nc3","dxe4","Nxe4","Nd7","Ng5","Ngf6","Bd3","e6","N1f3","h6","Nxe6","Qe7","O-O","fxe6","Bg6+","Kd8","Bf4","b5","a4","Bb7","Re1","Nd5","Bg3","Kc8","axb5","cxb5","Qd3","Bc6","Bf5","exf5","Rxe7","Bxe7","c4"],"uci":["e2e4","c7c6","d2d4","d7d5","b1c3","d5e4","c3e4","b8d7","e4g5","g8f6","f1d3","e7e6","g1f3","h7h6","g5e6","d8e7","e1g1","f7e6","d3g6","e8d8","c1f4","b7b5","a2a4","c8b7","f1e1","f6d5","f4g3","d8c8","a4b5","c6b5","d1d3","b7c6","g6f5","e6f5","e1e7","f8e7","c2c4"],"ev":[33,34,21,33,36,39,30,42,51,45,51,39,45,129,118,178,196,190,185,186,187,224,196,215,221,218,217,283,286,278,300,313,319,325,351,453,456],"q":["","","","","","","","","","","","","","","","","!","","","","","","","","","","","","","","","","","","","","!"],"op":[[0,"B00","king's pawn game"],[1,"B10","caro-kann defense"],[6,"B15","caro-kann defense: main line"],[7,"B17","caro-kann defense: karpov variation"],[8,"B17","caro-kann defense: karpov variation, modern variation"]]},{"who":"réti – tartakower","where":"vienna 1910","nick":"mate in eleven","res":"1-0","san":["e4","c6","d4","d5","Nc3","dxe4","Nxe4","Nf6","Qd3","e5","dxe5","Qa5+","Bd2","Qxe5","O-O-O","Nxe4","Qd8+","Kxd8","Bg5+","Kc7","Bd8#"],"uci":["e2e4","c7c6","d2d4","d7d5","b1c3","d5e4","c3e4","g8f6","d1d3","e7e5","d4e5","d8a5","c1d2","a5e5","e1c1","f6e4","d3d8","e8d8","d2g5","d8c7","g5d8"],"ev":[33,34,21,33,36,39,30,38,23,86,75,131,126,138,139,"M2","M1","M1","M1","M1","#"],"q":["","","","","","","","","","","","","","","","??","","","","",""],"op":[[0,"B00","king's pawn game"],[1,"B10","caro-kann defense"],[6,"B15","caro-kann defense: main line"]]},{"who":"ed. lasker – thomas","where":"london 1912","nick":"the king hunt","res":"1-0","san":["d4","e6","Nf3","f5","Nc3","Nf6","Bg5","Be7","Bxf6","Bxf6","e4","fxe4","Nxe4","b6","Ne5","O-O","Bd3","Bb7","Qh5","Qe7","Qxh7+","Kxh7","Nxf6+","Kh6","Neg4+","Kg5","h4+","Kf4","g3+","Kf3","Be2+","Kg2","Rh2+","Kg1","Kd2#"],"uci":["d2d4","e7e6","g1f3","f7f5","b1c3","g8f6","c1g5","f8e7","g5f6","e7f6","e2e4","f5e4","c3e4","b7b6","f3e5","e8g8","f1d3","c8b7","d1h5","d8e7","h5h7","g8h7","e4f6","h7h6","e5g4","h6g5","h2h4","g5f4","g2g3","f4f3","d3e2","f3g2","h1h2","g2g1","e1d2"],"ev":[36,39,22,52,15,19,18,53,66,69,66,66,65,82,48,59,-106,42,0,"M4","M3","M3","M3","M3","M2","M2","M2","M2","M1","M1","M1","M1","M1","M1","#"],"q":["","","","","","","","","","","","","","","","","?!","?!","","??","","","","","","","","","","","","","","",""],"op":[[0,"A40","queen's pawn game"],[1,"A40","horwitz defense"]]},{"who":"fischer – spassky","where":"reykjavík 1972, game 6","nick":"spassky applauded","res":"1-0","san":["c4","e6","Nf3","d5","d4","Nf6","Nc3","Be7","Bg5","O-O","e3","h6","Bh4","b6","cxd5","Nxd5","Bxe7","Qxe7","Nxd5","exd5","Rc1","Be6","Qa4","c5","Qa3","Rc8","Bb5","a6","dxc5","bxc5","O-O","Ra7","Be2","Nd7","Nd4","Qf8","Nxe6","fxe6","e4","d4","f4","Qe7","e5","Rb8","Bc4","Kh8","Qh3","Nf8","b3","a5","f5","exf5","Rxf5","Nh7","Rcf1","Qd8","Qg3","Re7","h4","Rbb7","e6","Rbc7","Qe5","Qe8","a4","Qd8","R1f2","Qe8","R2f3","Qd8","Bd3","Qe8","Qe4","Nf6","Rxf6","gxf6","Rxf6","Kg8","Bc4","Kh8","Qf4"],"uci":["c2c4","e7e6","g1f3","d7d5","d2d4","g8f6","b1c3","f8e7","c1g5","e8g8","e2e3","h7h6","g5h4","b7b6","c4d5","f6d5","h4e7","d8e7","c3d5","e6d5","a1c1","c8e6","d1a4","c7c5","a4a3","f8c8","f1b5","a7a6","d4c5","b6c5","e1g1","a8a7","b5e2","b8d7","f3d4","e7f8","d4e6","f7e6","e3e4","d5d4","f2f4","f8e7","e4e5","c8b8","e2c4","g8h8","a3h3","d7f8","b2b3","a6a5","f4f5","e6f5","f1f5","f8h7","c1f1","e7d8","h3g3","a7e7","h2h4","b8b7","e5e6","b7c7","g3e5","d8e8","a2a4","e8d8","f1f2","d8e8","f2f3","e8d8","c4d3","d8e8","e5e4","h7f6","f5f6","g7f6","f3f6","h8g8","d3c4","g8h8","e4f4"],"ev":[7,33,25,34,27,36,28,31,21,25,17,21,13,16,1,11,9,8,3,2,0,0,3,2,-12,-6,-33,-9,-8,-6,-5,15,10,32,24,59,52,48,38,95,102,117,67,174,172,164,152,229,231,239,228,265,260,285,282,320,326,383,357,416,409,427,433,447,460,489,447,497,498,596,482,612,616,660,678,696,698,742,778,"M5","M4"],"q":["","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","",""],"op":[[0,"A10","english opening"],[1,"A13","english opening: agincourt defense"],[6,"D37","queen's gambit declined: three knights variation"],[8,"D53","queen's gambit declined"],[10,"D55","queen's gambit declined: modern variation, normal line"],[11,"D55","queen's gambit declined: neo-orthodox variation"],[12,"D55","queen's gambit declined: neo-orthodox variation, main line"],[13,"D58","queen's gambit declined: tartakower defense"],[15,"D59","queen's gambit declined: tartakower defense, makogonov exchange variation"],[21,"D59","queen's gambit declined: tartakower defense"]]},{"who":"steinitz – von bardeleben","where":"hastings 1895","nick":"the rook that would not be taken","res":"1-0","san":["e4","e5","Nf3","Nc6","Bc4","Bc5","c3","Nf6","d4","exd4","cxd4","Bb4+","Nc3","d5","exd5","Nxd5","O-O","Be6","Bg5","Be7","Bxd5","Bxd5","Nxd5","Qxd5","Bxe7","Nxe7","Re1","f6","Qe2","Qd7","Rac1","c6","d5","cxd5","Nd4","Kf7","Ne6","Rhc8","Qg4","g6","Ng5+","Ke8","Rxe7+","Kf8","Rf7+","Kg8","Rg7+","Kh8","Rxh7+"],"uci":["e2e4","e7e5","g1f3","b8c6","f1c4","f8c5","c2c3","g8f6","d2d4","e5d4","c3d4","c5b4","b1c3","d7d5","e4d5","f6d5","e1g1","c8e6","c1g5","b4e7","c4d5","e6d5","c3d5","d8d5","g5e7","c6e7","f1e1","f7f6","d1e2","d5d7","a1c1","c7c6","d4d5","c6d5","f3d4","e8f7","d4e6","h8c8","e2g4","g7g6","e6g5","f7e8","e1e7","e8f8","e7f7","f8g8","f7g7","g8h8","g7h7"],"ev":[33,35,36,35,20,18,12,16,-4,0,0,9,-46,100,103,110,103,160,63,131,129,120,118,118,120,121,120,117,70,68,28,167,175,267,282,275,272,497,511,517,517,498,508,542,547,553,548,539,546],"q":["","","","","","","","","","","","","","?!","","","","","","","","","","","","","","","","","","?!","","","","","!","?!","!","","!!","","!!","","!","","!!","","!"],"op":[[0,"B00","king's pawn game"],[2,"C40","king's knight opening"],[3,"C44","king's knight opening: normal variation"],[4,"C50","italian game"],[5,"C50","italian game: giuoco piano"],[6,"C53","italian game: classical variation"],[8,"C54","italian game: classical variation, center attack"],[10,"C54","italian game: classical variation, greco gambit, traditional line"],[12,"C54","italian game: giuoco piano, greco's attack"]]},{"who":"rotlewi – rubinstein","where":"łódź 1907","nick":"rubinstein's immortal","res":"0-1","san":["d4","d5","Nf3","e6","e3","c5","c4","Nc6","Nc3","Nf6","dxc5","Bxc5","a3","a6","b4","Bd6","Bb2","O-O","Qd2","Qe7","Bd3","dxc4","Bxc4","b5","Bd3","Rd8","Qe2","Bb7","O-O","Ne5","Nxe5","Bxe5","f4","Bc7","e4","Rac8","e5","Bb6+","Kh1","Ng4","Be4","Qh4","g3","Rxc3","gxh4","Rd2","Qxd2","Bxe4+","Qg2","Rh3"],"uci":["d2d4","d7d5","g1f3","e7e6","e2e3","c7c5","c2c4","b8c6","b1c3","g8f6","d4c5","f8c5","a2a3","a7a6","b2b4","c5d6","c1b2","e8g8","d1d2","d8e7","f1d3","d5c4","d3c4","b7b5","c4d3","f8d8","d2e2","c8b7","e1g1","c6e5","f3e5","d6e5","f2f4","e5c7","e3e4","a8c8","e4e5","c7b6","g1h1","f6g4","d3e4","e7h4","g2g3","c8c3","g3h4","d8d2","e2d2","b7e4","d2g2","c3h3"],"ev":[36,28,20,20,14,21,20,18,14,18,-8,-12,-10,18,24,29,22,22,-12,-7,-77,-78,-68,-72,-71,-71,-68,-58,-61,-54,-67,-64,-123,-115,-207,-172,-390,-393,-396,-366,-417,-341,-619,-639,"-M5","-M4","-M3","-M2","-M2","-M2"],"q":["","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","?!","","","","","","?!","","","","","","",""],"op":[[0,"A40","queen's pawn game"],[2,"D02","queen's pawn game: zukertort variation"],[9,"D32","tarrasch defense: symmetrical variation"]]},{"who":"short – timman","where":"tilburg 1991","nick":"the king walks to g5","res":"1-0","san":["e4","Nf6","e5","Nd5","d4","d6","Nf3","g6","Bc4","Nb6","Bb3","Bg7","Qe2","Nc6","O-O","O-O","h3","a5","a4","dxe5","dxe5","Nd4","Nxd4","Qxd4","Re1","e6","Nd2","Nd5","Nf3","Qc5","Qe4","Qb4","Bc4","Nb6","b3","Nxc4","bxc4","Re8","Rd1","Qc5","Qh4","b6","Be3","Qc6","Bh6","Bh8","Rd8","Bb7","Rad1","Bg7","R8d7","Rf8","Bxg7","Kxg7","R1d4","Rae8","Qf6+","Kg8","h4","h5","Kh2","Rc8","Kg3","Rce8","Kf4","Bc8","Kg5"],"uci":["e2e4","g8f6","e4e5","f6d5","d2d4","d7d6","g1f3","g7g6","f1c4","d5b6","c4b3","f8g7","d1e2","b8c6","e1g1","e8g8","h2h3","a7a5","a2a4","d6e5","d4e5","c6d4","f3d4","d8d4","f1e1","e7e6","b1d2","b6d5","d2f3","d4c5","e2e4","c5b4","b3c4","d5b6","b2b3","b6c4","b3c4","f8e8","e1d1","b4c5","e4h4","b7b6","c1e3","c5c6","e3h6","g7h8","d1d8","c8b7","a1d1","h8g7","d8d7","e8f8","h6g7","g8g7","d1d4","a8e8","h4f6","g7g8","h3h4","h7h5","g1h2","e8c8","h2g3","c8e8","g3f4","b7c8","f4g5"],"ev":[33,69,68,77,63,71,58,78,70,78,68,69,57,71,59,76,75,107,84,84,77,82,80,75,77,117,81,139,142,149,116,141,118,130,136,134,150,158,139,193,110,125,130,155,179,178,157,301,294,419,456,485,494,517,536,543,478,507,324,546,574,605,646,"M8","M5","M3","M3"],"q":["","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","?!","","","","","","","","","","","","?!","","","","","","",""],"op":[[0,"B00","king's pawn game"],[1,"B02","alekhine defense"],[3,"B02","alekhine defense: normal variation"],[4,"B03","alekhine defense"],[6,"B04","alekhine defense: modern variation"],[7,"B04","alekhine defense: modern variation, alburt variation"]]},{"who":"levitsky – marshall","where":"breslau 1912","nick":"the gold coins game","res":"0-1","san":["d4","e6","e4","d5","Nc3","c5","Nf3","Nc6","exd5","exd5","Be2","Nf6","O-O","Be7","Bg5","O-O","dxc5","Be6","Nd4","Bxc5","Nxe6","fxe6","Bg4","Qd6","Bh3","Rae8","Qd2","Bb4","Bxf6","Rxf6","Rad1","Qc5","Qe2","Bxc3","bxc3","Qxc3","Rxd5","Nd4","Qh5","Ref8","Re5","Rh6","Qg5","Rxh3","Rc5","Qg3"],"uci":["d2d4","e7e6","e2e4","d7d5","b1c3","c7c5","g1f3","b8c6","e4d5","e6d5","f1e2","g8f6","e1g1","f8e7","c1g5","e8g8","d4c5","c8e6","f3d4","e7c5","d4e6","f7e6","e2g4","d8d6","g4h3","a8e8","d1d2","c5b4","g5f6","f8f6","a1d1","d6c5","d2e2","b4c3","b2c3","c5c3","d1d5","c6d4","e2h5","e8f8","d5e5","f6h6","h5g5","h6h3","e5c5","c3g3"],"ev":[36,39,34,29,31,111,59,83,86,84,-2,20,23,24,14,31,26,56,1,-4,-12,-5,-35,-30,-28,-17,-30,0,0,0,-57,-48,-48,-48,-36,-16,-8,-7,-391,-424,-489,-480,-517,-518,-532,-529],"q":["","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","??","!","","","","","",""],"op":[[0,"A40","queen's pawn game"],[1,"A40","horwitz defense"],[2,"C00","french defense: normal variation"],[3,"C00","french defense"],[4,"C10","french defense: paulsen variation"],[5,"C10","french defense: marshall gambit"]]},{"who":"légal – saint brie","where":"paris 1750","nick":"légal's mate","res":"1-0","san":["e4","e5","Nf3","d6","Bc4","Bg4","Nc3","g6","Nxe5","Bxd1","Bxf7+","Ke7","Nd5#"],"uci":["e2e4","e7e5","g1f3","d7d6","f1c4","c8g4","b1c3","g7g6","f3e5","g4d1","c4f7","e8e7","c3d5"],"ev":[33,35,36,63,41,81,55,189,189,"M1","M1","M1","#"],"q":["","","","","","","","?!","","??","","",""],"op":[[0,"B00","king's pawn game"],[2,"C40","king's knight opening"],[3,"C41","philidor defense"]]},{"who":"adams – torre","where":"new orleans 1920","nick":"the queen that couldn't be taken","res":"1-0","san":["e4","e5","Nf3","d6","d4","exd4","Qxd4","Nc6","Bb5","Bd7","Bxc6","Bxc6","Nc3","Nf6","O-O","Be7","Nd5","Bxd5","exd5","O-O","Bg5","c6","c4","cxd5","cxd5","Re8","Rfe1","a5","Re2","Rc8","Rae1","Qd7","Bxf6","Bxf6","Qg4","Qb5","Qc4","Qd7","Qc7","Qb5","a4","Qxa4","Re4","Qb5","Qxb7"],"uci":["e2e4","e7e5","g1f3","d7d6","d2d4","e5d4","d1d4","b8c6","f1b5","c8d7","b5c6","d7c6","b1c3","g8f6","e1g1","f8e7","c3d5","c6d5","e4d5","e8g8","c1g5","c7c6","c2c4","c6d5","c4d5","f8e8","f1e1","a7a5","e1e2","a8c8","a1e1","d8d7","g5f6","e7f6","d4g4","d7b5","g4c4","b5d7","c4c7","d7b5","a2a4","b5a4","e2e4","a4b5","c7b7"],"ev":[33,35,36,63,60,73,48,50,49,64,46,43,36,37,21,28,11,19,28,28,7,30,-12,-6,-9,-4,-12,14,0,46,42,58,45,53,37,32,42,34,39,41,32,25,392,606,639],"q":["","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","!","","","","!","","!","","!","","","","",""],"op":[[0,"B00","king's pawn game"],[2,"C40","king's knight opening"],[3,"C41","philidor defense"],[5,"C41","philidor defense: exchange variation"]]},{"who":"botvinnik – capablanca","where":"avro 1938","nick":"the bishop sacrifice on a3","res":"1-0","san":["d4","Nf6","c4","e6","Nc3","Bb4","e3","d5","a3","Bxc3+","bxc3","c5","cxd5","exd5","Bd3","O-O","Ne2","b6","O-O","Ba6","Bxa6","Nxa6","Bb2","Qd7","a4","Rfe8","Qd3","c4","Qc2","Nb8","Rae1","Nc6","Ng3","Na5","f3","Nb3","e4","Qxa4","e5","Nd7","Qf2","g6","f4","f5","exf6","Nxf6","f5","Rxe1","Rxe1","Re8","Re6","Rxe6","fxe6","Kg7","Qf4","Qe8","Qe5","Qe7","Ba3","Qxa3","Nh5+","gxh5","Qg5+","Kf8","Qxf6+","Kg8","e7","Qc1+","Kf2","Qc2+","Kg3","Qd3+","Kh4","Qe4+","Kxh5","Qe2+","Kh4","Qe4+","g4","Qe1+","Kh5"],"uci":["d2d4","g8f6","c2c4","e7e6","b1c3","f8b4","e2e3","d7d5","a2a3","b4c3","b2c3","c7c5","c4d5","e6d5","f1d3","e8g8","g1e2","b7b6","e1g1","c8a6","d3a6","b8a6","c1b2","d8d7","a3a4","f8e8","d1d3","c5c4","d3c2","a6b8","a1e1","b8c6","e2g3","c6a5","f2f3","a5b3","e3e4","d7a4","e4e5","f6d7","c2f2","g7g6","f3f4","f7f5","e5f6","d7f6","f4f5","e8e1","f1e1","a8e8","e1e6","e8e6","f5e6","g8g7","f2f4","a4e8","f4e5","e8e7","b2a3","e7a3","g3h5","g6h5","e5g5","g7f8","g5f6","f8g8","e6e7","a3c1","g1f2","c1c2","f2g3","c2d3","g3h4","d3e4","h4h5","e4e2","h5h4","e2e4","g2g4","e4e1","h4h5"],"ev":[36,36,35,47,15,21,16,32,13,10,23,24,28,33,31,33,31,41,31,37,36,36,0,0,-8,12,-39,-27,-25,24,16,30,43,161,165,160,154,199,193,195,168,177,189,173,166,168,170,200,196,294,259,236,274,288,338,344,180,396,483,568,556,565,567,567,576,574,542,550,551,562,531,"M9","M8","M8","M6","M6","M6","M5","M5","M4","M3"],"q":["","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","?!","","","","","","","","","","","","","","","","","","","","","!","","?!","?!","","","!!","","!","","","","","","","","","?!","","","","","","","","",""],"op":[[0,"A40","queen's pawn game"],[1,"A45","indian defense"],[2,"A50","indian defense: normal variation"],[5,"E20","nimzo-indian defense"],[6,"E40","nimzo-indian defense: rubinstein system"]]},{"who":"sämisch – nimzowitsch","where":"copenhagen 1923","nick":"the immortal zugzwang game","res":"0-1","san":["d4","Nf6","c4","e6","Nf3","b6","g3","Bb7","Bg2","Be7","Nc3","O-O","O-O","d5","Ne5","c6","cxd5","cxd5","Bf4","a6","Rc1","b5","Qb3","Nc6","Nxc6","Bxc6","h3","Qd7","Kh2","Nh5","Bd2","f5","Qd1","b4","Nb1","Bb5","Rg1","Bd6","e4","fxe4","Qxh5","Rxf2","Qg5","Raf8","Kh1","R8f5","Qe3","Bd3","Rce1","h6"],"uci":["d2d4","g8f6","c2c4","e7e6","g1f3","b7b6","g2g3","c8b7","f1g2","f8e7","b1c3","e8g8","e1g1","d7d5","f3e5","c7c6","c4d5","c6d5","c1f4","a7a6","a1c1","b6b5","d1b3","b8c6","e5c6","b7c6","h2h3","d8d7","g1h2","f6h5","f4d2","f7f5","b3d1","b5b4","c3b1","c6b5","f1g1","e7d6","e2e4","f5e4","d1h5","f8f2","h5g5","a8f8","h2h1","f8f5","g5e3","b5d3","c1e1","h7h6"],"ev":[36,36,35,47,34,38,38,43,37,45,28,34,25,32,31,93,3,6,0,29,35,35,22,27,8,6,-43,-45,-99,-101,-106,2,-93,-103,-98,-72,-120,-99,-241,-217,-228,-230,-347,-335,-446,-451,-512,-439,-472,-474],"q":["","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","?!","","","","","","","","","","",""],"op":[[0,"A40","queen's pawn game"],[1,"A45","indian defense"],[2,"A50","indian defense: normal variation"],[4,"E10","indian defense: anti-nimzo-indian"],[5,"E12","queen's indian defense"],[6,"E15","queen's indian defense: fianchetto variation"],[7,"E15","queen's indian defense: fianchetto variation, traditional line"],[9,"E17","queen's indian defense: traditional variation"],[10,"E17","queen's indian defense: anti-queen's indian system"],[12,"E18","queen's indian defense: classical variation, traditional variation"],[13,"E18","queen's indian defense: classical variation, traditional variation, nimzowitsch line"]]},{"who":"carlsen – ernst","where":"wijk aan zee 2004","nick":"a thirteen-year-old's attack","res":"1-0","san":["e4","c6","d4","d5","Nc3","dxe4","Nxe4","Bf5","Ng3","Bg6","h4","h6","Nf3","Nd7","h5","Bh7","Bd3","Bxd3","Qxd3","e6","Bf4","Ngf6","O-O-O","Be7","Ne4","Qa5","Kb1","O-O","Nxf6+","Nxf6","Ne5","Rad8","Qe2","c5","Ng6","fxg6","Qxe6+","Kh8","hxg6","Ng8","Bxh6","gxh6","Rxh6+","Nxh6","Qxe7","Nf7","gxf7","Kg7","Rd3","Rd6","Rg3+","Rg6","Qe5+","Kxf7","Qf5+","Rf6","Qd7#"],"uci":["e2e4","c7c6","d2d4","d7d5","b1c3","d5e4","c3e4","c8f5","e4g3","f5g6","h2h4","h7h6","g1f3","b8d7","h4h5","g6h7","f1d3","h7d3","d1d3","e7e6","c1f4","g8f6","e1c1","f8e7","g3e4","d8a5","c1b1","e8g8","e4f6","d7f6","f3e5","a8d8","d3e2","c6c5","e5g6","f7g6","e2e6","g8h8","h5g6","f6g8","f4h6","g7h6","h1h6","g8h6","e6e7","h6f7","g6f7","h8g7","d1d3","d8d6","d3g3","d6g6","e7e5","g7f7","e5f5","g6f6","f5d7"],"ev":[33,34,21,33,36,39,30,45,42,30,30,33,26,36,31,31,32,26,28,28,16,42,37,45,37,48,47,67,50,53,48,56,13,86,89,320,342,329,354,519,542,537,545,550,550,542,549,692,544,999,999,999,999,999,999,"M1","#"],"q":["","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","?!","","","","","","","","","","","","","","?!","","","","","","",""],"op":[[0,"B00","king's pawn game"],[1,"B10","caro-kann defense"],[6,"B15","caro-kann defense: main line"],[7,"B18","caro-kann defense: classical variation"],[10,"B18","caro-kann defense: classical variation, main line"],[13,"B19","caro-kann defense: classical variation"],[14,"B19","caro-kann defense: classical variation, spassky variation"]]},{"who":"gibaud – lazard","where":"paris 1924","nick":"the shortest loss","res":"0-1","san":["d4","Nf6","Nd2","e5","dxe5","Ng4","h3","Ne3"],"uci":["d2d4","g8f6","b1d2","e7e5","d4e5","f6g4","h2h3","g4e3"],"ev":[36,36,-2,60,63,59,-593,-580],"q":["","","","","","","??","!!"],"op":[[0,"A40","queen's pawn game"],[1,"A45","indian defense"],[3,"A45","indian defense: lazard gambit"]]},{"who":"spassky – fischer","where":"reykjavík 1972, game 3","nick":"fischer's first win over spassky","res":"0-1","san":["d4","Nf6","c4","e6","Nf3","c5","d5","exd5","cxd5","d6","Nc3","g6","Nd2","Nbd7","e4","Bg7","Be2","O-O","O-O","Re8","Qc2","Nh5","Bxh5","gxh5","Nc4","Ne5","Ne3","Qh4","Bd2","Ng4","Nxg4","hxg4","Bf4","Qf6","g3","Bd7","a4","b6","Rfe1","a6","Re2","b5","Rae1","Qg6","b3","Re7","Qd3","Rb8","axb5","axb5","b4","c4","Qd2","Rbe8","Re3","h5","R3e2","Kh7","Re3","Kg8","R3e2","Bxc3","Qxc3","Rxe4","Rxe4","Rxe4","Rxe4","Qxe4","Bh6","Qg6","Bc1","Qb1","Kf1","Bf5","Ke2","Qe4+","Qe3","Qc2+","Qd2","Qb3","Qd4","Bd3+"],"uci":["d2d4","g8f6","c2c4","e7e6","g1f3","c7c5","d4d5","e6d5","c4d5","d7d6","b1c3","g7g6","f3d2","b8d7","e2e4","f8g7","f1e2","e8g8","e1g1","f8e8","d1c2","f6h5","e2h5","g6h5","d2c4","d7e5","c4e3","d8h4","c1d2","e5g4","e3g4","h5g4","d2f4","h4f6","g2g3","c8d7","a2a4","b7b6","f1e1","a7a6","e1e2","b6b5","a1e1","f6g6","b2b3","e8e7","c2d3","a8b8","a4b5","a6b5","b3b4","c5c4","d3d2","b8e8","e2e3","h7h5","e3e2","g8h7","e2e3","h7g8","e3e2","g7c3","d2c3","e7e4","e2e4","e8e4","e1e4","g6e4","f4h6","e4g6","h6c1","g6b1","g1f1","d7f5","f1e2","b1e4","c3e3","e4c2","e3d2","c2b3","d2d4","f5d3"],"ev":[36,36,35,47,34,59,64,82,71,82,73,73,63,71,69,75,74,78,68,73,65,67,59,73,59,46,45,108,31,54,22,3,9,0,-70,-55,-64,-61,-65,-64,-102,-91,-90,-105,-93,-77,-81,-80,-73,-84,-81,-82,-91,-95,-86,-75,-117,-86,-95,-78,-123,-119,-127,-126,-130,-120,-142,-127,-146,-144,-160,-145,-206,-197,-221,-236,-236,-225,-228,-226,-528,-621],"q":["","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","?!",""],"op":[[0,"A40","queen's pawn game"],[1,"A45","indian defense"],[2,"A50","indian defense: normal variation"],[4,"E10","indian defense: anti-nimzo-indian"],[11,"A61","benoni defense"],[12,"A61","benoni defense: knight's tour variation"],[19,"A77","benoni defense: classical variation, czerniak defense, tal line"]]},{"who":"tal – larsen","where":"bled 1965, game 10","nick":"the knight sacrifice on e6","res":"1-0","san":["e4","c5","Nf3","Nc6","d4","cxd4","Nxd4","e6","Nc3","d6","Be3","Nf6","f4","Be7","Qf3","O-O","O-O-O","Qc7","Ndb5","Qb8","g4","a6","Nd4","Nxd4","Bxd4","b5","g5","Nd7","Bd3","b4","Nd5","exd5","exd5","f5","Rde1","Rf7","h4","Bb7","Bxf5","Rxf5","Rxe7","Ne5","Qe4","Qf8","fxe5","Rf4","Qe3","Rf3","Qe2","Qxe7","Qxf3","dxe5","Re1","Rd8","Rxe5","Qd6","Qf4","Rf8","Qe4","b3","axb3","Rf1+","Kd2","Qb4+","c3","Qd6","Bc5","Qxc5","Re8+","Rf8","Qe6+","Kh8","Qf7"],"uci":["e2e4","c7c5","g1f3","b8c6","d2d4","c5d4","f3d4","e7e6","b1c3","d7d6","c1e3","g8f6","f2f4","f8e7","d1f3","e8g8","e1c1","d8c7","d4b5","c7b8","g2g4","a7a6","b5d4","c6d4","e3d4","b7b5","g4g5","f6d7","f1d3","b5b4","c3d5","e6d5","e4d5","f7f5","d1e1","f8f7","h2h4","c8b7","d3f5","f7f5","e1e7","d7e5","f3e4","b8f8","f4e5","f5f4","e4e3","f4f3","e3e2","f8e7","e2f3","d6e5","h1e1","a8d8","e1e5","e7d6","f3f4","d8f8","f4e4","b4b3","a2b3","f8f1","c1d2","d6b4","c2c3","b4d6","d4c5","d6c5","e5e8","f1f8","e4e6","g8h8","e6f7"],"ev":[33,42,32,37,29,35,39,40,42,83,60,66,50,63,47,96,83,99,92,102,97,97,92,93,96,96,100,103,48,61,-82,-51,-86,0,-82,225,271,265,151,189,193,186,211,207,202,225,238,244,254,270,283,295,291,318,321,431,448,436,477,554,545,552,578,604,610,628,605,596,607,633,646,655,653],"q":["","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","?!","","","","","?","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","","!","","!","",""],"op":[[0,"B00","king's pawn game"],[1,"B20","sicilian defense"],[3,"B30","sicilian defense: old sicilian"],[4,"B32","sicilian defense: open"],[7,"B44","sicilian defense: taimanov variation"],[14,"B82","sicilian defense: scheveningen variation, tal variation"]]}];
  // pieces: colin m.l. burnett's set ("cburnett", the lichess default; wikimedia commons, bsd license).
  // drawn from svg each time, so they stay sharp at any size
  const PIECE_SVG = {"p":["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"45\" height=\"45\"><path d=\"M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z\" fill=\"#fff\" stroke=\"#000\" stroke-width=\"1.5\" stroke-linecap=\"round\"/></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"45\" height=\"45\"><path d=\"M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z\" stroke=\"#000\" stroke-width=\"1.5\" stroke-linecap=\"round\"/></svg>"],"r":["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"45\" height=\"45\"><g fill=\"#fff\" fill-rule=\"evenodd\" stroke=\"#000\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M9 39h27v-3H9v3zm3-3v-4h21v4H12zm-1-22V9h4v2h5V9h5v2h5V9h4v5\" stroke-linecap=\"butt\"/><path d=\"M34 14l-3 3H14l-3-3\"/><path d=\"M31 17v12.5H14V17\" stroke-linecap=\"butt\" stroke-linejoin=\"miter\"/><path d=\"M31 29.5l1.5 2.5h-20l1.5-2.5\"/><path d=\"M11 14h23\" fill=\"none\" stroke-linejoin=\"miter\"/></g></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"45\" height=\"45\"><g fill-rule=\"evenodd\" stroke=\"#000\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M9 39h27v-3H9v3zm3.5-7l1.5-2.5h17l1.5 2.5h-20zm-.5 4v-4h21v4H12z\" stroke-linecap=\"butt\"/><path d=\"M14 29.5v-13h17v13H14z\" stroke-linecap=\"butt\" stroke-linejoin=\"miter\"/><path d=\"M14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z\" stroke-linecap=\"butt\"/><path d=\"M12 35.5h21m-20-4h19m-18-2h17m-17-13h17M11 14h23\" fill=\"none\" stroke=\"#fff\" stroke-width=\"1\" stroke-linejoin=\"miter\"/></g></svg>"],"b":["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"45\" height=\"45\"><g fill=\"none\" fill-rule=\"evenodd\" stroke=\"#000\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><g fill=\"#fff\" stroke-linecap=\"butt\"><path d=\"M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z\"/><path d=\"M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z\"/><path d=\"M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z\"/></g><path d=\"M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5\" stroke-linejoin=\"miter\"/></g></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"45\" height=\"45\"><g fill=\"none\" fill-rule=\"evenodd\" stroke=\"#000\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><g fill=\"#000\" stroke-linecap=\"butt\"><path d=\"M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z\"/><path d=\"M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z\"/><path d=\"M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z\"/></g><path d=\"M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5\" stroke=\"#fff\" stroke-linejoin=\"miter\"/></g></svg>"],"n":["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"45\" height=\"45\"><g fill=\"none\" fill-rule=\"evenodd\" stroke=\"#000\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21\" fill=\"#fff\"/><path d=\"M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3\" fill=\"#fff\"/><path d=\"M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0zm5.433-9.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z\" fill=\"#000\"/></g></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"45\" height=\"45\"><g fill=\"none\" fill-rule=\"evenodd\" stroke=\"#000\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21\" fill=\"#000\"/><path d=\"M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3\" fill=\"#000\"/><path d=\"M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0zm5.433-9.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z\" fill=\"#fff\" stroke=\"#fff\"/><path d=\"M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34-2.37-4.49-5.79-6.64-9.19-7.16l-.51-.1z\" fill=\"#fff\" stroke=\"none\"/></g></svg>"],"q":["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"45\" height=\"45\"><g fill=\"#fff\" fill-rule=\"evenodd\" stroke=\"#000\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M8 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zm16.5-4.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM41 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM16 8.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM33 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0z\"/><path d=\"M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14l2 12z\" stroke-linecap=\"butt\"/><path d=\"M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z\" stroke-linecap=\"butt\"/><path d=\"M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0\" fill=\"none\"/></g></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"45\" height=\"45\"><g fill-rule=\"evenodd\" stroke=\"#000\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><g fill=\"#000\"><circle cx=\"6\" cy=\"12\" r=\"2.75\"/><circle cx=\"14\" cy=\"9\" r=\"2.75\"/><circle cx=\"22.5\" cy=\"8\" r=\"2.75\"/><circle cx=\"31\" cy=\"9\" r=\"2.75\"/><circle cx=\"39\" cy=\"12\" r=\"2.75\"/></g><path d=\"M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z\" stroke-linecap=\"butt\"/><path d=\"M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z\" stroke-linecap=\"butt\"/><path d=\"M11 38.5a35 35 1 0 0 23 0\" fill=\"none\" stroke-linecap=\"butt\"/><path d=\"M11 29a35 35 1 0 1 23 0m-21.5 2.5h20m-21 3a35 35 1 0 0 22 0m-23 3a35 35 1 0 0 24 0\" fill=\"none\" stroke=\"#fff\"/></g></svg>"],"k":["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"45\" height=\"45\"><g fill=\"none\" fill-rule=\"evenodd\" stroke=\"#000\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M22.5 11.63V6M20 8h5\" stroke-linejoin=\"miter\"/><path d=\"M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5\" fill=\"#fff\" stroke-linecap=\"butt\" stroke-linejoin=\"miter\"/><path d=\"M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z\" fill=\"#fff\"/><path d=\"M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0\"/></g></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"45\" height=\"45\"><g fill=\"none\" fill-rule=\"evenodd\" stroke=\"#000\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M22.5 11.63V6\" stroke-linejoin=\"miter\"/><path d=\"M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5\" fill=\"#000\" stroke-linecap=\"butt\" stroke-linejoin=\"miter\"/><path d=\"M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z\" fill=\"#000\"/><path d=\"M20 8h5\" stroke-linejoin=\"miter\"/><path d=\"M32 29.5s8.5-4 6.03-9.65C34.15 14 25 18 22.5 24.5l.01 2.1-.01-2.1C20 18 9.906 14 6.997 19.85c-2.497 5.65 4.853 9 4.853 9\" stroke=\"#fff\"/><path d=\"M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0\" stroke=\"#fff\"/></g></svg>"]};
  const PIECE = {};
  for (const k in PIECE_SVG) PIECE[k] = PIECE_SVG[k].map((d) => {
    const im = new Image();
    im.onload = () => { if (game.x && game.ply >= -1 && document.documentElement.dataset.bg === "1-0") game.draw(game.ply); };
    im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(d);
    return im;
  });
  const BOARD = { a: "#54456e", b: "#3a2f52", white: "#efe7d6", black: "#d4af5a", mark: "rgba(212,175,90,0.28)" };
  // move verdicts from stockfish 16 (depth 18, precomputed): ev is white's eval after each move, in
  // centipawns or "M3" / "-M3" / "#"; q is the verdict, by the drop in winning chances (lichess's scale):
  // ?! 10%+, ? 20%+, ?? 30%+; ! the engine's choice when the next best is 20% worse; !! the same, as a sacrifice
  const QCOL = { "!!": "#4fd1c5", "!": "#7fb6ff", "?!": "#e8c547", "?": "#ee9a4d", "??": "#e8575a" };
  function winW(e) {                                   // white's winning chances, 0..1, from an eval
    if (e === "#") return null;
    if (typeof e === "string") return e[0] === "-" ? 0 : 1;
    return 1 / (1 + Math.exp(-0.00368208 * e));
  }
  function evText(e) { return typeof e === "string" ? e.replace("-", "−") : (e >= 0 ? "+" : "−") + (Math.abs(e) / 100).toFixed(1); }
  const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR".split("/").map((row) => [...row.replace(/\d/g, (d) => " ".repeat(+d))]);
  function play(board, m) {                            // apply one uci move, with castling, en passant and promotion
    const b = board.map((r) => r.slice()), fc = m.charCodeAt(0) - 97, fr = 8 - +m[1], tc = m.charCodeAt(2) - 97, tr = 8 - +m[3];
    let p = b[fr][fc];
    if (/[kK]/.test(p) && Math.abs(tc - fc) === 2) { const rc = tc > fc ? 7 : 0, nc = tc > fc ? 5 : 3; b[fr][nc] = b[fr][rc]; b[fr][rc] = " "; }
    if (/[pP]/.test(p) && fc !== tc && b[tr][tc] === " ") b[fr][tc] = " ";
    if (m[4]) p = p === "P" ? m[4].toUpperCase() : m[4];
    b[tr][tc] = p; b[fr][fc] = " ";
    return b;
  }
  const game = {
    accent: BOARD.black, bg: "#120e1a",
    setup(x, w, h) { this.x = x; this.w = w; this.h = h; this.ply = -2; if (!this.G) this.load(); },
    load() {
      // my own game comes first (marked mine), every visit; after it, the famous ones at random
      const first = this.k === undefined ? GAMES.findIndex((g) => g.mine) : -1;
      let k = first; if (k < 0) do { k = (Math.random() * GAMES.length) | 0; } while (GAMES.length > 1 && (k === this.k || GAMES[k].mine));
      this.k = k; this.G = GAMES[k]; this.boards = [START];
      for (const m of this.G.uci) this.boards.push(play(this.boards[this.boards.length - 1], m));
      this.t0 = null; this.ply = -2;
    },
    piece(p, px, py, sq) {
      const im = PIECE[p.toLowerCase()][p === p.toUpperCase() ? 0 : 1];
      if (im.complete && im.naturalWidth) this.x.drawImage(im, px, py, sq, sq);
    },
    draw(ply) {
      const { x, w, h, G } = this;
      x.fillStyle = "#120e1a"; x.fillRect(0, 0, w, h);
      const tall = h > w * 1.2;                         // phones: board along the bottom, moves above it
      // keep the board clear of the header bar (scenes lay out in logical px, so divide by RLK)
      const hd = document.querySelector("header"), hb = hd ? Math.max(0, hd.getBoundingClientRect().bottom / (window.RLK || 1)) : 0;
      const sz = tall ? w * 0.92 : Math.min((h - hb) * 0.92, w * 0.6), sq = sz / 8;
      const ox = tall ? w - sz - w * 0.015 : w - sz - Math.max(16, w * 0.03), oy = tall ? h - sz - h * 0.06 : hb + (h - hb - sz) / 2;
      const board = this.boards[ply + 1];
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        x.fillStyle = (r + c) % 2 ? BOARD.b : BOARD.a;
        x.fillRect(ox + c * sq, oy + r * sq, sq + 0.5, sq + 0.5);
      }
      if (ply >= 0) {                                   // last move: from and to squares
        const m = G.uci[ply], f = [m.charCodeAt(0) - 97, 8 - +m[1]], t = [m.charCodeAt(2) - 97, 8 - +m[3]];
        x.fillStyle = BOARD.mark;
        x.fillRect(ox + f[0] * sq, oy + f[1] * sq, sq, sq); x.fillRect(ox + t[0] * sq, oy + t[1] * sq, sq, sq);
      }
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (board[r][c] !== " ") this.piece(board[r][c], ox + c * sq, oy + r * sq, sq);
      const q = ply >= 0 && G.q ? G.q[ply] : "";
      if (q) {                                          // the mark, as a light translucent badge in the corner of the square the piece landed on
        const m = G.uci[ply], bx = ox + (m.charCodeAt(2) - 97 + 1) * sq - sq * 0.16, by = oy + (8 - +m[3]) * sq + sq * 0.16, br = sq * 0.15;
        x.globalAlpha = 0.6; x.fillStyle = QCOL[q]; x.beginPath(); x.arc(bx, by, br, 0, 7); x.fill(); x.globalAlpha = 1;
        x.fillStyle = "#fbf7ee"; x.font = `bold ${Math.round(br * (q.length > 1 ? 1.0 : 1.3))}px ${MONO}`; x.textAlign = "center"; x.textBaseline = "middle";
        x.fillText(q, bx, by + br * 0.06);
      }
      if (G.ev) {                                       // eval bar along the board's left edge: white's share from the bottom
        const e = ply >= 0 ? G.ev[ply] : 20, p0 = winW(e), bw = Math.max(5, sq * 0.09), bx = ox - bw - Math.max(4, sq * 0.06);
        const p = p0 === null ? (G.res === "1-0" ? 1 : 0) : p0;
        x.fillStyle = "#2a2233"; x.fillRect(bx, oy, bw, sz);
        x.fillStyle = BOARD.white; x.fillRect(bx, oy + sz * (1 - p), bw, sz * p);
        x.fillStyle = "rgba(212,175,90,0.6)"; x.fillRect(bx - 1, oy + sz / 2 - 0.5, bw + 2, 1);
        x.font = `${Math.max(10, Math.round(sq * 0.15))}px ${MONO}`; x.textAlign = "right"; x.textBaseline = "top";
        x.fillStyle = "rgba(239,231,214,0.55)";            // the number, under the bar
        if (bx > 48) x.fillText(e === "#" ? G.res : ply >= 0 ? evText(e) : "+0.2", bx + bw, oy + sz + 4);
      }
      // files and ranks, small, outside the board
      x.font = `${Math.max(10, Math.round(sq * 0.14))}px ${MONO}`; x.fillStyle = "rgba(239,231,214,0.3)"; x.textAlign = "center"; x.textBaseline = "top";
      for (let c = 0; c < 8; c++) x.fillText("abcdefgh"[c], ox + (c + 0.5) * sq, oy + sz + 4);
      // the game, and its moves down the left edge, newest at the bottom, fading upwards
      const lx = Math.max(14, w * 0.02), fs = Math.max(11, Math.round(h * 0.017));
      x.textAlign = "left"; x.textBaseline = "alphabetic";
      x.font = `italic ${Math.round(fs * 1.7)}px ${SERIF}`; x.fillStyle = "rgba(239,231,214,0.8)";
      const ty = Math.max(h * 0.1, 92);
      x.fillText(G.who, lx, ty);
      x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(239,231,214,0.42)";
      x.fillText(`${G.where} · ${G.nick}`, lx, ty + fs * 1.7);
      // the opening, as far as the book knows it by this move (lichess's opening names, cc0): it narrows as the game goes
      let op = null; if (G.op) for (const o of G.op) if (o[0] <= ply) op = o;
      if (op) {
        const room = (tall ? w - 8 : w - sz - 40) - lx;
        x.fillStyle = "rgba(212,175,90,0.5)"; x.fillText(op[1].toLowerCase(), lx, ty + fs * 3.2);
        const cx = lx + x.measureText(op[1] + " ").width;
        let name = op[2];
        while (name.length > 8 && cx + x.measureText(name).width > lx + room) name = name.slice(0, -2).replace(/[\s,:]+$/, "") + "…";
        x.fillStyle = "rgba(239,231,214,0.55)"; x.fillText(name, cx, ty + fs * 3.2);
      }
      const my = ty + fs * 4.7;
      if (ply >= 0 && G.ev) {                           // the last move in words: its verdict and what it did to white's chances
        const pc = (e) => { const v = winW(e); return v === null ? (G.res === "1-0" ? 100 : 0) : Math.round(v * 100); };
        const before = ply ? pc(G.ev[ply - 1]) : 54, after = pc(G.ev[ply]), n = `${(ply >> 1) + 1}${ply % 2 ? "…" : "."} ${G.san[ply]}`;
        x.fillStyle = "rgba(239,231,214,0.6)"; x.fillText(n, lx, my);
        let px = lx + x.measureText(n).width;
        if (q) { x.fillStyle = QCOL[q]; x.fillText(q, px, my); px += x.measureText(q).width; }
        px += x.measureText(" ").width;
        x.fillStyle = "rgba(239,231,214,0.42)";
        let tail = G.ev[ply] === "#" ? "· checkmate" : `· white's chances ${before}% → ${after}%`;
        if (px + x.measureText(tail).width > (tall ? w - 8 : w - sz - 40) && G.ev[ply] !== "#") tail = `· white ${before}% → ${after}%`;
        x.fillText(tail, px, my);
      }
      const lh = Math.max(14, h * 0.026), top = ty + fs * 6.7, rows = Math.floor(((tall ? oy - lh : h * 0.94) - top) / lh);
      const lastRow = Math.floor(Math.max(ply, 0) / 2);
      for (let i = 0; i < rows; i++) {
        const mvn = lastRow - (rows - 1 - i); if (mvn < 0) continue;
        const wi = mvn * 2, bi = wi + 1;
        const a = (0.08 + 0.5 * (i / rows)).toFixed(3), qs = G.q || [];
        const ws = `${mvn + 1}. ${wi <= ply ? G.san[wi] : ""}`;
        const cw = x.measureText("0").width, num = `${mvn + 1}. `;
        // marked moves keep their verdict's color in the list
        const mv = (k, px) => {
          x.fillStyle = `rgba(185,190,200,${a})`; x.fillText(G.san[k], px, top + i * lh);
          if (qs[k]) { x.globalAlpha = Math.min(1, a * 1.8); x.fillStyle = QCOL[qs[k]]; x.fillText(qs[k], px + x.measureText(G.san[k]).width, top + i * lh); x.globalAlpha = 1; }
        };
        x.fillStyle = `rgba(185,190,200,${a})`; x.fillText(num, lx, top + i * lh);
        if (wi <= ply) mv(wi, lx + x.measureText(num).width);
        if (bi <= ply) mv(bi, lx + cw * 13);
      }
      if (ply === G.san.length - 1) { x.fillStyle = BOARD.black; x.font = `${Math.round(fs * 1.4)}px ${MONO}`; x.fillText(G.res, lx, top + rows * lh + lh * 0.4); }
    },
    frame(t) {
      if (this.t0 === null || t < this.t0) this.t0 = t;
      const n = this.G.san.length, e = t - this.t0, ply = Math.floor(e / 1.5) - 1;   // a move every 1.5 s
      if (ply > n + 5 || this.skip) { this.skip = false; this.load(); this.t0 = t; return this.frame(t); }
      const p = Math.min(ply, n - 1);
      if (p !== this.ply) { this.ply = p; this.draw(p); if (p === n - 1 && window.RLAch) RLAch.unlock("mate"); }
    },
    still() { const p = this.G.san.length - 1; this.ply = p; this.draw(p); },
  };
  window.addEventListener("pointerdown", (e) => {
    const r = document.documentElement;
    if (r.dataset.bg !== "1-0" || r.classList.contains("still") || e.target.closest("a,button,input,textarea,select,label,.panel,header")) return;
    game.skip = true;
  });

  // ---------- galton: quincunx runs at different biases, each one pressed into a stack of past runs ----------
  // every run picks a bias p (pegs lean with it) and a depth n. balls are colored by how far right they
  // have drifted, along a sunset: gold on the left through coral and pink to violet on the right. the bins fill towards binomial(n, p), with its normal approximation drawn over them;
  // every run drops a set number of balls, sized so its tallest bin should just about fill; when the last one
  // is counted, the histogram is pressed into the history in the side gutters and a new run starts. a ball
  // is counted in its bin as it leaves the bottom row of pegs, and keeps falling off the screen.
  // dragging sideways tilts the board, which sets p. some runs are played on pólya's urn instead: a ball that has
  // gone right j times in i bounces goes right again with probability (j + 1) / (i + 2), so luck feeds on itself,
  // and the bell is gone: every bin is equally likely.
  const GAL = { ramp: [[255, 214, 112], [255, 152, 72], [244, 96, 108], [206, 72, 156], [128, 74, 186]], peg: "rgba(226,176,196,0.5)", curve: "rgba(255,228,214,0.8)" };
  const galCol = (u) => {                              // left to right along the ramp's stops
    const R = GAL.ramp, f = Math.max(0, Math.min(1, u)) * (R.length - 1), i = Math.min(R.length - 2, Math.floor(f)), t = f - i;
    const c = R[i].map((v, j) => Math.round(v + (R[i + 1][j] - v) * t)); return `rgb(${c[0]},${c[1]},${c[2]})`;
  };
  const BIAS = [0.5, 0.5, 0.35, 0.65, 0.25, 0.75, 0.45, 0.55];
  const galton = {
    accent: "#ff7f6e", bg: "#0b0710",
    action: { label: () => "drop ●", run: () => galton.drop(true), hold: true, title: "drop a ball (hold for a stream)" },
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h; seed = 3 + ((Math.random() * 1e6) | 0);
      this.wide = w / h > 1.1; this.past = this.past || []; this.gone = [];
      this.run(this.ask || 0.5, 22); this.hand = typeof this.ask === "number"; this.ask = null;
    },
    // a new window size: the same run, its pegs re-spaced, the falling balls carried along
    resize(x, w, h) {
      if (!this.balls) return this.setup(x, w, h);
      const s0 = this.s, sy0 = this.sy, cx0 = this.cx, y00 = this.y0;
      this.x = x; this.w = w; this.h = h; this.wide = w / h > 1.1;
      this.geom();
      for (const g of this.gone) { g.x = this.cx + (g.x - cx0) * this.s / s0; g.y = this.y0 + (g.y - y00) * this.sy / sy0; }
    },
    geom() {
      const { w, h } = this, span = this.wide ? w * 0.62 : w * 0.96;
      this.s = span / (this.R + 1); this.sy = h * 0.5 / this.R;
      this.cx = w * 0.5 - (this.p - 0.5) * this.s * this.R * 0.5; this.y0 = h * (this.wide ? 0.12 : 0.135);
      this.cap = Math.floor(h * 0.26 / 5);
    },
    next() { this.runs = (this.runs || 0) + 1; this.run(this.runs === 1 || rnd() < 0.2 ? "polya" : BIAS[(rnd() * BIAS.length) | 0]); },
    run(p, R) {
      this.R = R || [16, 18, 20, 22, 24][(rnd() * 5) | 0]; this.hand = false;
      this.urn = p === "polya"; this.p = this.urn ? 0.5 : p;
      // the board fans across the middle; the gutters keep the history
      this.geom();
      this.balls = []; this.empty();
    },
    // empty bins, and enough balls to come to fill them at this p
    empty() {
      this.bins = new Array(this.R + 1).fill(0); this.n = 0;
      // the most likely bin holds a fraction max(law) of the balls; drop enough to fill it to ~90%
      this.N = Math.max(30, Math.round(this.cap * (this.urn ? 0.75 : 0.9) / Math.max(...this.law()))); this.dropped = 0;
    },
    // the chance of each bin: binomial(R, p), or 1 / (R + 1) for all of them on the urn
    law() {
      const { R, p } = this; if (this.urn) return new Array(R + 1).fill(1 / (R + 1));
      const out = [Math.pow(1 - p, R)]; for (let k = 1; k <= R; k++) out.push(out[k - 1] * (R - k + 1) / k * p / (1 - p));
      return out;
    },
    right(i, k) { return this.urn ? (k + 1) / (i + 2) : this.p; },   // the chance of going right at peg k of row i
    tilt(p) {
      p = Math.round(Math.max(0.05, Math.min(0.95, p)) * 100) / 100;
      if (p === this.p && !this.urn) return;
      this.urn = false; this.hand = true; this.p = p; this.geom(); this.empty();
      if ((p === 0.05 || p === 0.95) && window.RLAch) window.RLAch.unlock("tilt");
    },
    share() { return this.urn ? "polya" : this.hand ? String(this.p) : ""; },
    open(s) {
      if (s === "polya") this.ask = s;                  // setup picks it up
      else if (/^0?\.\d\d?$/.test(s) && +s >= 0.05 && +s <= 0.95) this.ask = +s;
    },
    pegX(i, k) { return this.cx + (k - i / 2) * this.s; },
    drop(mine) { if (mine && this.balls.length > 500) return; this.dropped++; this.balls.push({ i: 0, k: 0, p: 0, v: 0.12 + rnd() * 0.06, mine: !!mine, dir: rnd() < this.right(0, 0) }); },
    tick() {
      for (const g of this.gone) { g.vy += 0.3; g.y += g.vy; g.x += g.vx; }
      if (this.gone.length) this.gone = this.gone.filter((g) => g.y < this.h + 10);
      for (let j = this.urn ? 2 : 1; j--;) if (this.dropped < this.N && this.balls.length < (this.urn ? 320 : 150) && rnd() < 0.85) this.drop();
      for (const b of this.balls) {
        b.p += b.v;
        if (b.p >= 1) { b.p -= 1; b.i++; if (b.dir) b.k++; b.dir = rnd() < this.right(b.i, b.k); }
      }
      this.balls = this.balls.filter((b) => {
        if (b.i < this.R) return true;
        this.bins[b.k]++; this.n++;                      // counted on the way through, then it falls free
        this.gone.push({ x: this.pegX(this.R, b.k), y: this.y0 + this.R * this.sy, vx: (b.dir ? 0.3 : -0.3) * this.s * b.v, vy: this.sy * b.v, col: galCol(b.k / this.R), r: b.mine ? 3.6 : 2.6 });
        return false;
      });
      if (this.dropped >= this.N && !this.balls.length) {           // the last ball is in
        this.past.push({ bins: this.bins.slice(), R: this.R, p: this.p, urn: this.urn, n: this.n });
        if (this.past.length > 8) this.past.shift();
        this.next();
      }
    },
    drawPast() {                                       // small multiples of earlier runs, stacked like a ridgeline
      const { x, w, h, past } = this; if (!past.length) return;
      const colW = this.wide ? w * 0.15 : w * 0.42, left = this.wide ? Math.max(14, w * 0.015) : w * 0.04;
      const rowH = this.wide ? h * 0.085 : h * 0.06, top = this.wide ? h * 0.14 : h * 0.72;
      const list = this.wide ? past : past.slice(-3);
      list.forEach((P, j) => {
        const base = top + (j + 1) * rowH, mx = Math.max(...P.bins, 1), bw = colW / (P.R + 1), fade = 0.35 + 0.65 * ((j + 1) / list.length);
        x.beginPath(); x.moveTo(left, base);
        P.bins.forEach((v, k) => { const y = base - (v / mx) * rowH * 1.5; x.lineTo(left + k * bw, y); x.lineTo(left + (k + 1) * bw, y); });
        x.lineTo(left + (P.R + 1) * bw, base); x.closePath();
        x.fillStyle = "#0b0710"; x.fill();
        x.strokeStyle = P.urn ? "rgb(226,206,220)" : galCol(P.p); x.globalAlpha = fade; x.lineWidth = 1.2; x.stroke();
        x.fillStyle = "rgba(222,206,216,0.6)"; x.font = `11px ${MONO}`; x.textAlign = "left";
        x.fillText(`${P.urn ? "pólya" : "p " + P.p.toFixed(2)} · n ${P.R}`, left + colW + 6, base - 2);
        x.globalAlpha = 1;
      });
    },
    draw() {
      const { x, w, h, R, s } = this;
      x.fillStyle = "#0b0710"; x.fillRect(0, 0, w, h);
      this.drawPast();
      // pegs lean in the direction of the bias
      x.strokeStyle = GAL.peg; x.lineWidth = 2; x.lineCap = "round"; x.beginPath();
      for (let i = 0; i < R; i++) for (let k = 0; k <= i; k++) {
        const px = this.pegX(i, k), py = this.y0 + i * this.sy, lean = (this.right(i, k) - 0.5) * 1.6;
        x.moveTo(px - lean * 3, py - 3); x.lineTo(px + lean * 3, py + 3);
      }
      x.stroke();
      for (const b of this.balls) {
        const x0 = this.pegX(b.i, b.k), x1 = this.pegX(b.i + 1, b.k + (b.dir ? 1 : 0));
        const bx = x0 + (x1 - x0) * b.p, by = this.y0 + (b.i + b.p) * this.sy - Math.sin(b.p * Math.PI) * this.sy * 0.6;
        x.fillStyle = b.mine ? "#fff4dc" : galCol(b.i ? b.k / b.i : 0.5);
        x.beginPath(); x.arc(bx, by, b.mine ? 3.6 : 2.6, 0, 7); x.fill();
      }
      const base = h * 0.95, cell = 5, bw = s * 0.72;
      for (let k = 0; k <= R; k++) {
        const bx = this.pegX(R, k) - bw / 2; x.fillStyle = galCol(k / R);
        for (let j = 0; j < this.bins[k]; j++) x.fillRect(bx, base - (j + 1) * cell, bw, cell - 1.5);
      }
      for (const g of this.gone) { x.fillStyle = g.col; x.beginPath(); x.arc(g.x, g.y, g.r, 0, 7); x.fill(); }
      // the law of the bins as dots: binomial(n, p) with its normal approximation N(np, np(1-p)) as a curve, or a flat line
      const tot = Math.max(this.n, 1), p = this.p, mu = R * p, sd = Math.sqrt(R * p * (1 - p));
      x.fillStyle = GAL.curve;
      this.law().forEach((pk, k) => { x.beginPath(); x.arc(this.pegX(R, k), base - tot * pk * cell, 2, 0, 7); x.fill(); });
      x.strokeStyle = GAL.curve; x.lineWidth = 1; x.beginPath();
      if (this.urn) { const y = base - tot * cell / (R + 1); x.moveTo(this.pegX(R, -0.5), y); x.lineTo(this.pegX(R, R + 0.5), y); }
      else for (let u = -0.5; u <= R + 0.5; u += 0.1) {
        const d = Math.exp(-((u - mu) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI));
        const px = this.pegX(R, u), py = base - tot * d * cell;
        u === -0.5 ? x.moveTo(px, py) : x.lineTo(px, py);
      }
      x.stroke();
      x.font = `12px ${MONO}`;
      x.textAlign = "center"; x.fillStyle = this.urn ? "rgb(226,206,220)" : galCol(p);
      x.fillText(this.urn ? (this.wide ? "p = (rights + 1) / (bounces + 2)" : "pólya's urn") : `p = ${p.toFixed(2)}`, this.pegX(0, 0), this.y0 - 16);
      x.textAlign = "left"; x.fillStyle = "rgba(222,206,216,0.65)";
      x.fillText(this.urn ? `${this.wide ? "pólya's urn: " : ""}every bin has chance 1/${R + 1}   balls ${this.n}` : `binomial(${R}, ${p.toFixed(2)}) ≈ N(${mu.toFixed(1)}, ${(sd * sd).toFixed(2)})   balls ${this.n}`, Math.max(14, w * 0.02), h - 14);
    },
    frame() { this.tick(); this.draw(); },
    still() { for (let i = 0; i < 900; i++) this.tick(); this.draw(); },
  };

  // ---------- attractor: random clifford attractors that build, then hand over to the next ----------
  // x' = sin(a y) + c cos(a x),  y' = sin(b x) + d cos(b y). each one gets random constants
  // (degenerate picks rejected) and a random palette; after ~16 s a new one starts and the old fades out.
  const RAMPS = [                                   // [low, mid, high] over black
    [[120, 40, 200], [255, 90, 31], [242, 239, 230]],   // violet → hot → bone
    [[20, 90, 140], [57, 240, 255], [235, 250, 255]],   // deep blue → cold → ice
    [[140, 20, 70], [70, 235, 205], [235, 255, 250]],   // wine → aqua → pale
    [[110, 60, 10], [255, 170, 40], [255, 245, 210]],   // umber → amber → cream
    [[20, 100, 110], [255, 120, 85], [255, 240, 228]],  // teal → coral → shell
    [[28, 52, 150], [255, 196, 64], [255, 250, 228]],   // navy → gold → cream
    [[25, 95, 55], [255, 120, 175], [255, 236, 244]],   // forest → pink → blush
    [[70, 40, 160], [57, 240, 255], [255, 255, 255]],   // indigo → cold → white
  ];
  function ramp(r) {
    const pal = [], m = (p, q, u) => p + (q - p) * Math.min(1, Math.max(0, u)), k = [[7, 6, 10], ...r];
    for (let i = 0; i < 256; i++) {
      const t = i / 255 * 3, s = Math.min(2, t | 0), u = t - s;
      pal.push([0, 1, 2].map(j => m(k[s][j], k[s + 1][j], u) | 0));
    }
    return pal;
  }
  const attractor = {
    FADE: 5, DRAW: 7, accent: "#ff9e5e",
    bloom(px, py) {                                  // click: a new attractor grows where you point
      if (!this.slots || this.t0 === null) return;
      const fx = px / this.w, fy = py / this.h;
      const S = this.slots.reduce((b, s) => (Math.hypot(s.x - fx, s.y - fy) < Math.hypot(b.x - fx, b.y - fy) ? s : b));
      S.x = fx; S.y = fy; S.next = this.now - this.t0;
    },
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h;
      // hit grid at 1/1.5 of css resolution (full res on small screens), smoothed on upscale
      this.f = w < 900 ? 1 : 1.5;
      this.sw = Math.ceil(w / this.f); this.sh = Math.ceil(h / this.f);
      this.img = x.createImageData(this.sw, this.sh);
      this.buf = document.createElement("canvas"); this.buf.width = this.sw; this.buf.height = this.sh;
      this.bx = this.buf.getContext("2d");
      this.layers = []; this.t0 = null;
      // 3 attractors side by side on wide screens, 2 stacked on narrow ones; each slot jitters on respawn
      this.slots = w / h > 1.1
        ? [{ x: 0.2, y: 0.62 }, { x: 0.53, y: 0.36 }, { x: 0.8, y: 0.66 }]
        : [{ x: 0.5, y: 0.3 }, { x: 0.5, y: 0.74 }];
      this.slots.forEach((S, i) => { S.next = i * 1.6; });   // staggered starts
      this.R = Math.min(this.sw, this.sh) * (this.slots.length === 3 ? 0.24 : 0.25);
      this.per = this.slots.length === 3 ? 26000 : 20000;     // iterations per attractor per frame
    },
    chaotic(a, b, c, d) {                            // wide spread, many cells hit, positive lyapunov exponent
      const seen = new Set(); let x = 0.1, y = 0.1, ex = 1e-7, ey = 0, lyap = 0, x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (let i = 0; i < 5000; i++) {
        const nx = Math.sin(a * y) + c * Math.cos(a * x), ny = Math.sin(b * x) + d * Math.cos(b * y);
        const qx = Math.sin(a * (y + ey)) + c * Math.cos(a * (x + ex)) - nx, qy = Math.sin(b * (x + ex)) + d * Math.cos(b * (y + ey)) - ny;
        x = nx; y = ny;
        const r = Math.hypot(qx, qy) || 1e-12; ex = qx / r * 1e-7; ey = qy / r * 1e-7;
        if (i > 200) {
          lyap += Math.log(r / 1e-7);
          seen.add(((x * 40) | 0) * 1000 + ((y * 40) | 0));
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
      return seen.size > 1400 && lyap / 4799 > 0.05 && x1 - x0 > 1.2 && y1 - y0 > 1.2;
    },
    pickParams() {                                   // reject picks that collapse to a few points
      for (let tries = 0; tries < 200; tries++) {
        const r = (lo, hi) => lo + Math.random() * (hi - lo), sg = () => (Math.random() < 0.5 ? -1 : 1);
        const p = [sg() * r(1.2, 2), sg() * r(1.2, 2), sg() * r(0.5, 1.6), sg() * r(0.5, 1.6)];
        // the constants drift by up to ±0.13 while it lives (see iterate), so the whole drift range
        // has to stay chaotic: a periodic window anywhere in it shrinks the picture to a few dots
        if ([-0.13, -0.09, -0.045, 0, 0.045, 0.09, 0.13].every(w => this.chaotic(p[0] + w, p[1] - w, p[2] + 0.5 * w, p[3] - 0.5 * w))) return p;
      }
      return [-1.4, 1.6, 1.0, 0.7];
    },
    spawn(t, S) {
      const used = new Set(this.layers.filter(L => L.fading === null).map(L => L.k));
      let k, tries = 0; do { k = (Math.random() * RAMPS.length) | 0; } while ((used.has(k) || k === S.k) && ++tries < 30);
      S.k = k;
      const p = this.pickParams(), A = Math.max(Math.abs(p[2]), Math.abs(p[3])) + 1;
      const ox = this.sw * (S.x + (Math.random() - 0.5) * 0.08), oy = this.sh * (S.y + (Math.random() - 0.5) * 0.08);
      const L = { p, k, S, ox, oy, ph: Math.random() * 6.28, pal: ramp(RAMPS[k]), born: t, d: new Float32Array(this.sw * this.sh),
        px: 0.1, py: 0.1, sc: this.R * (0.85 + Math.random() * 0.3) / A, lm: 1, fading: null };
      S.next = t - (this.t0 || 0) + 15 + Math.random() * 7;
      // the bloom starts from a random point on the attractor itself and spreads out from there
      let x = 0.1, y = 0.1; const skip = 200 + ((Math.random() * 3000) | 0);
      for (let i = 0; i < skip; i++) { const nx = Math.sin(p[0] * y) + p[2] * Math.cos(p[0] * x), ny = Math.sin(p[1] * x) + p[3] * Math.cos(p[1] * y); x = nx; y = ny; }
      L.sx = ox + x * L.sc; L.sy = oy + y * L.sc;
      const ex = (1 + Math.abs(p[2])) * L.sc, ey = (1 + Math.abs(p[3])) * L.sc;
      L.rmax = Math.hypot(Math.max(L.sx - (ox - ex), ox + ex - L.sx), Math.max(L.sy - (oy - ey), oy + ey - L.sy)) + 36 / this.f;
      this.layers.push(L);
    },
    iterate(L, n, t) {
      const age = t - L.born, w = 0.13 * Math.sin(age * 0.16 + L.ph);   // the constants drift, so each one slowly morphs as it lives
      const a = L.p[0] + w, b = L.p[1] - w, c = L.p[2] + 0.5 * w, d = L.p[3] - 0.5 * w;
      const { sw, sh } = this, D = L.d, sc = L.sc, cx = L.ox, cy = L.oy;
      let px = L.px, py = L.py;
      for (let i = 0; i < n; i++) {
        const nx = Math.sin(a * py) + c * Math.cos(a * px), ny = Math.sin(b * px) + d * Math.cos(b * py);
        px = nx; py = ny;
        const ix = (cx + px * sc) | 0, iy = (cy + py * sc) | 0;
        if (ix >= 0 && iy >= 0 && ix < sw && iy < sh) D[iy * sw + ix] += 1;
      }
      L.px = px; L.py = py;
    },
    step(t) {
      if (this.t0 === null) this.t0 = t;
      const rel = t - this.t0;
      for (const S of this.slots) {
        if (rel < S.next) continue;
        for (const L of this.layers) if (L.S === S && L.fading === null) L.fading = t;
        this.spawn(t, S);
      }
      this.layers = this.layers.filter(L => L.fading === null || t - L.fading < this.FADE);
      for (const L of this.layers) if (L.fading === null) this.iterate(L, this.per, t);
    },
    render(t) {
      const px = this.img.data, n = this.sw * this.sh;
      px.fill(0);
      for (const L of this.layers) {
        const D = L.d, P = L.pal;
        // despeckle: where the orbit lingers it piles hits into a pixel or two far above their neighbours,
        // which shows as hard bright specks; cap each pixel near its neighbourhood before tone-mapping
        const sw0 = this.sw, cap = (i) => { const v = D[i], nb = (D[i - 1] + D[i + 1] + D[i - sw0] + D[i + sw0]) * 0.25; return v > nb * 1.8 + 1 ? nb * 1.8 + 1 : v; };
        if (L.fading === null) { let mx = 1; for (let i = sw0 + 1; i < n - sw0 - 1; i++) if (D[i] > 0.5) { const v = cap(i); if (v > mx) mx = v; } L.lm = Math.log(mx + 1); }
        const al = L.fading === null ? Math.pow(Math.min(1, (t - L.born) / this.DRAW), 1.6) : Math.max(0, 1 - (t - L.fading) / this.FADE);
        const g2 = 0.85 * 255 * al, keep = L.fading === null ? 0.993 : 1;
        // reveal radius: eases out from the seed over DRAW seconds, with a soft, slightly brighter front
        const u = Math.min(1, (t - L.born) / this.DRAW), grow = false;
        const rr = L.rmax * Math.pow(u, 2.2), soft = 30 / this.f, sw = this.sw;
        for (let i = 0; i < n; i++) {
          if (D[i] < 0.5) continue;
          let m = 1;
          if (grow) {
            const dx = (i % sw) - L.sx, dy = ((i / sw) | 0) - L.sy, dd = Math.sqrt(dx * dx + dy * dy);
            if (dd > rr) { D[i] *= keep; continue; }
            m = dd > rr - soft ? 1.25 - 0.9 * (dd - rr + soft) / soft : 1;
          }
          const v = i > sw0 && i < n - sw0 - 1 ? cap(i) : D[i];
          const c = P[Math.min(255, (Math.pow(Math.log(v + 1) / L.lm, 1.25) * g2 * m) | 0)], j = i * 4;
          if (c[0] > px[j]) px[j] = c[0]; if (c[1] > px[j + 1]) px[j + 1] = c[1]; if (c[2] > px[j + 2]) px[j + 2] = c[2];
          D[i] *= keep;
        }
      }
      for (let i = 0; i < n; i++) { const j = i * 4; if (px[j] < 7) px[j] = 7; if (px[j + 1] < 6) px[j + 1] = 6; if (px[j + 2] < 10) px[j + 2] = 10; px[j + 3] = 255; }
      this.bx.putImageData(this.img, 0, 0);
      const x = this.x; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
      x.drawImage(this.buf, 0, 0, this.w, this.h);
    },
    frame(t) { this.now = t; this.step(t); this.render(t); },
    still() { for (const S of this.slots) this.spawn(0, S); for (const L of this.layers) for (let i = 0; i < 30; i++) this.iterate(L, this.per, 10); this.render(10); },
  };

  // ---------- flap: a split-flap board of words worth keeping ----------
  // what flap shows: words and phrases (js/flapwords.js) and equations (js/scenes/tex.js), each with a
  // tier. the board deals itself a deck: every tier-1 item, about 2 in 5 of the tier-2s, about 1 in 7 of
  // the tier-3s, and draws from it until it runs out, then deals again. the deck lives in localStorage,
  // so nothing comes back, on this visit or the next, until the rest of the deck has had its turn
  const KEEP = { 1: 1, 2: 0.4, 3: 0.14 };
  const DECK = {
    left: {}, recent: {},
    items(kind) {
      if (kind === "tex") { if (!this.T && texs().length) this.T = TEXS.map((m) => ({ k: m.tex, t: m.t || 1, M: m })); return this.T || []; }
      if (!this.W && window.RLFlap && window.RLFlap.length) this.W = window.RLFlap.map(([k, , t]) => ({ k, t: t || 1, n: clusters(k).length }));
      return this.W || [];
    },
    load(kind, items) {
      let saved = null; try { saved = JSON.parse(localStorage.getItem("flap-deck-" + kind)); } catch (e) {}
      const all = new Set(items.map((i) => i.k));
      this.left[kind] = new Set(saved && Array.isArray(saved.left) ? saved.left.filter((k) => all.has(k)) : []);
      this.recent[kind] = saved && Array.isArray(saved.recent) ? saved.recent.filter((k) => all.has(k)) : [];
      if (saved && Array.isArray(saved.all)) {           // things added to the site since the deck was dealt join it
        const known = new Set(saved.all);
        items.forEach((i) => { if (!known.has(i.k) && Math.random() < KEEP[i.t]) this.left[kind].add(i.k); });
      }
    },
    deal(kind, items) {
      const recent = new Set(this.recent[kind]), s = new Set();
      items.forEach((i) => { if (!recent.has(i.k) && Math.random() < KEEP[i.t]) s.add(i.k); });
      this.left[kind] = s;
    },
    draw(kind, fits) {
      const items = this.items(kind); if (!items.length) return null;
      if (!this.left[kind]) this.load(kind, items);
      let cand = items.filter((i) => this.left[kind].has(i.k) && fits(i));
      if (!cand.length) { this.deal(kind, items); cand = items.filter((i) => this.left[kind].has(i.k) && fits(i)); }
      if (!cand.length) cand = items.filter(fits);
      if (!cand.length) return null;
      const it = cand[(Math.random() * cand.length) | 0], R = this.recent[kind];
      this.left[kind].delete(it.k); R.push(it.k); if (R.length > 150) R.shift();
      try { localStorage.setItem("flap-deck-" + kind, JSON.stringify({ left: [...this.left[kind]], recent: R, all: items.map((i) => i.k) })); } catch (e) {}
      return it;
    },
  };
  // every word the board has put up, kept for /words (localStorage "flap-seen"). read fresh on each add,
  // so another tab, or /words itself, can't be overwritten. visitors from before this was kept start
  // with the last 150 their deck remembers
  const SEEN = window.RLFlapSeen = {
    all() {
      let v = null; try { v = JSON.parse(RLStore.get("flap-seen")); } catch (e) {}
      if (!Array.isArray(v)) { let d = null; try { d = JSON.parse(RLStore.get("flap-deck-words")); } catch (e) {} v = d && Array.isArray(d.recent) ? d.recent : []; }
      const on = new Set((window.RLFlap || []).map((e) => e[0]));
      return new Set(v.filter((k) => typeof k === "string" && on.has(k)));
    },
    add(k) {
      if (!k || !(window.RLFlap || []).some((e) => e[0] === k)) return;
      const s = this.all(); if (s.has(k) && RLStore.get("flap-seen")) return;
      s.add(k); RLStore.set("flap-seen", JSON.stringify([...s]));
      if (s.size >= 100 && window.RLAch) RLAch.unlock("board");
      window.dispatchEvent(new CustomEvent("rl-flapseen", { detail: k }));
    },
  };
  // math entries are typeset (mathjax, at build time, js/scenes/tex.js) and shown across a run of blank tiles.
  // glyph outlines are stored once (RLTeXGlyphs); each formula's svg gets the ones it uses put back in
  // tex.js arrives after the page has loaded (registry.js lists it as flap's extra); until then, words only
  let TEXS = [];
  // data/flap/math.txt decides which typeset formulas are on and what they say; one it lists that
  // tex.js hasn't typeset yet waits for the next build
  const texs = () => {
    if (!TEXS.length && window.RLTeX) {
      const L = window.RLFlapMath, by = new Map(window.RLTeX.map((m) => [m.tex, m]));
      TEXS = L ? L.filter(([k]) => by.has(k)).map(([k, g, t]) => ({ ...by.get(k), g, t, img: null })) : window.RLTeX.map((m) => ({ ...m, img: null }));
    }
    return TEXS;
  };
  // the word lists arrive a moment after the page (js/flapwords.js): start over with them, and if
  // the board is up, let a few rows clatter in
  window.addEventListener("rl-flapwords", () => {
    DECK.W = null; DECK.T = null; TEXS = [];
    if (!flap.grid || document.documentElement.dataset.bg !== "flap") return;
    const still = document.documentElement.classList.contains("still");
    for (let r = 0; r < flap.rows; r++) if (!flap.grid[r].some((c) => c.to !== " ") && rnd() < 0.42) flap.place(r, still);
    if (still) flap.draw(100);
  });
  function texImg(m, col) {
    if (m.img && m.col === col) return m.img;
    if (!m.full) {
      const G = window.RLTeXGlyphs || {}, ids = new Set(); m.svg.replace(/href="#([^"]+)"/g, (_, id) => ids.add(id));
      const defs = "<defs>" + [...ids].map((id) => `<path id="${id}" d="${G[id] || ""}"/>`).join("") + "</defs>";
      m.full = m.svg.replace(/(<svg[^>]*>)/, "$1" + defs);
    }
    const im = new Image(); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(m.full.replace(/currentColor/g, col));
    m.img = im; m.col = col; return im;
  }
  // one word in a hundred comes up shiny
  const SHINY = 0.01;
  const SEG = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
  const clusters = (s) => (SEG ? Array.from(SEG.segment(s), (x) => x.segment) : Array.from(s));
  // the turn of the year, by the visitor's own clock. on december 31 two rows on the left count down to
  // midnight: hours and minutes, then in the last hour minutes and seconds. at midnight every row turns
  // over to a new year's greeting, and for the rest of january 1 some of the words are greetings too.
  // a few belong to one side of midnight only: you say "guten rutsch" before it and not after
  const EVE = [
    ["guten rutsch", "german · 'good slide': said up to midnight, not after"],
    ["с наступающим", "russian · s nastupáyushchim · 'happy oncoming': said while the new year is still on its way"],
    ["よいお年を", "japanese · yoi otoshi o · 'have a good year': only said before it starts"],
    ["hogmanay", "scots · the last day of the year, and the party"],
  ], DAY = [
    ["happy new year", "good until about the second week of january"],
    ["с новым годом", "russian · s nóvym gódom · happy new year"],
    ["あけましておめでとう", "japanese · akemashite omedetō · 'congratulations, it has opened': only said once it has"],
    ["frohes neues jahr", "german · happy new year"],
    ["bonne année", "french · happy new year"],
    ["feliz año nuevo", "spanish · happy new year"],
    ["feliz ano novo", "portuguese · happy new year"],
    ["buon anno", "italian · happy new year"],
    ["καλή χρονιά", "greek · kalí chroniá · a good year"],
    ["blwyddyn newydd dda", "welsh · happy new year"],
    ["bliadhna mhath ùr", "scottish gaelic · happy new year"],
    ["lang may yer lum reek", "scots · 'long may your chimney smoke': may you never run out of fuel"],
    ["gelukkig nieuwjaar", "dutch · happy new year"],
    ["з новим роком", "ukrainian · z novým rókom · happy new year"],
  ];
  const turnOfYear = (now) => {
    const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
    if (m === 11 && d === 31) return { eve: true, year: y + 1, left: Math.ceil((new Date(y + 1, 0, 1) - now) / 1000) };
    return m === 0 && d === 1 ? { eve: false, year: y } : null;
  };
  const two = (n) => String(n).padStart(2, "0");
  const clockFace = (s) => s >= 3600 ? two(Math.floor(s / 3600)) + ":" + two(Math.floor(s / 60) % 60) : two(Math.floor(s / 60)) + ":" + two(s % 60);
  window.RLNewYear = { turnOfYear, clockFace, EVE, DAY };
  const FLAP = { tile: "#18171b", tileB: "#121115", flipping: "#24222a", ink: "rgba(240,236,226,0.78)", hot: "#ffb547", dim: "#77737c" };
  const flap = {
    accent: FLAP.hot,
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h; seed = 1 + ((Math.random() * 2147483000) | 0);
      // fewer, larger tiles than before, so the board reads as a board rather than noise
      this.cw = Math.max(18, Math.round(w / (w < 700 ? 22 : 50))); this.ch = Math.round(this.cw * 1.45);
      this.cols = Math.floor(w / (this.cw + 3)); this.rows = Math.floor(h / (this.ch + 8));
      this.grid = []; this.tex = []; this.shiny = [];
      for (let r = 0; r < this.rows; r++) { this.grid.push(this.blankRow()); this.tex.push(null); this.shiny.push(null); }
      this.cr = -9; this.face = this.wave = null;
      this.newYear(true);
      for (let r = 0; r < this.rows; r++) if (rnd() < 0.42) this.place(r, true);
      this.next = 0; this.lastTick = 0;
    },
    now() { return new Date(Date.now() + (this.skew || 0)); },
    // the two rows that keep the year and the clock; cr is the first of them, or -9 when there's nothing to count
    newYear(instant) {
      const Y = this.ny = turnOfYear(this.now()), was = this.cr, still = document.documentElement.classList.contains("still");
      this.cr = Y ? Math.max(0, Math.floor(this.rows * 0.42)) : -9;
      if (this.cr !== was) {
        this.face = null; this.wave = null;
        if (!Y) return;
        [...EVE, ...DAY].forEach(([k, g]) => window.RLGloss && RLGloss.add(k, g));
        if (window.RLGloss) RLGloss.add(String(Y.year), "the year ahead");
        for (let r = this.cr - 1; r < this.cr + 2; r++) if (this.tex[r]) { this.tex[r] = null; this.fill(r, "", 0, false, instant); }
        if (this.tex[this.cr + 2] && this.tex[this.cr + 2].link != null) { this.tex[this.cr + 2] = null; this.fill(this.cr + 2, "", 0, false, instant); }
        this.shiny[this.cr] = this.shiny[this.cr + 1] = null;
        this.fill(this.cr, String(Y.year), 1, true, instant);
      }
      if (!Y) return;
      const face = Y.eve && !still ? clockFace(Y.left) : "";       // a still board can't keep time, so it only says the year
      if (face === this.face) return;
      const midnight = this.face && !face; this.face = face;
      this.fill(this.cr + 1, face, 1, true, instant);
      if (!instant) this.grid[this.cr + 1].forEach((c) => { c.n = Math.min(c.n, face ? 3 : 9); });
      if (midnight) {
        this.wave = 0;
        this.shiny[this.cr] = { born: null, off: 1, n: 4 };
        if (window.RLAch && document.visibilityState === "visible" && document.documentElement.dataset.bg === "flap") RLAch.unlock("midnight");
      }
    },
    kept(r) { return this.cr >= 0 && (r === this.cr || r === this.cr + 1); },
    // the last moments of the year, for a link: ?bg=flap&at=midnight
    open(s) {
      if (s !== "midnight") return;
      const n = new Date(), y = n.getFullYear(); this.skew = new Date(y + (n.getMonth() || n.getDate() > 1 ? 1 : 0), 0, 1) - n - 15500;
      if (this.grid) this.newYear(false);
    },
    // a new window size: rebuild the board at the new tile size, carrying every word and formula that
    // still fits across (re-centered); rows that fall off the board are simply gone
    resize(x, w, h) {
      if (!this.grid) return this.setup(x, w, h);
      const cw = Math.max(18, Math.round(w / (w < 700 ? 22 : 50))), ch = Math.round(cw * 1.45);
      const cols = Math.floor(w / (cw + 3)), rows = Math.floor(h / (ch + 8));
      const old = this.grid, oldTex = this.tex, oc = this.cols, dr = Math.floor((rows - this.rows) / 2), k = (cw + 3) / (this.cw + 3);
      Object.assign(this, { x, w, h, cw, ch, cols, rows });
      if (this.cr >= 0) for (const r of [this.cr, this.cr + 1]) if (old[r]) old[r] = old[r].map(() => ({ ch: " ", to: " ", n: 0, hot: false }));
      this.cr = -9;                                      // the clock is set again below, where it belongs on the new board
      this.grid = []; this.tex = [];
      for (let r = 0; r < rows; r++) { this.grid.push(this.blankRow()); this.tex.push(null); }
      old.forEach((row, r) => {
        const T = oldTex[r]; if (T && T.link != null) return;            // moves with its formula
        const n = T && T.tall ? 2 : 1, nr = r + dr; if (nr < 0 || nr + n > rows) return;
        let a = oc, b = -1;
        if (T) { a = T.off; b = T.off + T.span - 1; } else row.forEach((c, i) => { if (c.to !== " " || c.ch !== " ") { a = Math.min(a, i); b = i; } });
        if (b < 0 || b - a + 1 > cols) return;
        const off = Math.max(0, Math.min(cols - (b - a + 1), a + Math.floor((cols - oc) / 2))), d = off - a;
        for (let j = 0; j < n; j++) old[r + j].forEach((c, i) => { if (i + d >= 0 && i + d < cols) this.grid[nr + j][i + d] = c; });
        if (T) { this.tex[nr] = { ...T, off: T.off + d, sc: T.sc * k }; if (n === 2) this.tex[nr + 1] = { link: nr }; }
      });
      this.newYear(true);
    },
    blankRow() { const a = []; for (let c = 0; c < this.cols; c++) a.push({ ch: " ", to: " ", n: 0, hot: false }); return a; },
    place(r, instant, forced) {
      if (this.kept(r)) return;
      if (this.tex[r] && this.tex[r].link != null) r = this.tex[r].link;          // a tall formula's second row: replace the formula
      if (this.tex[r] && this.tex[r].tall) { this.tex[r + 1] = null; this.fill(r + 1, "", 0, false, instant); }
      const onBoard = new Set(this.grid.map((row) => row.map((c) => c.to).join("").trim()));
      let word = "", off, hot = !!forced, M = null, pick = null;
      const greet = !forced && this.ny && (this.wave !== null || rnd() < 0.3) ? this.greeting(onBoard) : null;
      if (!forced && !greet && texs().length && rnd() < 0.27) {
        // stacked formulas (fractions, sums) get two rows, so everything is drawn at a readable size.
        // a formula too wide for the board to show at a fair size waits for a wider one
        const roomy = r + 1 < this.rows && !this.tex[r + 1] && !this.kept(r + 1), step = this.cw + 3;
        pick = DECK.draw("tex", (i) => {
          const m = i.M, tall = m.h >= 3.2; if (tall && !roomy) return false;
          const sc0 = (tall ? this.ch * 2 + 8 : this.ch) * 0.92 / Math.max(m.h, tall ? 4.6 : 2.2);
          return (this.cols - 3) * step / m.w >= 0.72 * sc0;
        });
      }
      if (pick) {
        M = pick.M;
        const tall = M.h >= 3.2, H = tall ? this.ch * 2 + 8 : this.ch;
        const sc0 = H * 0.92 / Math.max(M.h, tall ? 4.6 : 2.2);          // px per ex
        const span = Math.min(this.cols - 2, Math.ceil(M.w * sc0 / (this.cw + 3)) + 2);
        off = (rnd() * Math.max(1, this.cols - span)) | 0;
        this.tex[r] = { M, off, span, tall, sc: Math.min(sc0, (span - 1) * (this.cw + 3) / M.w), born: null, hot };
        if (tall) { this.tex[r + 1] = { link: r }; this.shiny[r + 1] = null; this.fill(r + 1, " ".repeat(span), off, hot, instant, true); }
        word = " ".repeat(span);
        this.shiny[r] = null;
      } else {
        if (forced) { word = forced.slice(0, this.cols); SEEN.add(word); }
        else if (greet) word = greet;
        else {
          const w = DECK.draw("words", (i) => i.n <= this.cols && !onBoard.has(i.k));   // whole words only on a narrow board
          word = w ? w.k : "";
          if (w) SEEN.add(w.k);
        }
        const n = clusters(word).length;
        off = (rnd() * Math.max(1, this.cols - n)) | 0;
        this.tex[r] = null;
        this.shiny[r] = !forced && word && Math.random() < SHINY ? { born: null, off, n } : null;
      }
      this.fill(r, word, off, hot, instant, !!M);
      if (instant && this.tex[r]) this.tex[r].born = -10;
      if (instant && this.shiny[r]) this.shiny[r].born = -10;
    },
    greeting(onBoard) {
      const L = (this.ny.eve ? EVE : DAY).filter(([k]) => clusters(k).length <= this.cols && !onBoard.has(k));
      return L.length ? L[(rnd() * L.length) | 0][0] : null;
    },
    // one tile per grapheme cluster, so a devanagari syllable or an accented letter stays whole on its tile
    fill(r, word, off, hot, instant, isTex) {
      const g = clusters(word).slice(0, this.cols);
      this.grid[r].forEach((cell, c) => {
        const inside = c >= off && c < off + g.length, ch = inside ? g[c - off] : " ";
        const changes = cell.ch !== ch || (isTex && inside);
        cell.to = ch; cell.hot = hot;
        cell.n = instant || !changes ? 0 : 2 + ((rnd() * 5) | 0) + (inside ? ((c - off) >> 1) : 0);
        if (instant) cell.ch = ch;
      });
    },
    tick(t) {
      if (t > this.next && this.wave === null) { this.place((rnd() * this.rows) | 0, false); this.next = t + 2.2 + rnd() * 2.4; }
      if (t - this.lastTick < 1 / 11) return;              // flips at ~11 a second, not every frame
      this.lastTick = t;
      this.newYear(false);
      if (this.wave !== null) {                            // midnight runs outward from the year, a row each way at a time
        this.wave++;
        for (const r of [this.cr - this.wave, this.cr + 1 + this.wave]) if (r >= 0 && r < this.rows) { this.place(r, false); }
        if (this.wave > this.rows) { this.wave = null; this.next = t + 6; }
      }
      const pool = "abcdefghijklmnopqrstuvwxyzабвгдежзиклмнопрстуф0123456789";
      this.grid.forEach((row, r) => {
        let busy = false;
        for (const c of row) if (c.n > 0) { c.n--; c.ch = c.n ? pool[(rnd() * pool.length) | 0] : c.to; busy = busy || c.n > 0; }
        const T = this.tex[r]; if (T && T.M && !busy && T.born === null && (!T.tall || !this.grid[r + 1].some((c) => c.n > 0))) T.born = t;
        const Sh = this.shiny[r];
        if (Sh && !busy && Sh.born === null) {
          Sh.born = t;
          if (window.RLAch && document.visibilityState === "visible" && document.documentElement.dataset.bg === "flap") RLAch.unlock("shiny");
        }
      });
    },
    draw(t) {
      const { x, w, h, cw, ch } = this;
      x.fillStyle = "#08080a"; x.fillRect(0, 0, w, h);
      x.font = `600 ${Math.round(ch * 0.6)}px ${MONO}`; x.textAlign = "center"; x.textBaseline = "middle";
      const ox = (w - this.cols * (cw + 3)) / 2, oy = (h - this.rows * (ch + 8)) / 2;
      this.grid.forEach((row, r) => row.forEach((c, i) => {
        const px = ox + i * (cw + 3), py = oy + r * (ch + 8);
        x.fillStyle = c.n ? FLAP.flipping : FLAP.tile; x.fillRect(px, py, cw, ch / 2);
        x.fillStyle = c.n ? FLAP.flipping : FLAP.tileB; x.fillRect(px, py + ch / 2, cw, ch / 2);
        x.fillStyle = "#000"; x.fillRect(px, py + ch / 2 - 0.5, cw, 1);
        const Sh = this.shiny[r], sh = Sh && Sh.born !== null && !c.n && i >= Sh.off && i < Sh.off + Sh.n;
        if (sh) this.shine(x, Sh, i, px, py, t);
        if (c.ch !== " ") {
          x.fillStyle = sh ? `hsl(${(t * 50 + i * 24) % 360},90%,${74 + 8 * Math.sin(t * 2.2 - i * 0.7)}%)` : c.n ? FLAP.dim : c.hot ? FLAP.hot : FLAP.ink;
          x.fillText(c.ch, px + cw / 2, py + ch / 2 + 1);
        }
      }));
      this.shiny.forEach((Sh, r) => { if (Sh && Sh.born !== null && !this.grid[r].some((c) => c.n > 0)) this.sparkle(x, Sh, ox, oy + r * (ch + 8), t); });
      this.tex.forEach((T, r) => {
        if (!T || !T.M || T.born === null) return;
        const a = Math.min(1, (t - T.born) / 0.6), img = texImg(T.M, T.hot ? FLAP.hot : "#f0ece2");
        if (!img.complete || !img.naturalWidth) return;
        const W = T.M.w * T.sc, H = T.M.h * T.sc, cx = ox + (T.off + T.span / 2) * (cw + 3) - 1.5, cy = oy + r * (ch + 8) + (T.tall ? ch + 4 : ch / 2);
        x.globalAlpha = a * 0.9; x.drawImage(img, cx - W / 2, cy - H / 2, W, H); x.globalAlpha = 1;
        x.fillStyle = "rgba(0,0,0,0.45)";
        for (let k = 0; k < (T.tall ? 2 : 1); k++) x.fillRect(ox + T.off * (cw + 3), oy + (r + k) * (ch + 8) + ch / 2 - 0.5, T.span * (cw + 3) - 3, 1);
      });
    },
    // a shiny word: its tiles catch the light (a glint sweeps across every few seconds), its letters
    // shift through the colors, and a few sparkles twinkle around it. it bursts a little as it lands
    shine(x, Sh, i, px, py, t) {
      const { cw, ch } = this, u = (t - Sh.born) % 3.2, band = u / 1.1 * (Sh.n + 4) - 2 - (i - Sh.off);
      x.fillStyle = "rgba(255,236,190,0.07)"; x.fillRect(px, py, cw, ch);
      if (Math.abs(band) < 1.5) { x.fillStyle = `rgba(255,250,235,${(0.22 * (1 - Math.abs(band) / 1.5)).toFixed(3)})`; x.fillRect(px, py, cw, ch); }
    },
    sparkle(x, Sh, ox, py, t) {
      const { cw, ch } = this, step = cw + 3, age = t - Sh.born, k = Sh.n * 7 + Sh.off * 13;
      const star = (sx, sy, s, a) => {
        if (a <= 0.02) return;
        x.fillStyle = `rgba(255,248,225,${a.toFixed(3)})`;
        x.beginPath(); x.moveTo(sx, sy - s); x.quadraticCurveTo(sx, sy, sx + s, sy); x.quadraticCurveTo(sx, sy, sx, sy + s);
        x.quadraticCurveTo(sx, sy, sx - s, sy); x.quadraticCurveTo(sx, sy, sx, sy - s); x.fill();
      };
      for (let j = 0; j < 5; j++) {                                  // the steady twinkle
        const h = Math.sin(k * 12.9898 + j * 78.233) * 43758.5453, f = h - Math.floor(h), g = (f * 7.31) % 1;
        const sx = ox + (Sh.off + f * Sh.n) * step, sy = py + (g < 0.5 ? -ch * 0.08 : ch * 1.08) + (g - 0.5) * ch * 0.4;
        star(sx, sy, ch * (0.13 + 0.06 * g), Math.max(0, Math.sin(t * (1.6 + g) + j * 2.1)) * 0.85);
      }
      if (age < 1.2) for (let j = 0; j < 10; j++) {                  // the burst as it lands
        const a = j / 10 * Math.PI * 2 + k, d = (0.3 + age * 1.6) * ch, cx = ox + (Sh.off + Sh.n / 2) * step, cy = py + ch / 2;
        star(cx + Math.cos(a) * (Sh.n * step / 2 + d * 0.6), cy + Math.sin(a) * d * 0.7, ch * 0.16 * (1 - age / 1.2), 1 - age / 1.2);
      }
    },
    frame(t) { this.tick(t); this.draw(t); },
    still() { this.draw(100); RLLater(() => this.draw(100), 300); },
    say(word) {                                       // a word the visitor typed: flips onto a row near the middle
      if (!this.grid) return;
      const mid = this.rows / 2, rows = [...Array(this.rows).keys()].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) + (rnd() - 0.5) * 3);
      const r = rows.find((k) => !this.kept(k) && !this.tex[k] && !this.grid[k].some((c) => c.n > 0)) ?? rows.find((k) => !this.kept(k));
      this.place(r, document.documentElement.classList.contains("still"), word.toLowerCase());
      this.next = Math.max(this.next || 0, (this.lastTick || 0) + 4);
      if (document.documentElement.classList.contains("still")) this.draw(100);
    },
    hit(px, py) {                                     // what's under the pointer: a settled word or equation
      if (!this.grid) return null;
      const { cw, ch, w, h } = this, ox = (w - this.cols * (cw + 3)) / 2, oy = (h - this.rows * (ch + 8)) / 2;
      const r = Math.floor((py - oy) / (ch + 8)), c = Math.floor((px - ox) / (cw + 3));
      if (r < 0 || r >= this.rows || c < 0 || c >= this.cols || py - oy - r * (ch + 8) > ch) return null;
      let T = this.tex[r]; if (T && T.link != null) T = this.tex[T.link];
      if (T) return T.born !== null && c >= T.off && c < T.off + T.span ? T.M.tex : null;
      const row = this.grid[r]; if (row.some((x) => x.n > 0)) return null;
      const s = row.map((x) => x.to).join(""), a = s.search(/\S/), b = s.trimEnd().length;
      return a >= 0 && c >= a && c < b ? s.trim() : null;
    },
  };

  // ---------- life: conway's game of life, seeded with the page's words ----------
  // color by age: newborns peach, cooling through lavender and periwinkle to a deep night blue
  const AGE = [[255, 184, 140], [255, 160, 170], [214, 168, 255], [150, 160, 255], [90, 118, 214], [52, 70, 150]];
  const LIFE_LUT = [];
  for (let i = 0; i <= 40; i++) {
    const u = Math.pow(i / 40, 0.55) * (AGE.length - 1), k = Math.min(AGE.length - 2, u | 0), f = u - k;
    const c = AGE[k].map((v, j) => Math.round(v + (AGE[k + 1][j] - v) * f));
    LIFE_LUT.push(`rgba(${c[0]},${c[1]},${c[2]},${(0.95 - 0.4 * i / 40).toFixed(3)})`);
  }
  const ROT = 0.007;                               // decay: chance a living cell rots each generation (empty in about a minute)
  const life = {
    accent: "#ffb88c", bg: "#06070d", decay: false,
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h; seed = 5;
      this.cs = w < 700 ? 6 : 8;
      this.gw = Math.ceil(w / this.cs); this.gh = Math.ceil(h / this.cs);
      this.a = new Uint8Array(this.gw * this.gh); this.b = new Uint8Array(this.gw * this.gh);
      this.age = new Float32Array(this.gw * this.gh);
      this.seedGrid(); this.gen = 0; this.lastStep = 0; this.dead = false;
    },
    // a new window size: the same colony, re-centered on a bigger or smaller board (same cell size)
    resize(x, w, h) {
      if (!this.a) return this.setup(x, w, h);
      const { gw, gh, cs, a, age } = this, nw = Math.ceil(w / cs), nh = Math.ceil(h / cs);
      const dx = Math.floor((nw - gw) / 2), dy = Math.floor((nh - gh) / 2);
      const A = new Uint8Array(nw * nh), G = new Float32Array(nw * nh);
      for (let y = 0; y < gh; y++) { const Y = y + dy; if (Y < 0 || Y >= nh) continue;
        for (let xx = 0; xx < gw; xx++) { const X = xx + dx; if (X < 0 || X >= nw) continue; A[Y * nw + X] = a[y * gw + xx]; G[Y * nw + X] = age[y * gw + xx]; } }
      Object.assign(this, { x, w, h, gw: nw, gh: nh, a: A, b: new Uint8Array(nw * nh), age: G });
    },
    seedGrid() {
      const { gw, gh } = this, c = document.createElement("canvas"); c.width = gw; c.height = gh;
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.textBaseline = "middle";
      const words = (document.body.dataset.glitch || "robert|lewison").split("|");
      words.forEach((wd, i) => { g.font = `900 ${Math.round(gh * 0.2)}px "Arial Black", Impact, sans-serif`; g.fillText(wd, gw * 0.08, gh * (0.22 + i * 0.28)); });
      const d = g.getImageData(0, 0, gw, gh).data;
      for (let i = 0; i < gw * gh; i++) this.a[i] = (d[i * 4] > 128 && rnd() < 0.7) || rnd() < 0.09 ? 1 : 0;
    },
    step() {
      const { gw, gh, a, b, age } = this, dec = this.decay, died = this.died = [0, 0, 0, 0, 0, 0, 0, 0]; let pop = 0;
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (dx || dy) n += a[((y + dy + gh) % gh) * gw + (x + dx + gw) % gw];
        }
        const i = y * gw + x;
        // decay tilts the rule to b3/s2: crowds starve, and every living cell has a small chance to rot each generation
        const alive = a[i] ? (dec ? n === 2 && Math.random() > ROT : n === 2 || n === 3) : n === 3;
        if (dec && a[i] && !alive) died[(x * 8 / gw) | 0]++;
        b[i] = alive ? 1 : 0; pop += b[i];
        age[i] = alive ? (a[i] ? Math.min(age[i] + 1, 40) : 1) : Math.max(age[i] * 0.86 - 0.02, 0);
      }
      this.a = b; this.b = a; this.gen++; this.pop = pop;
      if (dec) {                                   // no reseeding while it decays: it's allowed to end
        if (!pop && !this.dead) { this.dead = true; if (window.RLAch) RLAch.unlock("dead"); }
        if (pop) this.dead = false;
      } else if (pop < gw * gh * 0.012 || this.gen > 900) { this.seedGrid(); this.gen = 0; }
    },
    draw() {
      const { x, w, h, gw, gh, cs, a, age } = this;
      x.fillStyle = "#06070d"; x.fillRect(0, 0, w, h);
      for (let y = 0; y < gh; y++) for (let xx = 0; xx < gw; xx++) {
        const i = y * gw + xx, g = age[i]; if (g <= 0.05) continue;
        if (a[i]) x.fillStyle = LIFE_LUT[Math.min(40, Math.round(g))];
        else x.fillStyle = `rgba(120,140,255,${(Math.min(g, 1) * 0.08).toFixed(3)})`;
        x.fillRect(xx * cs, y * cs, cs - 1, cs - 1);
      }
      // what it is, bottom left, narrow enough for the gutter
      const fs = Math.max(11, Math.min(13, h * 0.015)), lx = Math.max(14, w * 0.02);
      x.fillStyle = "rgba(6,7,13,0.85)"; x.fillRect(lx - 10, h - fs * 8.4, fs * 16.5, fs * 8.4);
      x.textAlign = "left"; x.textBaseline = "alphabetic";
      x.font = `italic ${Math.round(fs * 1.6)}px ${SERIF}`; x.fillStyle = "rgba(255,226,210,0.9)";
      x.fillText("life", lx, h - fs * 6.4);
      x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(236,232,220,0.55)";
      x.fillText("conway, 1970.", lx, h - fs * 4.9);
      x.fillText("born with 3 neighbors,", lx, h - fs * 3.6);
      x.fillText(this.decay ? "survives with 2. rots." : "survives with 2 or 3.", lx, h - fs * 2.3);
      x.fillText(`gen ${this.gen} · ${this.pop || 0} alive`, lx, h - fs * 1.0);
    },
    paint(px, py, r) {                             // seed a little random soup under the pointer
      if (!this.a) return;
      const cx = (px / this.cs) | 0, cy = (py / this.cs) | 0;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const X = cx + dx, Y = cy + dy; if (X < 0 || Y < 0 || X >= this.gw || Y >= this.gh || Math.random() < 0.55) continue;
        const i = Y * this.gw + X; this.a[i] = 1; this.age[i] = 1;
      }
    },
    frame(t) { if (t - this.lastStep > 1 / 12) { this.lastStep = t; this.step(); } this.draw(); },
    still() { for (let i = 0; i < 70; i++) this.step(); this.draw(); },
  };

  // the corner button tips the rule toward death. off by default; turning it back off revives an empty board
  life.action = {
    label: () => life.decay ? "decay: on" : "decay: off",
    title: "tip the rule toward death: survive only with 2 neighbors, and rot",
    run() {
      life.decay = !life.decay;
      if (!life.decay && life.a && life.pop < life.gw * life.gh * 0.012) { life.seedGrid(); life.gen = 0; life.dead = false; }
    },
  };

  // pointer input for scenes in this file: attractor blooms where you click, life comes alive where you drag
  const live = (e, name) => {
    const r = document.documentElement;
    return r.dataset.bg === name && !r.classList.contains("still") && !e.target.closest("a,button,input,textarea,select,label,.panel,header");
  };
  window.addEventListener("pointerdown", (e) => { if (live(e, "attractor")) window.RLScenes.attractor.bloom(RLX(e), RLY(e)); if (live(e, "life")) life.paint(RLX(e), RLY(e), 3); });
  window.addEventListener("pointermove", (e) => { if (live(e, "life") && (e.buttons || e.pointerType === "mouse")) life.paint(RLX(e), RLY(e), e.buttons ? 3 : 1); }, { passive: true });
  // galton: a sideways drag tilts the board
  let pull = null;
  window.addEventListener("pointerdown", (e) => { if (live(e, "galton")) pull = { id: e.pointerId, x: RLX(e), p: galton.p, on: false }; });
  window.addEventListener("pointermove", (e) => {
    if (!pull || pull.id !== e.pointerId) return;
    if (document.documentElement.dataset.bg !== "galton") { pull = null; return; }
    const d = RLX(e) - pull.x; if (Math.abs(d) > 6) pull.on = true;
    if (pull.on) galton.tilt(pull.p + d / (galton.w * (galton.wide ? 0.5 : 0.9)));
  }, { passive: true });
  for (const k of ["pointerup", "pointercancel"]) window.addEventListener(k, (e) => { if (pull && pull.id === e.pointerId) pull = null; });

  window.RLScenes = { "1-0": game, galton, attractor, flap, life };
})();
