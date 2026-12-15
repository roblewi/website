/*
 * palimpsest: a text written over its own earlier drafts. the newest version sits on top; drag
 * across it (or move the pointer) and the top layer scrapes away to show the draft underneath,
 * and lingering in one place digs down to the draft below that. the scraped vellum heals over a
 * few seconds. in the older drafts, the words that later changed are inked in the accent color,
 * so what you uncover is how a line changed. when nobody is touching it, a slow stylus wanders
 * along the changed words by itself. each text, when it's done, leaves a faint trace behind.
 *
 * TEXTS holds each piece as versions, oldest first, line for line. only real drafts go here.
 * until rob's drafts arrive it carries one clearly marked sample, and says so on screen.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "palimpsest", BG = "#0d0a08";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const ACCENT = "#d98a5f";

  const TEXTS = [
    {
      title: "sample", note: "sample text, not rob's writing",
      versions: [
        ["sample text: the first draft of a line", "the words that were here at first", "before anyone crossed them out"],
        ["sample text: a second draft of the line", "the words that came in their place", "after someone crossed them out"],
        ["sample text, waiting for real drafts", "the words you can read on top today", "the earlier ones are still underneath"],
      ],
    },
  ];

  // which words of a line don't survive into the next version (longest common subsequence on words)
  function changed(a, b) {
    const A = a.split(" "), B = b.split(" "), n = A.length, m = B.length;
    const L = Array.from({ length: n + 1 }, () => new Int16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = new Array(n).fill(true);
    for (let i = 0, j = 0; i < n && j < m;) { if (A[i] === B[j]) { out[i] = false; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
    return out;
  }

  const mk = () => document.createElement("canvas");
  const scene = {
    accent: ACCENT, bg: BG, preview: true,     // only by ?bg=palimpsest until real drafts are in
    // a new window size: the same text and the same erasures (the masks are rescaled), the lines refitted
    resize(x, w, h) {
      if (!this.M) return this.setup(x, w, h);
      const old = this.M;
      this.x = x; this.w = w; this.h = h;
      const r = this.r, ms = this.ms;
      this.mw = Math.ceil(w * ms); this.mh = Math.ceil(h * ms);
      this.M = old.map((o) => { const c = mk(); c.width = this.mw; c.height = this.mh; c.getContext("2d").drawImage(o, 0, 0, this.mw, this.mh); return c; });
      this.T = [mk(), mk(), mk()].map((c) => { c.width = Math.round(w * r); c.height = Math.round(h * r); return c; });
      this.trace = mk(); this.trace.width = this.T[0].width; this.trace.height = this.T[0].height;
      this.layout();
    },
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h; this.r = Math.min(window.devicePixelRatio || 1, 2);
      const r = this.r, ms = 0.25;                       // masks are quarter size: soft edges for free
      this.mw = Math.ceil(w * ms); this.mh = Math.ceil(h * ms); this.ms = ms;
      this.M = [mk(), mk()].map((c) => { c.width = this.mw; c.height = this.mh; return c; });
      this.T = [mk(), mk(), mk()].map((c) => { c.width = Math.round(w * r); c.height = Math.round(h * r); return c; });
      this.trace = mk(); this.trace.width = this.T[0].width; this.trace.height = this.T[0].height;
      this.k = this.k || 0; this.t0 = null; this.last = 0; this.idle = 0; this.auto = 0; this.alpha = 0;
      this.load(this.k);
    },
    load(k) {
      this.k = k % TEXTS.length; this.piece = TEXTS[this.k];
      this.M.forEach((c) => c.getContext("2d").clearRect(0, 0, c.width, c.height));
      this.layout();
    },
    // lay the versions out word by word, the same line slots for every version
    layout() {
      const { w, h } = this, V = this.piece.versions, n = V[0].length;
      const lx = w < 700 ? w * 0.07 : Math.max(w * 0.06, 28), maxW = w - lx * 2;
      let fs = Math.min(w < 700 ? 30 : 64, h / (n * 2.1));
      const c = this.T[0].getContext("2d");
      const widest = () => { c.font = `italic ${fs}px ${SERIF}`; let m = 0; for (const v of V) for (const l of v) m = Math.max(m, c.measureText(l).width); return m; };
      while (fs > 14 && widest() > maxW) fs *= 0.92;
      this.fs = fs; this.lx = lx;
      const lh = fs * 1.55, top = h * 0.5 - (n * lh) / 2 + fs * 0.8;
      this.lines = V.map((v, vi) => v.map((line, li) => {
        const cut = vi < V.length - 1 ? changed(line, V[vi + 1][li]) : null;
        c.font = `italic ${fs}px ${SERIF}`;
        const sp = c.measureText(" ").width; let px = lx;
        return line.split(" ").map((word, wi) => { const o = { word, x: px, y: top + li * lh, w: c.measureText(word).width, cut: cut ? cut[wi] : false }; px += o.w + sp; return o; });
      }));
      // where the stylus goes when nobody is touching: the words that changed between the top two
      const V2 = this.lines[Math.max(0, this.lines.length - 2)];
      this.path = []; V2.forEach((l) => l.forEach((o) => { if (o.cut) this.path.push([o.x + o.w / 2, o.y - fs * 0.3]); }));
      if (!this.path.length) this.path.push([w / 2, h / 2]);
    },
    ink(vi) {                                           // newest bone white, then iron-gall brown, then faded slate
      const top = this.lines.length - 1, d = top - vi;
      return d === 0 ? ["rgba(238,230,214,0.88)", null] : d === 1 ? ["rgba(168,122,96,0.75)", ACCENT] : ["rgba(120,128,140,0.7)", "#9fb4d8"];
    },
    paint(vi) {                                          // one version onto its own layer canvas
      const c = this.T[Math.min(2, this.lines.length - 1 - vi)].getContext("2d"), r = this.r;
      c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, this.w, this.h);
      c.font = `italic ${this.fs}px ${SERIF}`; c.textBaseline = "alphabetic";
      const [base, hot] = this.ink(vi);
      for (const l of this.lines[vi]) for (const o of l) { c.fillStyle = o.cut && hot ? hot : base; c.fillText(o.word, o.x, o.y); }
      return c.canvas;
    },
    scrape(px, py, strength) {
      const s = this.ms, R = (this.w < 700 ? 46 : 70) * s;
      this.M.forEach((cv, i) => {
        const c = cv.getContext("2d"), a = i === 0 ? 0.5 * strength : 0.09 * strength;   // the second layer only gives way to lingering
        const g = c.createRadialGradient(px * s, py * s, 0, px * s, py * s, R * (i === 0 ? 1 : 0.7));
        g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, "rgba(0,0,0,0)");
        c.globalCompositeOperation = "source-over"; c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height);
      });
    },
    heal(amount) {
      this.M.forEach((cv) => { const c = cv.getContext("2d"); c.globalCompositeOperation = "destination-out"; c.fillStyle = `rgba(0,0,0,${amount})`; c.fillRect(0, 0, cv.width, cv.height); c.globalCompositeOperation = "source-over"; });
    },
    render() {
      const { x, w, h } = this, n = this.lines.length, top = n - 1;
      x.globalAlpha = 1; x.fillStyle = BG; x.fillRect(0, 0, w, h);
      x.drawImage(this.trace, 0, 0, w, h);
      x.globalAlpha = this.alpha;
      // deepest first: each layer shows only where the one above it has been scraped
      const m1 = this.M[0], m2 = this.M[1];
      if (n >= 3) { const c = this.paint(top - 2), g = c.getContext("2d"); this.clip(g, m2, "destination-in"); x.drawImage(c, 0, 0, w, h); }
      if (n >= 2) { const c = this.paint(top - 1), g = c.getContext("2d"); this.clip(g, m1, "destination-in"); if (n >= 3) this.clip(g, m2, "destination-out"); x.drawImage(c, 0, 0, w, h); }
      { const c = this.paint(top), g = c.getContext("2d"); if (n >= 2) this.clip(g, m1, "destination-out"); x.drawImage(c, 0, 0, w, h); }
      x.globalAlpha = 1;
      this.caption();
    },
    clip(g, mask, op) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = op; g.drawImage(mask, 0, 0, g.canvas.width, g.canvas.height); g.globalCompositeOperation = "source-over"; },
    caption() {
      const { x, w, h } = this, fs = Math.max(11, Math.min(13, h * 0.015)), lx = Math.max(14, w * 0.02);
      x.textAlign = "left"; x.font = `italic ${Math.round(fs * 1.5)}px ${SERIF}`; x.fillStyle = "rgba(238,230,214,0.8)";
      x.fillText("palimpsest", lx, h - fs * 3.2);
      x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(200,180,160,0.6)";
      x.fillText(this.piece.note, lx, h - fs * 1.6);
      if (this.piece.title !== "sample" || w < 700) return;
      x.fillStyle = ACCENT; x.fillText("sample", w - lx - x.measureText("sample").width, h - fs * 1.6);
    },
    retire() {                                           // the finished text leaves a trace in the vellum
      const t = this.trace.getContext("2d");
      t.globalCompositeOperation = "destination-out"; t.fillStyle = "rgba(0,0,0,0.45)"; t.fillRect(0, 0, this.trace.width, this.trace.height);
      t.globalCompositeOperation = "source-over"; t.globalAlpha = 0.07;
      t.drawImage(this.paint(this.lines.length - 1), (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 20);
      t.globalAlpha = 1;
    },
    frame(t) {
      if (this.t0 === null) { this.t0 = t; this.last = t; }
      const dt = Math.min(0.1, t - this.last); this.last = t;
      const e = t - this.t0;
      this.alpha = Math.min(1, e / 1.5);
      if (e > 60 && TEXTS.length > 1) { this.retire(); this.load(this.k + 1); this.t0 = t; }
      this.idle += dt;
      if (this.idle > 5) {                               // nobody here: the stylus traces the changed words
        this.auto += dt * 0.35;
        const P = this.path, i = Math.floor(this.auto) % P.length, j = (i + 1) % P.length, f = this.auto % 1;
        const s = f * f * (3 - 2 * f);
        this.scrape(P[i][0] + (P[j][0] - P[i][0]) * s, P[i][1] + (P[j][1] - P[i][1]) * s + Math.sin(t * 2.1) * this.fs * 0.15, 0.35);
      }
      // a small heal each frame, and a bigger one now and then: 8-bit alpha rounds tiny fades back up,
      // which would leave a permanent ghost of the older draft
      this.n = (this.n || 0) + 1; this.heal(this.n % 12 ? 0.02 : 0.3);
      this.render();
    },
    still() {
      this.alpha = 1;
      if (!this.stilled) { const P = this.path; this.scrape(P[0][0], P[0][1], 1.6); this.stilled = true; }
      this.render();
    },
    pointer(px, py, strength) { this.idle = 0; this.scrape(px, py, strength); if (document.documentElement.classList.contains("still")) this.render(); },
  };

  const live = (e) => {
    const r = document.documentElement;
    return r.dataset.bg === NAME && !e.target.closest("a,button,input,textarea,select,label,.panel,header,#picker");
  };
  let lx = null, ly = null;
  window.addEventListener("pointermove", (e) => {
    if (!live(e)) { lx = null; return; }
    if (e.pointerType !== "mouse" && !e.buttons) return;
    // scrape along the path, not only at the sample points, so fast strokes don't skip
    const d = lx === null ? 0 : Math.hypot(RLX(e) - lx, RLY(e) - ly), steps = Math.max(1, Math.min(12, Math.ceil(d / 18)));
    for (let i = 1; i <= steps; i++) {
      const px = lx === null ? RLX(e) : lx + (RLX(e) - lx) * i / steps, py = ly === null ? RLY(e) : ly + (RLY(e) - ly) * i / steps;
      scene.pointer(px, py, e.pointerType === "mouse" && !e.buttons ? 0.35 : 0.6);
    }
    lx = RLX(e); ly = RLY(e);
    if (window.RLAch && scene.M) RLAch.unlock("scrape");
  }, { passive: true });
  window.addEventListener("pointerdown", (e) => { if (live(e)) { lx = RLX(e); ly = RLY(e); scene.pointer(RLX(e), RLY(e), 0.8); } });

  window.RLScenes[NAME] = scene;
})();
