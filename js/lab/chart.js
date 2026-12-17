/*
 * chart.js: just enough plotting for the lab pages. a chart owns one canvas, redraws itself at the
 * canvas's css size times the device pixel ratio (so lines stay sharp), and redraws again when the
 * canvas changes size. the caller supplies draw(c), where c maps data to pixels and draws.
 */
(function (root) {
  "use strict";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace';
  const COL = { ink: "#f2efe6", dim: "#b9b3a6", grid: "#3a3540", amber: "#d4882f", blue: "#5c9bd6", green: "#57d39a", pink: "#ff7a9c" };

  // tidy tick values: 1, 2, or 5 times a power of ten, about n of them across [a, b]
  function ticks(a, b, n = 5) {
    const span = b - a; if (!(span > 0)) return [a];
    const step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const step = [1, 2, 5, 10].map((k) => k * mag).find((s) => s >= step0) || 10 * mag;
    const out = [];
    for (let v = Math.ceil(a / step) * step; v <= b + step * 1e-9; v += step) out.push(+v.toFixed(12));
    return out;
  }
  const logTicks = (a, b) => { const out = []; for (let e = Math.ceil(Math.log10(a)); Math.pow(10, e) <= b * (1 + 1e-9); e++) out.push(Math.pow(10, e)); return out; };
  const fmt = (v) => (Math.abs(v) >= 1000 ? v.toLocaleString("en-US") : String(+v.toPrecision(3)));

  function chart(canvas, draw) {
    const pad = { l: 52, r: 14, t: 12, b: 38 };
    const c = { canvas, COL, MONO };
    let frame = 0;
    function render() {
      frame = 0;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const k = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); }
      const x = canvas.getContext("2d");
      x.setTransform(k, 0, 0, k, 0, 0);
      x.clearRect(0, 0, w, h);
      Object.assign(c, { x, w, h, pad: Object.assign({}, pad, w < 420 ? { l: 44 } : {}) });
      draw(c);
    }
    // set the axes: xr and yr are [min, max]; log: true on an axis puts it on a log scale
    c.axes = function (o) {
      const { x, w, h } = c, p = c.pad;
      const L = p.l, R = w - p.r, T = p.t, B = h - p.b;
      const sx = o.xlog ? (v) => L + (Math.log(v) - Math.log(o.xr[0])) / (Math.log(o.xr[1]) - Math.log(o.xr[0])) * (R - L) : (v) => L + (v - o.xr[0]) / (o.xr[1] - o.xr[0]) * (R - L);
      const sy = o.ylog ? (v) => B - (Math.log(v) - Math.log(o.yr[0])) / (Math.log(o.yr[1]) - Math.log(o.yr[0])) * (B - T) : (v) => B - (v - o.yr[0]) / (o.yr[1] - o.yr[0]) * (B - T);
      Object.assign(c, { sx, sy, L, R, T, B });
      x.font = `11px ${MONO}`; x.lineWidth = 1;
      const xt = o.xlog ? logTicks(o.xr[0], o.xr[1]) : ticks(o.xr[0], o.xr[1], w < 420 ? 4 : 6);
      const yt = o.ylog ? logTicks(o.yr[0], o.yr[1]) : ticks(o.yr[0], o.yr[1], 5);
      x.strokeStyle = COL.grid; x.fillStyle = COL.dim;
      x.setLineDash([2, 4]);
      x.textAlign = "center"; x.textBaseline = "top";
      for (const v of xt) { const px = sx(v); x.beginPath(); x.moveTo(px, T); x.lineTo(px, B); x.stroke(); x.fillText((o.xfmt || fmt)(v), px, B + 6); }
      x.textAlign = "right"; x.textBaseline = "middle";
      for (const v of yt) { const py = sy(v); x.beginPath(); x.moveTo(L, py); x.lineTo(R, py); x.stroke(); x.fillText((o.yfmt || fmt)(v), L - 6, py); }
      x.setLineDash([]);
      x.strokeStyle = COL.dim; x.beginPath(); x.moveTo(L, T); x.lineTo(L, B); x.lineTo(R, B); x.stroke();
      if (o.xlabel) { x.textAlign = "right"; x.textBaseline = "bottom"; x.fillText(o.xlabel, R, c.h - 2); }
      if (o.ylabel) { x.textAlign = "left"; x.textBaseline = "top"; x.fillStyle = COL.dim; x.fillText(o.ylabel, L + 6, T + 2); }
    };
    c.line = function (pts, col, width = 1.5, dash) {
      const { x } = c; if (!pts.length) return;
      x.save(); x.beginPath(); x.rect(c.L, c.T - 1, c.R - c.L + 1, c.B - c.T + 2); x.clip();
      x.strokeStyle = col; x.lineWidth = width; x.setLineDash(dash || []); x.lineJoin = "round";
      x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(c.sx(a), c.sy(b)) : x.moveTo(c.sx(a), c.sy(b)))); x.stroke();
      x.restore();
    };
    c.band = function (upper, lower, col) {
      const { x } = c; if (!upper.length) return;
      x.save(); x.beginPath(); x.rect(c.L, c.T, c.R - c.L, c.B - c.T); x.clip();
      x.fillStyle = col; x.beginPath();
      upper.forEach(([a, b], i) => (i ? x.lineTo(c.sx(a), c.sy(b)) : x.moveTo(c.sx(a), c.sy(b))));
      for (let i = lower.length - 1; i >= 0; i--) x.lineTo(c.sx(lower[i][0]), c.sy(lower[i][1]));
      x.closePath(); x.fill(); x.restore();
    };
    c.dot = function (a, b, col, r = 4, label, align = "left") {
      const { x } = c, px = c.sx(a), py = c.sy(b);
      x.fillStyle = col; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
      if (label) {
        x.font = `11px ${MONO}`; x.fillStyle = COL.ink; x.textBaseline = "middle";
        if (align === "above") { x.textAlign = "center"; x.textBaseline = "bottom"; x.fillText(label, px, py - r - 4); }
        else { x.textAlign = align; x.fillText(label, px + (align === "left" ? r + 5 : -r - 5), py); }
      }
    };
    c.redraw = () => { if (!frame) frame = requestAnimationFrame(render); };
    if (window.ResizeObserver) new ResizeObserver(c.redraw).observe(canvas);
    else window.addEventListener("resize", c.redraw);
    c.redraw();                                       // first draw on the next frame, once the caller has its state
    return c;
  }
  root.RLChart = { chart, ticks, fmt, COL };
})(window);
