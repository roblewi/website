/*
 * palimpsest, three studies (previews only: ?bg=palimpsest-a, -b, -c).
 *
 * one manuscript, several drafts stacked oldest at the bottom. every draft is composed on its own
 * (its own lines, breaks, stanzas, slant, baseline); passages that answer each other share an id
 * and so the same place on the page, and a passage that was cut simply isn't there in the next
 * draft. marginalia belong to a draft too and live in the side margins, which are what you see
 * while the page panels are up. putting the page away writes the history back in, oldest first.
 *
 * interaction is time-based (dt in seconds, not per frame or per pointer event):
 *   hover          older writing near the pointer warms a little closer to the surface
 *   press + drag   rubs the top layer away (rubbing only goes one layer deep)
 *   press + hold   keeps going down, about one draft every two seconds
 *   release        what you uncovered stays readable for a while, then the surface returns
 *                  (study b keeps it for the visit, with a restore button)
 * left alone, an older passage now and then bleeds back up through the surface and sinks again.
 *
 * the three studies share all of that and differ in how it's seen:
 *   a  multispectral: undertext in false color, as in imaging of erased manuscripts
 *   b  vellum: an abraded surface, iron-gall inks that fade and break up with age
 *   c  frottage: older drafts are indentations; rubbing lays graphite that leaves them pale,
 *      and a raking light that follows the pointer catches the grooves
 *
 * temporary text, until rob's own: emily dickinson, "safe in their alabaster chambers".
 *   - c. 1859, fascicle 6; printed as "the sleeping", springfield daily republican, 1 march 1862
 *   - 1861, the version with "grand go the years", sent to susan dickinson; susan's reply
 *   - fascicle 10, 1861-62: alternative second stanzas ("springs — shake the seals —"), marked x
 *     by susan; emily's "is this frostier?" and "taller feet" are from the notes to susan
 *   - 1890, poems (ed. higginson and todd): three stanzas, dashes gone, "castle above them"
 *     changed to "castle of sunshine"
 * texts as given by poets.org / johnson 216, the dickinson electronic archives
 * (emilydickinson.org) and poems 1890 (etc.usf.edu lit2go). the strike-and-insert on the 1890
 * line is a picture of the editors' change, not a mark on any surviving page.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const RLX = (e) => (window.RLX ? window.RLX(e) : e.clientX), RLY = (e) => (window.RLY ? window.RLY(e) : e.clientY);

  // ---------------------------------------------------------------- the text
  // drafts oldest first. a passage is { id, lines }; "[-x-]" is struck, "[+y+]" written in above.
  // notes: { near: passage id, side: "l" | "r", text, hand: "print" | "hand" }
  const S1_1861 = ["Safe in their Alabaster Chambers—", "Untouched by Morning—", "And untouched by Noon—", "Lie the meek members of the Resurrection—", "Rafter of Satin—and Roof of Stone!"];
  const GRAND = ["Grand go the Years—in the Crescent—above them—", "Worlds scoop their Arcs—", "And Firmaments—row—", "Diadems—drop—and Doges—surrender—", "Soundless as dots—on a Disc of Snow—"];
  const SAFE = {
    credit: "emily dickinson, “safe in their alabaster chambers”: drafts and letters, 1859–62, and the printing of 1890",
    drafts: [
      {
        date: "c. 1859", hand: true,
        passages: [
          { id: "s1", lines: ["Safe in their Alabaster Chambers—", "Untouched by Morning", "And untouched by Noon—", "Sleep the meek members of the Resurrection—", "Rafter of satin,", "And Roof of stone."] },
          { id: "s2", lines: ["Light laughs the breeze", "In her Castle above them—", "Babbles the Bee in a stolid Ear,", "Pipe the Sweet Birds in ignorant cadence—", "Ah, what sagacity perished here!"] },
        ],
        notes: [{ near: "s1", side: "r", hand: "print", text: "THE SLEEPING." }, { near: "s1", side: "r", hand: "print", text: "springfield daily republican, march 1, 1862", small: true }],
      },
      {
        date: "1861", hand: true,
        passages: [{ id: "s1", lines: S1_1861 }, { id: "s3", lines: GRAND }],
        notes: [
          { near: "s3", side: "r", hand: "hand", text: "I am not suited dear Emily with the second verse …" },
          { near: "s3", side: "r", hand: "hand", text: "it just occurs to me that the first verse is complete in itself" },
          { near: "s3", side: "r", hand: "hand", text: "it needs no other, and can’t be coupled –" },
          { near: "s2", side: "r", hand: "hand", text: "I always go to the fire and get warm" },
          { near: "s2", side: "r", hand: "hand", text: "Sue –" },
        ],
      },
      {
        date: "1861–62", hand: true,
        passages: [{ id: "s1", lines: S1_1861 }, { id: "s3", lines: ["Springs—shake the Seals—", "But the silence—stiffens—", "Frosts unhook—in the Northern Zones—", "Icicles—crawl from polar Caverns—", "Midnight in Marble—Refutes—the Suns—"], x: true }],
        notes: [
          { near: "s3", side: "l", hand: "hand", text: "Is this frostier?" },
          { near: "s2", side: "l", hand: "hand", text: "Could I make you and Austin—proud—sometime—a great way off—’twould give me taller feet—" },
        ],
      },
      {
        date: "1890", hand: false,
        passages: [
          { id: "s1", lines: ["Safe in their alabaster chambers,", "Untouched by morning and untouched by noon,", "Sleep the meek members of the resurrection,", "Rafter of satin, and roof of stone."] },
          { id: "s2", lines: ["Light laughs the breeze in her castle [-above them;-][+of sunshine;+]", "Babbles the bee in a stolid ear;", "Pipe the sweet birds in ignorant cadence, —", "Ah, what sagacity perished here!"] },
          { id: "s3", lines: ["Grand go the years in the crescent above them;", "Worlds scoop their arcs, and firmaments row,", "Diadems drop and Doges surrender,", "Soundless as dots on a disk of snow."] },
        ],
        notes: [{ near: "s1", side: "l", hand: "print", text: "TIME AND ETERNITY." }, { near: "s1", side: "l", hand: "print", text: "iv." }],
      },
    ],
  };
  const PIECE = SAFE;

  // ---------------------------------------------------------------- fonts (only when a study runs)
  const FACE = "PalNews";
  let fontState = 0;                                    // 0 not asked, 1 loading, 2 done
  const onFont = [];
  function loadFonts(cb) {
    if (fontState === 2) return true;
    onFont.push(cb);
    if (fontState === 1) return false;
    fontState = 1;
    const faces = [new FontFace(FACE, "url(/crucible/fonts/newsreader.woff2)"), new FontFace(FACE, "url(/crucible/fonts/newsreader-italic.woff2)", { style: "italic" })];
    Promise.all(faces.map((f) => f.load().then((ff) => document.fonts.add(ff)))).catch(() => {}).then(() => { fontState = 2; onFont.splice(0).forEach((f) => f()); });
    return false;
  }
  const font = (size, italic, w) => `${italic ? "italic " : ""}${w || 400} ${size}px ${FACE}, Georgia, serif`;

  // ---------------------------------------------------------------- layout
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function tokens(line) {                               // words, with struck and inserted runs
    const out = [], re = /\[-(.+?)-\]|\[\+(.+?)\+\]|(\S+)/g; let m;
    while ((m = re.exec(line))) out.push(m[1] ? { t: m[1], strike: true } : m[2] ? { t: m[2], insert: true } : { t: m[3] });
    return out;
  }
  function wrap(c, text, maxW) {
    const words = text.split(" "), out = []; let cur = "";
    for (const wd of words) { const t = cur ? cur + " " + wd : wd; if (c.measureText(t).width > maxW && cur) { out.push(cur); cur = wd; } else cur = t; }
    if (cur) out.push(cur);
    return out;
  }

  // everything a draft puts on its layer: glyph runs, strokes, and the boxes it occupies
  function compose(w, h) {
    const D = PIECE.drafts, N = D.length, top = D[N - 1];
    const c = document.createElement("canvas").getContext("2d");
    // the side gutters the page panels leave (the same in both states, so the page can be put away
    // without the manuscript moving); narrower screens put the marginalia above and below instead
    const gut = Math.max(0, (w - 992) / 2 + 14), wide = gut >= 150;
    const colX = wide ? Math.max(w * 0.29, gut + 60) : w * 0.08, colW = wide ? Math.min(w * 0.44, w - 2 * colX + 40) : w * 0.84;
    const order = top.passages.map((p) => p.id);
    D.forEach((d) => d.passages.forEach((p) => { if (!order.includes(p.id)) order.push(p.id); }));
    // font size: the widest line of any draft fits the column, the top draft fits the height
    let fs = wide ? Math.min(32, h / 27) : Math.min(21, h / 34);
    const widest = () => { let m = 0; for (const d of D) { c.font = font(fs, d.hand); for (const p of d.passages) for (const l of p.lines) m = Math.max(m, c.measureText(l.replace(/\[[-+]|[-+]\]/g, "")).width); } return m; };
    while (fs > 11 && widest() > colW * 0.97) fs *= 0.95;
    const lh = fs * (wide ? 1.52 : 1.62), gap = lh * 0.9;
    // each passage id gets a slot as tall as its longest draft, so related passages share a place
    const slot = {};
    for (const id of order) slot[id] = Math.max(...D.map((d) => { const p = d.passages.find((q) => q.id === id); return p ? p.lines.length : 0; }));
    const topLines = order.reduce((s, id) => s + slot[id], 0) + (order.length - 1) * gap / lh;
    const y0 = h * 0.5 - (topLines * lh) / 2 + fs * 0.85;
    const anchor = {}; let y = y0;
    for (const id of order) { anchor[id] = y; y += slot[id] * lh + gap; }

    const layers = D.map((d, k) => {
      const age = (N - 1 - k) / Math.max(1, N - 1), R = rng(1009 * (k + 3));
      const ops = [], boxes = [];
      const rot = (R() - 0.5) * 0.022 * age, dx = (R() - 0.5) * fs * 1.1 * age, dy = (R() - 0.35) * lh * 0.35 * age;
      const fsz = fs * (d.hand ? 1 + (R() - 0.5) * 0.06 * age : 1);
      let prevEnd = -Infinity;
      const placed = {};
      for (const id of order) {
        const p = d.passages.find((q) => q.id === id); if (!p) continue;
        let py = Math.max(anchor[id] + dy, prevEnd + lh * 0.2);
        const box = { x0: Infinity, y0: py - fs, x1: -Infinity, y1: py, id };
        p.lines.forEach((line, li) => {
          const ly = py + li * lh + (R() - 0.5) * fs * 0.12 * age;
          let x = colX + dx + (d.hand ? (R() - 0.5) * fs * 0.5 * age + (li % 2 && age > 0 ? fs * 0.3 * R() * age : 0) : 0);
          c.font = font(fsz, d.hand); const sp = c.measureText(" ").width;
          const toks = tokens(line); let lastX = x;
          let run = null;                                 // the last struck run, for an insertion to sit over
          toks.forEach((tk) => {
            if (tk.insert) {                              // written small above what it replaces, or above a caret
              const s = fsz * 0.64; c.font = font(s, true); const tw = c.measureText(tk.t).width;
              const cx = run ? (run[0] + run[1]) / 2 : lastX - sp * 0.5;
              ops.push({ t: tk.t, x: cx - tw * 0.5, y: ly - fsz * 0.86, size: s, italic: true, rot: -0.025 });
              if (!run) ops.push({ stroke: [[cx - fs * 0.12, ly + fs * 0.12], [cx, ly - fs * 0.22], [cx + fs * 0.12, ly + fs * 0.12]], wd: fs * 0.045 });
              c.font = font(fsz, d.hand); run = null;
              return;
            }
            const tw = c.measureText(tk.t).width;
            const wy = ly + (R() - 0.5) * fs * 0.07 * (0.3 + age);
            ops.push({ t: tk.t, x, y: wy, size: fsz, italic: d.hand, rot: rot + (R() - 0.5) * 0.02 * age, wt: d.hand ? 380 + R() * 60 : 400 });
            if (tk.strike) {
              run = [x, x + tw];
              const yy = wy - fs * 0.3;
              ops.push({ stroke: [[x - fs * 0.08, yy + fs * 0.05], [x + tw * 0.5, yy - fs * 0.04], [x + tw + fs * 0.06, yy + fs * 0.02]], wd: fs * 0.06 });
            }
            box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x + tw);
            x += tw + sp; lastX = x;
          });
          box.y1 = ly + fs * 0.35;
        });
        if (p.x) ops.push({ t: "×", x: colX + dx - fs * 1.6, y: py + fs * 0.1, size: fs * 1.15, italic: true, rot: 0.1 });
        // a date in the gutter beside the first passage of each draft, in that draft's own layer
        if (!Object.keys(placed).length) ops.push({ t: d.date, x: wide ? colX - fs * 4.6 : colX + dx, y: (wide ? py : py - lh * 1.1) + (N - 1 - k) * fs * (wide ? 0.75 : 0), size: fs * 0.46, italic: false, mono: true, alpha: 0.75 });
        placed[id] = box; boxes.push(box);
        prevEnd = box.y1 + fs * 0.4;
      }
      return { ops, boxes, placed, age };
    });

    // marginalia: side gutters on wide screens, above and below the poem on narrow ones
    let leftH = 0;
    if (!wide) D.forEach((d) => d.notes && d.notes.forEach((n) => { if (n.side !== "l") return; const s = Math.max(n.small ? 8.5 : 10.5, (n.small ? 0.42 : n.hand === "print" ? 0.5 : 0.6) * fs); c.font = font(s, n.hand !== "print"); leftH += wrap(c, n.text, w * 0.62).length * s * 1.35 + s * 1.35 * 0.6; }));
    const gw = wide ? Math.min(gut - w * 0.035, 300) : w * 0.62, used = { l: [], r: [] };
    D.forEach((d, k) => d.notes && d.notes.forEach((n) => {
      const R = rng(77 * (k + 1) + n.text.length);
      const s = Math.max(wide ? 0 : n.small ? 8.5 : 10.5, (n.small ? 0.42 : n.hand === "print" ? 0.5 : 0.6) * fs);
      const it = n.hand !== "print";
      c.font = font(s, it, n.hand === "print" && !n.small ? 500 : 400);
      const lines = wrap(c, n.text, gw), nlh = s * 1.35;
      const L = layers[k];
      const at = (L.placed[n.near] && L.placed[n.near].y0) || anchor[n.near] || h * 0.4;
      let x, y;
      if (wide) {
        x = n.side === "l" ? w * 0.02 + R() * w * 0.01 : w - gut + w * 0.012 + R() * w * 0.008;
        y = at + (R() - 0.3) * fs;
      } else {
        x = w * 0.08 + R() * w * 0.03;
        const poemTop = y0 - fs * 2, poemBot = y0 + topLines * lh + fs;
        y = n.side === "l" ? Math.max(fs * 4.5, poemTop - leftH - fs) : poemBot + nlh;
      }
      // don't sit on another note on the same side
      const hgt = lines.length * nlh;
      const list = used[n.side];
      if (wide) { let moved = true; while (moved) { moved = false; for (const b of list) if (y < b[1] && y + hgt > b[0] - nlh * 0.5) { y = b[1] + nlh * 0.6; moved = true; } } }
      else if (list.length) { const b = list[list.length - 1]; y = b[1] + nlh * 0.6; }
      list.push([y, y + hgt]);
      const tilt = it ? (R() - 0.5) * 0.05 : 0;
      lines.forEach((ln, i) => L.ops.push({ alpha: k === N - 1 ? 0.55 : 1, t: ln, x: x + (it ? (R() - 0.5) * s * 0.4 : 0), y: y + i * nlh + s, size: s, italic: it, rot: tilt, wt: n.hand === "print" && !n.small ? 500 : 400, spacing: n.hand === "print" && !n.small ? s * 0.12 : 0 }));
      L.boxes.push({ x0: x, y0: y, x1: x + gw, y1: y + hgt + s * 0.4, note: true });
    }));

    const colBox = { x0: colX - fs * 2, x1: colX + colW + fs, y0: y0 - fs * 2.5, y1: y0 + topLines * lh + fs * 2 };
    return { layers, fs, lh, colBox, wide };
  }

  function paintLayer(L, w, h, r) {
    const cv = document.createElement("canvas"); cv.width = Math.round(w * r); cv.height = Math.round(h * r);
    const c = cv.getContext("2d"); c.setTransform(r, 0, 0, r, 0, 0);
    c.fillStyle = "#fff"; c.strokeStyle = "#fff"; c.lineCap = "round"; c.lineJoin = "round"; c.textBaseline = "alphabetic";
    for (const o of L.ops) {
      c.globalAlpha = o.alpha || 1;
      if (o.stroke) {
        c.lineWidth = o.wd; c.beginPath(); o.stroke.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.stroke();
        continue;
      }
      c.font = o.mono ? `${o.size}px ui-monospace, "Cascadia Mono", Consolas, monospace` : font(o.size, o.italic, o.wt);
      if ("letterSpacing" in c) c.letterSpacing = (o.spacing || 0) + "px";
      c.save(); c.translate(o.x, o.y); if (o.rot) c.rotate(o.rot); c.fillText(o.t, 0, 0); c.restore();
    }
    return cv;
  }

  // ---------------------------------------------------------------- gl
  const VS = `#version 300 es
  in vec2 aP; void main(){ gl_Position = vec4(aP, 0., 1.); }`;
  const PACK = `#version 300 es
  precision highp float; uniform sampler2D uS; uniform vec2 uR; out vec4 o;
  void main(){ float a = texelFetch(uS, ivec2(gl_FragCoord.xy), 0).a; o = vec4(a); }`;

  const COMMON = `#version 300 es
  precision highp float;
  uniform sampler2D uT0, uT1, uF;
  uniform vec2 uRes, uFS; uniform float uTime, uN, uPage, uPx;
  uniform vec4 uCol; uniform vec4 uB[4]; uniform vec2 uBK[4]; uniform vec4 uPtr; uniform vec2 uLight;
  out vec4 o;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + 1.), f.x), f.y); }
  float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
  float chan(vec4 t, int c){ return c == 0 ? t.r : c == 1 ? t.g : c == 2 ? t.b : t.a; }
  float raw(int k, vec2 uv, float lod){ return k < 4 ? chan(textureLod(uT0, uv, lod), k) : chan(textureLod(uT1, uv, lod), k - 4); }
  // ink of layer k at uv: older layers break up, thin out and spread a little into the fibres
  float ink(int k, vec2 uv, vec2 px){
    float age = float(k) / max(1., uN - 1.);
    float a = raw(k, uv, age * 0.9);
    float grain = vn(px / (1.6 * uPx) + float(k) * 31.);
    float dens = .62 + .55 * (.65 * vn(px / (34. * uPx) + float(k) * 7.3) + .35 * vn(px / (9. * uPx) + float(k)));
    float th = .08 + .5 * age;
    a = smoothstep(max(th - .18, .05), th + .22, a * (.55 + .9 * grain) * (k == 0 ? 1.25 : 1.));
    return a * mix(1., dens, .35 + .5 * age);
  }
  // shared bookkeeping: how much of each layer shows here
  float vis[8]; float removed0; float revealK;
  void layers(vec2 uv, vec2 px){
    vec4 F = texture(uF, uv);
    float dig = F.r * 8.;
    int mask = int(texelFetch(uF, ivec2(uv * uFS), 0).b * 255. + .5);
    float warm = F.g;
    float n = (fbm(px / (70. * uPx) + 3.1) - .5) + (vn(px / (14. * uPx)) - .5) * .15;
    float dg = dig > .02 ? dig + n * .9 : 0.;
    removed0 = smoothstep(.4, .68, dg);
    float inCol = smoothstep(uCol.x - .03, uCol.x + .02, uv.x) * (1. - smoothstep(uCol.z - .02, uCol.z + .03, uv.x))
                * smoothstep(uCol.y - .03, uCol.y + .02, uv.y) * (1. - smoothstep(uCol.w - .02, uCol.w + .03, uv.y));
    int N = int(uN);
    // putting the page away writes the history back in, oldest first; the top stays
    float pn = fbm(px / (90. * uPx) + 9.) ;
    float pg = uPage * 1.15 + (pn - .5) * .25;
    float above = 1.; float rank = 0.; revealK = 0.;
    for (int k = 0; k < 8; k++){
      if (k >= N) { vis[k] = 0.; continue; }
      if (k == 0) {
        float v = 1. - removed0;
        float pv = mix(.16, 1., smoothstep(.82, 1.02, pg));
        vis[0] = v * mix(1., pv, inCol);
        above = removed0;
        continue;
      }
      bool present = ((mask >> (k - 1)) & 1) == 1;
      float ghost = (.105 * pow(.78, float(k - 1))) * (.35 + 1.3 * vn(px / (240. * uPx) + float(k) * 5.));
      ghost += warm * (k == 1 ? .26 : .12 / float(k));
      ghost += (1. - inCol) * .2 * (1. - .55 * uPage) * pow(.85, float(k - 1));
      float tw = 1. - float(k) / float(N);                 // when this draft is written in the replay
      float flash = inCol * smoothstep(tw - .13, tw - .04, pg) * (1. - smoothstep(tw + .03, tw + .13, pg)) * .8;
      float ex = 0.;
      if (present) {
        rank += 1.;
        float rk = smoothstep(rank + .4, rank + .68, dg);
        ex = above * (1. - rk);
        above *= rk;
        revealK += ex * float(k);
      }
      float b = 0.;
      for (int j = 0; j < 4; j++) if (int(uBK[j].x + .5) == k) {
        vec2 d = (uv - uB[j].xy) / uB[j].zw;
        b += uBK[j].y * (1. - smoothstep(.55, 1., length(d) + (fbm(px / (60. * uPx) + float(j)) - .5) * .5));
      }
      vis[k] = max(ex, ghost * (1. - removed0 * .75) + flash + b);
      vis[0] *= 1. - .95 * smoothstep(0., .6, b);
      for (int j = 1; j < 8; j++) if (j < k) vis[j] *= 1. - .9 * smoothstep(0., .6, b);
    }
  }`;

  // each study: a palette and a final composite
  const STUDIES = {
    a: {
      accent: "#d27a5c", bg: "#08090b",
      body: `
      vec3 col(int k){ return k == 0 ? vec3(.9, .88, .83) : k == 1 ? vec3(.92, .46, .33) : k == 2 ? vec3(.52, .6, 1.) : k == 3 ? vec3(.38, .82, .68) : vec3(.8, .62, .95); }
      void main(){
        vec2 px = gl_FragCoord.xy; vec2 uv = vec2(px.x, uRes.y - px.y) / uRes;
        layers(uv, px);
        float g = vn(px / (1.2 * uPx) + fract(uTime * 13.) * 91.);
        vec3 c = vec3(.032, .036, .043) + (g - .5) * .022;
        float vig = smoothstep(1.25, .35, length((uv - .5) * vec2(1.4, 1.)));
        c *= .7 + .3 * vig;
        float edge = removed0 * (1. - removed0) * 4.;
        c += vec3(.05, .02, .07) * edge * vn(px / (6. * uPx));
        for (int k = int(uN) - 1; k >= 1; k--){
          vec2 off = vec2(float(k) * 1.3, -float(k) * .7) * uPx / uRes;   // each band slightly out of register
          float a = ink(k, uv + off, px) * vis[k];
          c = mix(c, col(k), clamp(a, 0., 1.) * .95);
        }
        // the overtext stays, dimmed and grey, where it has been imaged through
        float a0 = ink(0, uv, px) * max(vis[0], removed0 * .1);
        c = mix(c, mix(col(0), vec3(.5, .5, .52), removed0), a0);
        c *= 1. + .012 * sin(px.y * 1.7) * (.4 + removed0);
        o = vec4(c, 1.);
      }`,
    },
    b: {
      accent: "#c0916a", bg: "#0e0b09", keep: true,
      body: `
      vec3 col(int k){ return k == 0 ? vec3(.91, .87, .79) : k == 1 ? vec3(.78, .58, .42) : k == 2 ? vec3(.66, .5, .4) : k == 3 ? vec3(.54, .46, .41) : vec3(.48, .44, .42); }
      void main(){
        vec2 px = gl_FragCoord.xy; vec2 uv = vec2(px.x, uRes.y - px.y) / uRes;
        layers(uv, px);
        float fib = vn(px / uPx * vec2(.018, .16)) * .6 + vn(px / uPx * vec2(.05, .4) + 4.) * .4;
        float g = vn(px / (1.3 * uPx));
        vec3 c = vec3(.052, .043, .036) * (.86 + .28 * fib) + (g - .5) * .016;
        c *= .75 + .25 * smoothstep(1.3, .3, length((uv - .5) * vec2(1.3, 1.)));
        // abraded vellum: a slightly lifted nap where it's been rubbed, with a smear of what was there
        float ab = removed0 * (.6 + .4 * fib);
        c += vec3(.018, .015, .012) * ab;
        float smear = textureLod(uT0, uv, 3.2).r;
        c = mix(c, col(0) * .5, smear * removed0 * .1);
        for (int k = int(uN) - 1; k >= 1; k--){
          float a = ink(k, uv, px) * vis[k];
          float halo = raw(k, uv, 2.6) * vis[k] * .1;           // old ink sunk into the skin
          c = mix(c, col(k) * .45, halo);
          c = mix(c, col(k), clamp(a, 0., 1.) * .92);
        }
        float a0 = ink(0, uv, px) * vis[0];
        c = mix(c, col(0), a0);
        o = vec4(c, 1.);
      }`,
    },
    c: {
      accent: "#a9b4c2", bg: "#0a0b0d", frottage: true,
      body: `
      float imp(vec2 uv){                                   // the grooves the older drafts left
        float s = 0.;
        for (int k = 1; k < 8; k++){ if (k >= int(uN)) break; s += raw(k, uv, 1.1) * vis[k]; }
        return s;
      }
      void main(){
        vec2 px = gl_FragCoord.xy; vec2 uv = vec2(px.x, uRes.y - px.y) / uRes;
        layers(uv, px);
        float g = vn(px / (1.2 * uPx));
        vec3 c = vec3(.04, .043, .05) + (g - .5) * .018;
        c *= .7 + .3 * smoothstep(1.3, .3, length((uv - .5) * vec2(1.3, 1.)));
        // raking light: a lamp that follows the pointer (or drifts when nobody's there)
        vec2 e = vec2(1.5 * uPx) / uRes;
        float i0 = imp(uv), ix = imp(uv + vec2(e.x, 0.)), iy = imp(uv + vec2(0., e.y));
        vec2 grad = vec2(ix - i0, iy - i0);
        vec2 L = uLight - uv; float dl = length(L * vec2(uRes.x / uRes.y, 1.));
        float lamp = (.35 + uPtr.z) * exp(-dl * dl * 3.5) + .12;
        float rel = dot(grad, normalize(L + 1e-5)) * 2.2 * lamp;
        c += vec3(.75, .78, .85) * max(rel, 0.) * .55 - vec3(.02) * max(-rel, 0.);
        // graphite where it's been rubbed; it doesn't reach into the grooves
        float hatch = vn(vec2(px.x * .87 + px.y * .5, px.y * .87 - px.x * .5) / uPx * vec2(.45, .022)) * .7 + vn(px / uPx * vec2(.9, .05)) * .3;
        float tone = smoothstep(.15, .7, removed0 + (hatch - .5) * .5) * (.55 + .45 * hatch) * (.8 + .2 * g);
        float sel = 0.;
        for (int k = 1; k < 8; k++){ if (k >= int(uN)) break; sel += raw(k, uv, .6) * clamp(vis[k] * 1.4, 0., 1.) * smoothstep(.3, .75, ink(k, uv, px) + .5); }
        vec3 gr = vec3(.33, .345, .37) * (.85 + .3 * fbm(px / (40. * uPx)));
        c = mix(c, gr, tone * (1. - clamp(sel * 1.5, 0., .95)));
        // the top draft is ink, and graphite goes over it
        float a0 = ink(0, uv, px) * vis[0];
        c = mix(c, vec3(.87, .89, .92), a0);
        // where no graphite: older drafts only as a faint sheen
        for (int k = 1; k < 8; k++){ if (k >= int(uN)) break; c += vec3(.5, .53, .6) * ink(k, uv, px) * vis[k] * .14 * (1. - tone); }
        o = vec4(c, 1.);
      }`,
    },
  };

  let G = null;                                          // one gl canvas shared by the studies
  function makeGL() {
    const cv = document.createElement("canvas");
    const gl = cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; } return s; };
    const prog = (fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); const f = sh(gl.FRAGMENT_SHADER, fs); if (!f) return null; gl.attachShader(p, f); gl.bindAttribLocation(p, 0, "aP"); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(p)); return null; } const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace(/\[0\]$/, ""); u[nm] = gl.getUniformLocation(p, a.name); } return { p, u }; };
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = (min) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    return { cv, gl, prog, tex, pack: prog(PACK), progs: {}, T: [tex(gl.LINEAR_MIPMAP_LINEAR), tex(gl.LINEAR_MIPMAP_LINEAR)], F: tex(gl.LINEAR), S: tex(gl.NEAREST), fb: gl.createFramebuffer() };
  }

  // ---------------------------------------------------------------- the scene
  function study(key) {
    const S = STUDIES[key], NAME = "palimpsest-" + key, N = PIECE.drafts.length;
    const scene = {
      accent: S.accent, bg: S.bg, preview: true,
      setup(x, w, h) {
        // explore re-runs setup at the same size: keep everything, the page transition is the scene's own
        const r = Math.min(window.devicePixelRatio || 1, 2) * (window.RLK || 1);
        if (this.ready && this.w === w && this.h === h && this.r === r) { this.x = x; return; }
        this.x = x; this.w = w; this.h = h; this.r = r;
        this.ready = false; this.t = null; this.page = this.page || 0;
        if (!loadFonts(() => { if (this.x === x) this.build(); })) { this.blank(); return; }
        this.build();
      },
      blank() { this.x.fillStyle = S.bg; this.x.fillRect(0, 0, this.w, this.h); },
      build() {
        const { w, h, r } = this;
        if (!G) G = makeGL();
        if (!G) { this.fallback = true; }
        this.L = compose(w, h);
        // the field: a quarter-size grid of how deep the surface has been worn (and hover warmth)
        const q = 4; this.q = q; this.fw = Math.ceil(w / q); this.fh = Math.ceil(h / q);
        const n = this.fw * this.fh;
        const keepOld = this.dig && this.dig.length === n && S.keep;
        if (!keepOld) { this.dig = new Float32Array(n); this.touch = new Float32Array(n).fill(-1e9); }
        this.warm = new Float32Array(n); this.bytes = new Uint8Array(n * 4);
        // which older drafts have anything at each cell, so digging never stalls on an empty layer
        this.mask = new Uint8Array(n); this.depth = new Uint8Array(n);
        this.L.layers.forEach((Ly, k) => {
          const lk = N - 1 - k; if (lk === 0) return;              // gl index 0 = top draft
          for (const b of Ly.boxes) {
            const px = this.L.fs * 1.2, py = this.L.fs * 0.9;
            const x0 = Math.max(0, Math.floor((b.x0 - px) / q)), x1 = Math.min(this.fw - 1, Math.ceil((b.x1 + px) / q));
            const y0 = Math.max(0, Math.floor((b.y0 - py) / q)), y1 = Math.min(this.fh - 1, Math.ceil((b.y1 + py) / q));
            for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) this.mask[yy * this.fw + xx] |= 1 << (lk - 1);
          }
        });
        for (let i = 0; i < n; i++) { let m = this.mask[i], c = 0; while (m) { c += m & 1; m >>= 1; } this.depth[i] = c; this.bytes[i * 4 + 2] = this.mask[i]; }
        this.canv = this.L.layers.map((Ly) => paintLayer(Ly, w, h, r));
        this.bleeds = []; this.nextBleed = null;
        if (!this.fallback) this.upload();
        this.ready = true;
        if (document.documentElement.classList.contains("still")) this.still();
      },
      upload() {
        const { gl } = G, W = this.canv[0].width, H = this.canv[0].height;
        G.cv.width = W; G.cv.height = H;
        // pack the drafts into the channels of two textures, top draft first
        const src = G.tex(gl.NEAREST);
        for (let t = 0; t < 2; t++) {
          gl.bindTexture(gl.TEXTURE_2D, G.T[t]);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, G.T[t], 0);
          gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.colorMask(true, true, true, true); gl.clear(gl.COLOR_BUFFER_BIT);
          gl.useProgram(G.pack.p);
          for (let c = 0; c < 4; c++) {
            const k = t * 4 + c; if (k >= N) break;
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.canv[N - 1 - k]);
            gl.uniform1i(G.pack.u.uS, 0);
            gl.colorMask(c === 0, c === 1, c === 2, c === 3);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          }
          gl.colorMask(true, true, true, true);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.bindTexture(gl.TEXTURE_2D, G.T[t]); gl.generateMipmap(gl.TEXTURE_2D);
        }
        gl.deleteTexture(src);
        if (!G.progs[key]) G.progs[key] = G.prog(COMMON + S.body);
        if (!G.progs[key]) this.fallback = true;
      },
      // ---- the field
      deposit(px, py, rub, hold, dt, t) {
        const q = this.q, R = (this.w < 700 ? 44 : 70) / q, cx = px / q, cy = py / q;
        const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(this.fw - 1, Math.ceil(cx + R));
        const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(this.fh - 1, Math.ceil(cy + R));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const d2 = ((x - cx) ** 2 + (y - cy) ** 2) / (R * R); if (d2 >= 1) continue;
          const dd = Math.sqrt(d2), b = dd < 0.5 ? 1 : 1 - smooth(0.5, 1, dd), i = y * this.fw + x;
          let d = this.dig[i];
          if (d < 1.05) d = Math.min(1.05, d + rub * b * dt);                       // rubbing: one layer deep
          d += hold * b * dt;                                                   // staying: further down
          this.dig[i] = Math.min(d, this.depth[i] + 0.2);
          this.touch[i] = t;
        }
        if (S.keep && !this.altered) { this.altered = true; if (window.RLSyncAction) window.RLSyncAction(); }
      },
      hover(px, py, dt) {
        const q = this.q, R = (this.w < 700 ? 60 : 110) / q, cx = px / q, cy = py / q;
        const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(this.fw - 1, Math.ceil(cx + R));
        const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(this.fh - 1, Math.ceil(cy + R));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const d2 = ((x - cx) ** 2 + (y - cy) ** 2) / (R * R); if (d2 >= 1) continue;
          const i = y * this.fw + x; this.warm[i] = Math.min(1, this.warm[i] + (1 - d2) * dt * 2.2);
        }
      },
      settle(dt, t) {
        const n = this.dig.length, B = this.bytes, keep = S.keep;
        const fade = dt * 0.5;
        for (let i = 0; i < n; i++) {
          let d = this.dig[i];
          if (d > 0 && !keep && t - this.touch[i] > 7) d = Math.max(0, d - dt * (0.05 + 0.1 * d));
          this.dig[i] = d;
          let wm = this.warm[i]; if (wm > 0) { wm = Math.max(0, wm - fade); this.warm[i] = wm; }
          B[i * 4] = Math.min(255, d * 31.875 + 0.5); B[i * 4 + 1] = wm * 255;
        }
      },
      // ---- ink bleeding back up: a passage or a note of an older draft surfaces, then sinks
      bleed(t) {
        if (this.nextBleed === null) this.nextBleed = t + 2.5;
        this.bleeds = this.bleeds.filter((b) => t - b.t0 < b.len);
        if (t > this.nextBleed && this.bleeds.length < 2) {
          const R = Math.random, k = 1 + Math.floor(R() * (N - 1)), Ly = this.L.layers[N - 1 - k];
          const away = this.page > 0.5;
          const pool = Ly.boxes.filter((b) => (away ? !b.note || R() < 0.3 : b.note || !this.L.wide));
          const b = (pool.length ? pool : Ly.boxes)[Math.floor(R() * (pool.length || Ly.boxes.length))];
          if (b) {
            // a few lines of a passage at a time, not the whole stanza
            const span = b.note ? b.y1 - b.y0 : Math.min(b.y1 - b.y0, this.L.lh * (1.5 + R() * 2));
            const yA = b.note ? b.y0 : b.y0 + R() * Math.max(0, b.y1 - b.y0 - span);
            this.bleeds.push({ k, t0: t, len: 11 + R() * 4, cx: (b.x0 + b.x1) / 2, cy: yA + span / 2, rx: (b.x1 - b.x0) / 2 + this.L.fs * 1.2, ry: span / 2 + this.L.fs * 0.7 });
          }
          this.nextBleed = t + 5 + R() * 7;
        }
      },
      // ---- drawing
      draw(t) {
        const { gl } = G, P = G.progs[key], W = G.cv.width, H = G.cv.height;
        gl.bindTexture(gl.TEXTURE_2D, G.F);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.fw, this.fh, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.bytes);
        gl.viewport(0, 0, W, H); gl.useProgram(P.p);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.T[0]);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.T[1]);
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, G.F);
        const u = P.u, set1 = (n, v) => u[n] && gl.uniform1f(u[n], v);
        u.uT0 && gl.uniform1i(u.uT0, 0); u.uT1 && gl.uniform1i(u.uT1, 1); u.uF && gl.uniform1i(u.uF, 2);
        u.uRes && gl.uniform2f(u.uRes, W, H); u.uFS && gl.uniform2f(u.uFS, this.fw, this.fh);
        set1("uTime", t); set1("uN", N); set1("uPage", this.page); set1("uPx", this.r);
        const cb = this.L.colBox; u.uCol && gl.uniform4f(u.uCol, cb.x0 / this.w, cb.y0 / this.h, cb.x1 / this.w, cb.y1 / this.h);
        const B = new Float32Array(16), BK = new Float32Array(8).fill(-1);
        this.bleeds.slice(0, 4).forEach((b, j) => {
          const a = t - b.t0, s = smooth(0, 3, a) * (1 - smooth(b.len - 6, b.len, a)) * 0.82;
          B.set([b.cx / this.w, b.cy / this.h, b.rx / this.w, b.ry / this.h], j * 4); BK[j * 2] = b.k; BK[j * 2 + 1] = s;
        });
        u.uB && gl.uniform4fv(u.uB, B); u.uBK && gl.uniform2fv(u.uBK, BK);
        const p = this.ptr;
        u.uPtr && gl.uniform4f(u.uPtr, p.x / this.w, p.y / this.h, p.lamp, 0);
        u.uLight && gl.uniform2f(u.uLight, p.lx / this.w, p.ly / this.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        const x = this.x; x.globalAlpha = 1; x.drawImage(G.cv, 0, 0, this.w, this.h);
        this.caption();
      },
      caption() {
        const a = Math.max(0, this.page - 0.6) / 0.4; if (a <= 0.01) return;
        const x = this.x, fs = this.w < 700 ? 10 : 11;
        x.globalAlpha = a * 0.42; x.fillStyle = "#cfc8bb"; x.font = `${fs}px ui-monospace, "Cascadia Mono", Consolas, monospace`;
        x.textAlign = "left"; x.textBaseline = "alphabetic";
        const lines = this.w < 700 ? wrap(x, PIECE.credit, this.w * 0.84) : [PIECE.credit];
        lines.forEach((l, i) => x.fillText(l, Math.max(14, this.w * 0.02), this.h - 14 - (lines.length - 1 - i) * fs * 1.5));
        x.globalAlpha = 1;
      },
      pageTarget() {
        const root = document.documentElement;
        if (root.classList.contains("exploring")) return 1;
        const ps = document.querySelectorAll("main .panel"), last = ps[ps.length - 1];
        return last && last.getBoundingClientRect().bottom < window.innerHeight * 0.12 ? 1 : 0;
      },
      frame(t) {
        if (!this.ready) { this.blank(); return; }
        if (this.t === null) this.t = t;
        const raw = Math.max(0, t - this.t), dt = Math.min(0.1, raw); this.t = t;
        const p = this.ptr;
        // the page: away writes history in over ~4 s; back fades it out faster
        const tgt = this.pageTarget();
        const pdt = Math.min(0.3, raw);
        this.page = tgt > this.page ? Math.min(tgt, this.page + pdt / 4.2) : Math.max(tgt, this.page - pdt / 1.6);
        if (!this.fallback) {
          const path = p.path.splice(0);
          if (p.down) {
            // rubbing scales with distance covered, holding with time; both per second
            let len = 0; for (let i = 1; i < path.length; i++) len += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
            const speed = dt > 0 ? len / dt : 0, rub = Math.min(6, speed * 0.006) + 0.9, hold = 0.55;
            const pts = path.length ? path : [[p.x, p.y]];
            const steps = [];
            for (let i = 0; i < pts.length; i++) {
              const a = i ? pts[i - 1] : pts[0], b = pts[i], seg = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12));
              for (let s = 1; s <= seg; s++) steps.push([a[0] + (b[0] - a[0]) * s / seg, a[1] + (b[1] - a[1]) * s / seg]);
            }
            const sdt = dt / steps.length;
            for (const [sx, sy] of steps) this.deposit(sx, sy, rub, hold, sdt, t);
          } else if (p.hovering && t - p.moved < 1.5) {
            this.hover(p.x, p.y, dt);
          }
          this.settle(dt, t);
          if (!S.frottage) this.bleed(t);
          // the lamp: follows the pointer for a while, otherwise drifts across the page by itself
          const live = t - p.moved < 4;
          const dx = live ? p.x : this.w * (0.5 + 0.38 * Math.sin(t * 0.07)), dy = live ? p.y : this.h * (0.45 + 0.3 * Math.sin(t * 0.053 + 1));
          const f = 1 - Math.exp(-dt * (live ? 6 : 0.8));
          p.lx += (dx - p.lx) * f; p.ly += (dy - p.ly) * f;
          p.lamp += ((live ? 0.9 : 0.35) - p.lamp) * (1 - Math.exp(-dt * 2));
          this.draw(t);
        } else this.flat();
      },
      flat() {                                            // no webgl2: the finished text alone
        const x = this.x; x.fillStyle = S.bg; x.fillRect(0, 0, this.w, this.h);
        x.globalAlpha = 0.85; x.drawImage(this.canv[N - 1], 0, 0, this.w, this.h); x.globalAlpha = 1;
      },
      still() {
        if (!this.ready) { this.blank(); return; }
        if (this.fallback) { this.flat(); return; }
        this.page = this.pageTarget();
        this.settle(0, 0);
        if (!this.bleeds.length) {                         // one older passage held up for the still frame
          const Ly = this.L.layers[N - 2], b = Ly && Ly.boxes[Ly.boxes.length > 1 ? 1 : 0];
          if (b) this.bleeds = [{ k: 1, t0: -6, len: 1e9, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, rx: (b.x1 - b.x0) / 2 + 20, ry: (b.y1 - b.y0) / 2 + 16 }];
        }
        this.draw(6);
      },
      ptr: { x: -1e4, y: -1e4, lx: 0, ly: 0, lamp: 0.35, down: false, hovering: false, moved: -1e9, path: [] },
    };
    if (S.keep) Object.defineProperty(scene, "action", {
      get() { return this.altered ? { label: () => "restore", title: "let the newer writing settle back", run: () => { scene.dig.fill(0); scene.altered = false; if (window.RLSyncAction) setTimeout(window.RLSyncAction, 0); } } : null; },
    });

    // pointer: only on the background, and only while this study is showing
    const live = (e) => document.documentElement.dataset.bg === NAME && !e.target.closest("a,button,input,textarea,select,label,.panel,header,#picker,#explore-pill");
    const now = () => (scene.t === null ? 0 : scene.t);
    const stillMode = () => document.documentElement.classList.contains("still");
    window.addEventListener("pointermove", (e) => {
      const p = scene.ptr;
      if (!live(e)) { p.hovering = false; if (!e.buttons) p.down = false; return; }
      p.x = RLX(e); p.y = RLY(e); p.moved = now(); p.hovering = e.pointerType === "mouse";
      if (p.down) p.path.push([p.x, p.y]);
      if (stillMode() && scene.ready && !scene.fallback) { if (p.down) scene.deposit(p.x, p.y, 2, 0.5, 0.12, 0); else scene.hover(p.x, p.y, 0.1); scene.settle(0, 0); scene.draw(6); }
    }, { passive: true });
    window.addEventListener("pointerdown", (e) => {
      if (!live(e)) return;
      const p = scene.ptr; p.down = true; p.x = RLX(e); p.y = RLY(e); p.moved = now(); p.path = [[p.x, p.y]];
      if (window.RLAch) RLAch.unlock("scrape");
    });
    const up = () => { scene.ptr.down = false; scene.ptr.path = []; };
    window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    document.addEventListener("pointerleave", () => { scene.ptr.hovering = false; });
    window.RLScenes[NAME] = scene;
  }
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  ["a", "b", "c"].forEach(study);
})();
