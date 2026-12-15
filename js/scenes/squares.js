/*
 * squares: two classic chessboard problems at once. the top half is a knight's tour (js/scenes/tour.js):
 * the board on the right, the method and its working on the left. the bottom half is eight queens
 * (js/scenes/queens.js): the board on the left, every solution found so far on the right (below, so
 * the page's opening panel doesn't hide them). with the page out of the way (explore), each half
 * spreads across the whole width. the corner button sets the
 * queens' pace; a tap on the tour's board starts a new tour from that square.
 */
(function () {
  "use strict";
  if (!window.RLScenes || !window.RLParts || !RLParts.queens || !RLParts.tour) return;
  const NAME = "squares", Q = RLParts.queens, T = RLParts.tour;
  const scene = {
    accent: "#f0c86e", bg: "#080c0a",
    action: Q.action,
    // tour on top, clear of the header; queens below, their solutions clear of the corner button
    pads(w) {
      const narrow = w < 700 || (w - 992) / 2 + 14 < 150;
      T.padT = narrow ? 112 : 72; T.padB = 16; Q.padT = 20; Q.padB = narrow ? 64 : 56;
    },
    // a new window size: queens keep their search and the tour keeps its path
    resize(x, w, h) {
      this.x = x; this.w = w; this.h = h; this.hh = Math.round(h / 2); this.pads(w);
      Q.setup(x, w, h - this.hh); (T.resize || T.setup).call(T, x, w, this.hh);
    },
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h; this.hh = Math.round(h / 2); this.pads(w);
      Q.setup(x, w, h - this.hh); T.setup(x, w, this.hh);
    },
    half(top, fn) {
      const x = this.x, y = top ? 0 : this.hh, hh = top ? this.hh : this.h - this.hh;
      x.save(); x.beginPath(); x.rect(0, y, this.w, hh); x.clip(); x.translate(0, y); fn(); x.restore();
    },
    seam() { const x = this.x; x.fillStyle = "rgba(240,200,110,0.12)"; x.fillRect(0, this.hh - 0.5, this.w, 1); },
    frame(t) { this.half(true, () => T.frame(t)); this.half(false, () => Q.frame(t)); this.seam(); },
    still() { this.half(true, () => T.still()); this.half(false, () => Q.still()); this.seam(); },
  };
  Q.wrap = (fn) => { scene.half(false, fn); scene.seam(); };   // the queens' delayed still redraw lands in the bottom half
  window.addEventListener("pointerdown", (e) => {
    const r = document.documentElement;
    if (r.dataset.bg !== NAME || r.classList.contains("still") || e.target.closest("a,button,input,textarea,select,label,.panel,header,.scene-ctl")) return;
    const px = RLX(e), py = RLY(e); if (py < scene.hh) T.tap(px, py);
  });
  window.RLScenes[NAME] = scene;
})();
