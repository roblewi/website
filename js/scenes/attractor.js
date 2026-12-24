/*
 * attractor: clifford attractors, x' = sin(a y) + c cos(a x),  y' = sin(b x) + d cos(b y),
 * rendered live on the gpu. each one is a cloud of a few hundred thousand points; every frame
 * each point takes one step of the map (transform feedback) and lands, additively, in a
 * half-float density buffer that fades with a short memory. the picture is re-drawn from
 * scratch several times a second, so nothing smears and the shape can move:
 *
 *   birth  the map is scaled by s, which climbs from 0 to 1. at s = 0 everything maps to one
 *          point; as s grows that point either splits in two (when ab > 0) or opens into a small
 *          ring (when ab < 0), and then breaks into the chaotic filaments: the attractor is born out of a single point
 *          the way the math says it is. death runs the same road backwards.
 *   life   a, b, c, d drift along a slow lissajous path, and the pointer leans on them a
 *          little, so the filaments fold and slide. the whole drift range is vetted chaotic.
 *   tone   log density over a two-tone ramp, normalised against a high percentile of the
 *          density (estimated on the cpu from a short orbit), dithered, at device resolution.
 *
 * falls back to the cpu version in scenes.js without webgl2 + float render targets.
 */
(function () {
  "use strict";
  if (!window.RLScenes || !window.RLScenes.attractor) return;
  const cpu = window.RLScenes.attractor;

  const RAMPS = [                                     // [low, mid, high] over the background
    [[120, 40, 200], [255, 90, 31], [242, 239, 230]],   // violet → hot → bone
    [[20, 90, 140], [57, 240, 255], [235, 250, 255]],   // deep blue → cold → ice
    [[140, 20, 70], [70, 235, 205], [235, 255, 250]],   // wine → aqua → pale
    [[110, 60, 10], [255, 170, 40], [255, 245, 210]],   // umber → amber → cream
    [[20, 100, 110], [255, 120, 85], [255, 240, 228]],  // teal → coral → shell
    [[28, 52, 150], [255, 196, 64], [255, 250, 228]],   // navy → gold → cream
    [[25, 95, 55], [255, 120, 175], [255, 236, 244]],   // forest → pink → blush
    [[70, 40, 160], [57, 240, 255], [255, 255, 255]],   // indigo → cold → white
  ];
  const BG = [7, 6, 10];
  const BIRTH = 11, DEATH = 6, DRIFT = 0.11, LEAN = 0.035, VET = DRIFT + LEAN + 0.01;
  const MASS = 40000;          // steady-state total density per attractor: keeps half floats finite even when it is one point
  const TAU = 0.3;             // seconds of memory in the density buffer

  // ---------- the map on the cpu: vetting and exposure ----------
  function chaotic(a, b, c, d, n) {                   // wide spread, many cells hit, positive lyapunov exponent
    const seen = new Set(); let x = 0.1, y = 0.1, ex = 1e-7, ey = 0, lyap = 0, x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (let i = 0; i < n; i++) {
      const nx = Math.sin(a * y) + c * Math.cos(a * x), ny = Math.sin(b * x) + d * Math.cos(b * y);
      const qx = Math.sin(a * (y + ey)) + c * Math.cos(a * (x + ex)) - nx, qy = Math.sin(b * (x + ex)) + d * Math.cos(b * (y + ey)) - ny;
      x = nx; y = ny;
      const r = Math.hypot(qx, qy) || 1e-12; ex = qx / r * 1e-7; ey = qy / r * 1e-7;
      if (i > 150) {
        lyap += Math.log(r / 1e-7);
        seen.add(((x * 40) | 0) * 1000 + ((y * 40) | 0));
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    return seen.size > n * 0.27 && lyap / (n - 151) > 0.05 && x1 - x0 > 1.2 && y1 - y0 > 1.2;
  }
  const shape = (p, u, v) => [p[0] + u, p[1] + v, p[2] + 0.5 * u, p[3] - 0.5 * v];
  function pickParams() {
    // every point the drift and the pointer can reach has to stay chaotic: a periodic window
    // anywhere in that square shrinks the picture to a few dots
    const grid = [];
    for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, -0.5, 0, 0.5, 1]) grid.push([u * VET, v * VET]);
    grid.sort((P, Q) => Math.hypot(...Q) - Math.hypot(...P));      // corners first: they fail most
    for (let tries = 0; tries < 300; tries++) {
      const r = (lo, hi) => lo + Math.random() * (hi - lo), sg = () => (Math.random() < 0.5 ? -1 : 1);
      const p = [sg() * r(1.2, 2), sg() * r(1.2, 2), sg() * r(0.5, 1.6), sg() * r(0.5, 1.6)];
      if (!chaotic(...p, 4000)) continue;
      if (grid.every(([u, v]) => chaotic(...shape(p, u, v), 2200))) return p;
    }
    return [-1.4, 1.6, 1.0, 0.7];
  }
  // the road from a point to the attractor. at small s the map has one stable fixed point; past
  // an onset it splits into a cycle, then arcs that knit together. measured once per attractor:
  // the onset (bisection on the orbit's spread), then how much ground the orbit covers at each s
  // beyond it, so the birth can be paced by what you see rather than by s itself
  function orbitCells(k, s, n, R) {
    const seen = new Set(); let x = 0.05, y = 0.07, sx = 0, sy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < 100 + n; i++) {
      const nx = s * (Math.sin(k[0] * y) + k[2] * Math.cos(k[0] * x)), ny = s * (Math.sin(k[1] * x) + k[3] * Math.cos(k[1] * y));
      x = nx + (Math.random() - 0.5) * 3e-4; y = ny + (Math.random() - 0.5) * 3e-4;
      if (i < 100) continue;
      sx += x; sy += y; sxx += x * x; syy += y * y;
      seen.add((((x / R + 1) * 32) | 0) * 128 + (((y / R + 1) * 32) | 0));
    }
    return { cells: seen.size, spread: Math.sqrt(Math.max(0, sxx / n - (sx / n) ** 2)) + Math.sqrt(Math.max(0, syy / n - (sy / n) ** 2)) };
  }
  function road(k) {
    const R = 1 + Math.max(Math.abs(k[2]), Math.abs(k[3])) + VET;
    let lo = 0, hi = 1;
    for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (orbitCells(k, m, 500, R).spread < 0.01) lo = m; else hi = m; }
    const K = 40, s = new Float32Array(K), cov = new Float32Array(K);
    for (let i = 0; i < K; i++) { s[i] = lo + (1 - lo) * (i / (K - 1)) ** 1.2; cov[i] = orbitCells(k, s[i], 2500, R).cells; }
    for (let i = 1; i < K; i++) cov[i] = Math.max(cov[i], cov[i - 1]);
    for (let i = 0; i < K; i++) cov[i] = (cov[i] - cov[0]) / Math.max(1, cov[K - 1] - cov[0]);
    return { on: lo, s, cov };
  }
  function along(rd, u) {                             // u in [0, 1] → s: travel to the onset, then grow by covered ground
    const A = 0.16, e = (q) => q * q * (3 - 2 * q);
    if (u <= 0) return 0;
    if (u < A) return rd.on * 0.985 * e(u / A);
    const c = Math.min(1, ((u - A) / (1 - A)) ** 1.35), { s, cov } = rd;
    let i = 1; while (i < s.length - 1 && cov[i] < c) i++;
    const f = cov[i] > cov[i - 1] ? (c - cov[i - 1]) / (cov[i] - cov[i - 1]) : 1;
    const s0 = i === 1 ? rd.on * 0.985 : s[i - 1];
    return Math.min(1, s0 + (s[i] - s0) * Math.min(1, Math.max(0, f)));
  }

  function center(k) {                                // middle of the attractor's bounding box at full size
    let x = 0.1, y = 0.1, x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (let i = 0; i < 20000; i++) {
      const nx = Math.sin(k[0] * y) + k[2] * Math.cos(k[0] * x), ny = Math.sin(k[1] * x) + k[3] * Math.cos(k[1] * y);
      x = nx; y = ny;
      if (i > 100) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    return [(x0 + x1) / 2, (y0 + y1) / 2];
  }

  // exposure: run one orbit, bin it into cells of g device px, and take a high percentile of
  // the cell counts as the density that should reach the top of the ramp
  function exposure(k, s, scalePx) {
    const g = 3, n = 24000, cell = g / scalePx, K = exposure.K || (exposure.K = new Float64Array(n));
    let x = 0.1, y = 0.13;
    for (let i = 0; i < 120 + n; i++) {
      const nx = s * (Math.sin(k[0] * y) + k[2] * Math.cos(k[0] * x)), ny = s * (Math.sin(k[1] * x) + k[3] * Math.cos(k[1] * y));
      x = nx + (Math.random() - 0.5) * 2e-4; y = ny + (Math.random() - 0.5) * 2e-4;
      if (i >= 120) K[i - 120] = Math.floor(x / cell) * 65536 + Math.floor(y / cell);
    }
    K.sort();                                         // equal cells sit together: count the runs (no hash map, no garbage)
    const C = exposure.C || (exposure.C = new Float64Array(n)); let m = 0, run = 1;
    for (let i = 1; i <= n; i++) { if (i < n && K[i] === K[i - 1]) run++; else { C[m++] = run; run = 1; } }
    const c = C.subarray(0, m).sort();
    const top = c[Math.min(m - 1, Math.floor(m * 0.995))];
    return MASS * top / n / (g * g);                  // density per device pixel at that percentile
  }

  // ---------- gl ----------
  const VS_STEP = `#version 300 es
    in vec2 p;
    uniform vec4 k; uniform float s; uniform vec2 o, sc; uniform uint seed;
    out vec2 q;
    void main() {
      uint h = uint(gl_VertexID) * 747796405u + seed * 2891336453u;
      h ^= h >> 16; h *= 2246822519u; h ^= h >> 13; h *= 3266489917u; h ^= h >> 16;
      vec2 r = vec2(float(h & 65535u), float(h >> 16)) / 65535.0 - 0.5;
      vec2 n = s * vec2(sin(k.x * p.y) + k.z * cos(k.x * p.x), sin(k.y * p.x) + k.w * cos(k.y * p.y));
      q = n + r * 3e-4;                                // a whisper of noise keeps the points apart when they all start at one
      gl_Position = vec4(o + q * sc, 0.0, 1.0);
      gl_PointSize = 1.0;
    }`;
  const FS_STEP = `#version 300 es
    precision highp float; uniform vec4 w; out vec4 c;
    void main() { c = w; }`;
  const VS_FULL = `#version 300 es
    void main() { vec2 v = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(v * 2.0 - 1.0, 0.0, 1.0); }`;
  const FS_FADE = `#version 300 es
    precision mediump float; out vec4 c; void main() { c = vec4(0.0); }`;
  const FS_TONE = `#version 300 es
    precision highp float;
    uniform sampler2D D; uniform vec4 ex, al; uniform vec3 bg, lo[4], mi[4], hi[4]; uniform vec2 px; uniform float lb;
    out vec4 o;
    vec3 ramp(float t, vec3 l, vec3 m, vec3 h) {
      t *= 3.0;
      return t < 1.0 ? mix(bg, l, t * t * (3.0 - 2.0 * t) * 0.6 + t * 0.4) : t < 2.0 ? mix(l, m, t - 1.0) : mix(m, h, min(t - 2.0, 1.0));
    }
    void main() {
      vec4 d = texelFetch(D, ivec2(gl_FragCoord.xy), 0);
      vec2 uv = gl_FragCoord.xy * px;                  // a faint halo from the blurred levels: makes the seed point and dense folds glow
      vec4 g = textureLod(D, uv, 2.0 + lb) * 0.6 + textureLod(D, uv, 4.0 + lb) * 0.4;
      vec3 col = bg, glow = vec3(0.0);
      for (int i = 0; i < 4; i++) {
        if (al[i] <= 0.0) continue;
        float t = log(1.0 + 24.0 * d[i] * ex[i]) / log(25.0);
        t = pow(clamp(t, 0.0, 1.0), 1.15) * 0.93 * al[i];
        col = max(col, ramp(t, lo[i], mi[i], hi[i]));
        float q = clamp(log(1.0 + 24.0 * g[i] * ex[i]) / log(25.0), 0.0, 1.0);
        glow += mi[i] * q * q * 0.3 * al[i];
      }
      col = 1.0 - (1.0 - col) * (1.0 - glow);
      uint h = uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u; h = (h ^ (h >> 13)) * 1103515245u; h ^= h >> 16;
      o = vec4(col + (float(h & 255u) / 255.0 - 0.5) / 255.0, 1.0);
    }`;

  function makeGL() {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: "high-performance" });
    if (!gl || !gl.getExtension("EXT_color_buffer_float")) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = (vs, fs, tf) => {
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      if (tf) gl.transformFeedbackVaryings(p, tf, gl.SEPARATE_ATTRIBS);
      gl.bindAttribLocation(p, 0, "p"); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, ""); u[name] = gl.getUniformLocation(p, name); }
      return { p, u };
    };
    try {
      const G = { c, gl, step: prog(VS_STEP, FS_STEP, ["q"]), fade: prog(VS_FULL, FS_FADE), tone: prog(VS_FULL, FS_TONE), tf: gl.createTransformFeedback(), empty: gl.createVertexArray() };
      // the density buffer: full float where it can be blended and filtered (half floats stop counting
      // once a pixel holds a couple of thousand hits, which is exactly what the seed point does), else half
      G.tex = gl.createTexture(); G.fb = gl.createFramebuffer();
      const full = gl.getExtension("EXT_float_blend") && gl.getExtension("OES_texture_float_linear");
      // one channel: there is one attractor at a time, and a single-channel buffer is a quarter of the
      // memory traffic for the fade, the points' blending, and the mipmaps (all of it, on a laptop gpu)
      for (const [fmt, type] of full ? [[gl.R32F, gl.FLOAT], [gl.R16F, gl.HALF_FLOAT]] : [[gl.R16F, gl.HALF_FLOAT]]) {
        gl.bindTexture(gl.TEXTURE_2D, G.tex); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, 4, 4, 0, gl.RED, type, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, G.tex, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) { G.fmt = fmt; G.type = type; break; }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return G.fmt ? G : null;
    } catch (e) { return null; }
  }

  const attractor = {
    accent: "#ff9e5e", bg: "#07060a",
    action: { label: () => "another", title: "grow a new attractor in place of the oldest one", run() { attractor.another(); } },
    // a new window size: the same attractors, re-placed; the density buffer refills within a second
    resize(x, w, h) {
      if (this.fb === undefined) return this.setup(x, w, h);
      if (this.fb) return (this.fb.resize || this.fb.setup).call(this.fb, x, w, h);
      const { t0, last } = this; this.setup(x, w, h); this.t0 = t0; this.last = last;
    },
    setup(x, w, h) {
      if (this.fb === undefined) { this.G = makeGL(); this.fb = this.G ? null : cpu; if (this.G) this.G.c.addEventListener("webglcontextlost", () => { this.fb = cpu; }); }
      if (this.fb) { this.action = undefined; return this.fb.setup(x, w, h); }
      this.x = x; this.w = w; this.h = h;
      const G = this.G, gl = G.gl, r = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (w * h)));   // at most ~3.6 M pixels: a retina laptop shades at about 1.6x
      this.r = r; this.W = Math.round(w * r); this.H = Math.round(h * r);
      G.c.width = this.W; G.c.height = this.H;
      gl.bindTexture(gl.TEXTURE_2D, G.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, G.fmt, this.W, this.H, 0, gl.RED, G.type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      // three on wide screens (two in the gutters, one low in the middle), two stacked on narrow ones
      // one attractor, large and dense: its body sits behind the panels and its wings reach into the gutters
      const small = Math.min(w, h) < 700;
      this.home = [{ x: 0.5, y: 0.53 }];
      this.N = small ? 600000 : 1400000;
      if (!this.Nact || this.Nact > this.N) this.Nact = this.N;   // the points actually stepped: see pace()
      this.R = w > h ? Math.max(h * 0.6, w * 0.47) : Math.min(w * 0.62, h * 0.4);   // on wide screens it spills past the panels
      if (!this.slots || this.slots.length !== this.home.length || this.slots[0].N !== this.N) {
        if (this.slots) for (const S of this.slots) S.bufs.forEach(b => gl.deleteBuffer(b));
        this.slots = this.home.map((hm, i) => this.makeSlot(i));
      }
      this.slots.forEach((S, i) => { S.hx = this.home[i].x; S.hy = this.home[i].y; if (S.L) this.place(S.L, S, S.L.fx, S.L.fy); });
      this.t0 = null; this.last = null; this.lean = [0, 0]; this.leanT = [0, 0];
    },
    makeSlot(i) {
      const gl = this.G.gl, S = { i, N: this.N, bufs: [], vaos: [], cur: 0, L: null, next: i * 3.2 };
      for (let j = 0; j < 2; j++) {
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, this.N * 8, gl.DYNAMIC_COPY);
        const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        S.bufs.push(b); S.vaos.push(v);
      }
      gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
      return S;
    },
    place(L, S, fx, fy) {                             // center in css px, scale in px per unit, kept on screen
      L.fx = fx; L.fy = fy;
      const ex = 1 + Math.abs(L.p[2]) + VET, ey = 1 + Math.abs(L.p[3]) + VET;
      L.sc = this.R * L.size / Math.max(ex, ey);
      const b = L.box || [0, 0];                        // the shape's own center, which is not the map's origin
      L.ox = fx * this.w - b[0] * L.sc; L.oy = fy * this.h - b[1] * L.sc;
    },
    spawn(t, S, fx, fy) {
      // the first one is always violet with orange highlights; "another" walks through the rest
      let k = this.count ? (this.count + (this.k0 || 0)) % RAMPS.length : 0; this.count = (this.count || 0) + 1;
      if (this.count === 2) this.k0 = (Math.random() * (RAMPS.length - 1)) | 0;
      const G = this.given; if (G) { k = G.k; this.given = null; }                 // one that came in a link
      const P = G ? G.p : pickParams(), L = { p: P, road: road(P), box: center(P), k, born: t, dying: null, ph: [Math.random() * 6.28, Math.random() * 6.28],
        om: [0.07 + Math.random() * 0.05, 0.05 + Math.random() * 0.05], size: 1, ex: 0, life: (G ? 100 : 40) + Math.random() * 20 };
      if (fx == null) { fx = S.hx; fy = S.hy; }          // "another" passes null: that once put the center at the top-left corner
      this.place(L, S, fx, fy);
      L.col = RAMPS[k].map(c => c.map(v => v / 255));
      S.L = L; S.fresh = true;
    },
    // a link to the newest one: its four numbers and its colors. the link keeps enough digits that it's the same shape
    share() { const L = !this.fb && this.slots && this.slots.map((S) => S.L).filter((q) => q && q.dying === null).pop(); return L ? L.p.map((v) => +v.toFixed(4)).join("_") + "_" + L.k : ""; },
    open(s) {
      const m = s.split("_").map(Number), p = m.slice(0, 4), k = m[4];
      if (m.length === 5 && s.length < 60 && p.every((v) => Math.abs(v) <= 2.5) && RAMPS[k] && chaotic(...p, 4000)) this.given = { p, k };
    },
    params(L, t) {                                    // the drift, plus the pointer's lean, at time t
      const age = t - L.born;
      const u = DRIFT * Math.sin(age * L.om[0] + L.ph[0]) + LEAN * this.lean[0], v = DRIFT * Math.sin(age * L.om[1] + L.ph[1]) + LEAN * this.lean[1];
      return shape(L.p, u, v);
    },
    progress(L, t) {                                  // 0 → 1 over the birth, back to 0 over the death
      const up = Math.min(1, Math.max(0, (t - L.born) / BIRTH));
      return L.dying === null ? up : Math.min(up, Math.max(0, 1 - (t - L.dying) / (L.dd || DEATH)));
    },
    scale(L, t) { return along(L.road, this.progress(L, t)); },
    another(fx, fy) {                                 // the oldest one folds back into its point; a new one grows there
      if (!this.slots || this.fb) return;
      let S = this.slots[0];
      if (fx !== undefined) S = this.slots.reduce((B, Q) => (Math.hypot(Q.hx - fx, Q.hy - fy) < Math.hypot(B.hx - fx, B.hy - fy) ? Q : B));
      else S = this.slots.reduce((B, Q) => (!Q.L ? Q : !B.L ? B : Q.L.born < B.L.born ? Q : B));
      // the shape is bigger than the screen, so it stays framed: a click only leans the new one a little towards it
      S.want = fx == null ? null : [S.hx + (fx - S.hx) * 0.12, S.hy + (fy - S.hy) * 0.12];
      const t = this.now || 0;
      if (S.L && S.L.dying === null) { S.L.dd = DEATH / 2.5; S.L.dying = t - S.L.dd * (1 - this.progress(S.L, t)); }  // fold quickly, from wherever it is now
      S.next = t;
    },
    bloom(px, py) { if (this.fb) return this.fb.bloom(px, py); this.another(px / this.w, py / this.h); },
    pointer(px, py) { if (!this.fb && this.w) this.leanT = [px / this.w * 2 - 1, py / this.h * 2 - 1]; },
    run(t, dt, draw) {
      const G = this.G, gl = G.gl;
      // lifecycles
      for (const S of this.slots) {
        const L = S.L;
        if (L && L.dying === null && t - L.born > L.life) L.dying = t;
        if (L && L.dying !== null && t - L.dying >= (L.dd || DEATH)) { S.L = null; S.next = Math.min(S.next, t + (L.dd ? 0.25 : 0.6)); }
        if (!S.L && t >= S.next) { const w = S.want; S.want = null; this.spawn(t, S, w && w[0], w && w[1]); S.next = Infinity; }
      }
      const k0 = Math.exp(-dt / TAU);
      gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.viewport(0, 0, this.W, this.H);
      gl.enable(gl.BLEND);
      if (draw) {                                       // fade what is there: dst *= k0
        gl.useProgram(G.fade.p); gl.bindVertexArray(G.empty);
        gl.blendColor(k0, k0, k0, k0); gl.blendFunc(gl.ZERO, gl.CONSTANT_COLOR);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else gl.enable(gl.RASTERIZER_DISCARD);
      gl.useProgram(G.step.p); gl.blendFunc(gl.ONE, gl.ONE);
      const U = G.step.u;
      this.seed = (this.seed + 1) >>> 0 || 1;
      gl.uniform1ui(U.seed, this.seed);
      for (const S of this.slots) {
        const L = S.L; if (!L) continue;
        if (S.fresh) {                                  // all points start at the origin: s = 0 puts them there anyway
          gl.bindBuffer(gl.ARRAY_BUFFER, S.bufs[S.cur]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.N * 2), gl.DYNAMIC_COPY); gl.bindBuffer(gl.ARRAY_BUFFER, null); S.fresh = false;
        }
        const k = this.params(L, t), s = this.scale(L, t);
        L.k4 = k; L.s = s;
        gl.uniform4f(U.k, k[0], k[1], k[2], k[3]); gl.uniform1f(U.s, s);
        gl.uniform2f(U.o, L.ox / this.w * 2 - 1, 1 - L.oy / this.h * 2); gl.uniform2f(U.sc, L.sc * 2 / this.w, -L.sc * 2 / this.h);
        const wt = (1 - k0) * MASS / this.Nact, m = [0, 0, 0, 0]; m[S.i] = wt;
        gl.uniform4f(U.w, m[0], m[1], m[2], m[3]);
        gl.bindVertexArray(S.vaos[S.cur]);
        gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, G.tf);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, S.bufs[1 - S.cur]);
        gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, this.Nact); gl.endTransformFeedback();
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
        S.cur = 1 - S.cur;
      }
      gl.bindVertexArray(null);
      gl.disable(gl.RASTERIZER_DISCARD); gl.disable(gl.BLEND);
    },
    expose(t, every) {                                // refresh each attractor's exposure from a short cpu orbit, eased in log space
      this.tick = (this.tick || 0) + 1;
      for (const S of this.slots) {
        const L = S.L; if (!L || !L.k4 || (every && (this.tick + S.i * 3) % every)) continue;
        const e = Math.log(exposure(L.k4, Math.max(L.s, 0.002), L.sc * this.r));
        L.ex = L.ex ? L.ex + (e - L.ex) * (every ? 0.5 : 1) : e;
      }
    },
    tone(t) {
      const G = this.G, gl = G.gl, T = G.tone, ex = [0, 0, 0, 0], al = [0, 0, 0, 0], lo = [], mi = [], hi = [];
      for (let i = 0; i < 4; i++) {
        const S = this.slots[i], L = S && S.L;
        if (L) {
          ex[i] = Math.exp(-L.ex);
          al[i] = Math.min(1, (t - L.born) / 1.2) * (L.dying === null ? 1 : Math.max(0, 1 - Math.max(0, (t - L.dying) / (L.dd || DEATH) - 0.8) / 0.2));
        }
        const c = L ? L.col : RAMPS[0].map(q => q.map(v => v / 255));
        lo.push(...c[0]); mi.push(...c[1]); hi.push(...c[2]);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H);
      gl.useProgram(T.p); gl.bindVertexArray(G.empty);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.tex); gl.generateMipmap(gl.TEXTURE_2D); gl.uniform1i(T.u.D, 0);
      gl.uniform2f(T.u.px, 1 / this.W, 1 / this.H); gl.uniform1f(T.u.lb, Math.log2(this.r));
      gl.uniform4fv(T.u.ex, ex); gl.uniform4fv(T.u.al, al); gl.uniform3f(T.u.bg, BG[0] / 255, BG[1] / 255, BG[2] / 255);
      gl.uniform3fv(T.u.lo, lo); gl.uniform3fv(T.u.mi, mi); gl.uniform3fv(T.u.hi, hi);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.x.drawImage(G.c, 0, 0, this.w, this.h);
    },
    frame(t) {
      if (this.fb) return this.fb.frame(t);
      if (this.t0 === null) this.t0 = t;
      const rel = t - this.t0, dt = this.last === null ? 1 / 30 : Math.min(0.1, Math.max(0.005, rel - this.last));
      this.last = rel; this.now = rel;
      this.pace(dt);
      const e = Math.min(1, dt / 1.6);                   // the pointer's lean eases in
      this.lean[0] += (this.leanT[0] - this.lean[0]) * e; this.lean[1] += (this.leanT[1] - this.lean[1]) * e;
      this.run(rel, dt, true);
      this.expose(rel, 6);
      this.tone(rel);
    },
    // the point budget follows the frame rate: a slow machine steps fewer points (each weighs more,
    // so the picture keeps its brightness and only gets a little grainier); a fast one gets them all
    pace(dt) {
      this.ft = this.ft ? this.ft + (dt - this.ft) * 0.1 : dt;
      this.paceAt = (this.paceAt || 0) + 1;
      if (this.paceAt < 20) return;                     // judge every 20 frames, on the smoothed frame time
      this.paceAt = 0;
      if (this.ft > 1 / 40) this.Nact = Math.max(200000, Math.round(this.Nact * 0.75));
      else if (this.ft < 1 / 55) this.Nact = Math.min(this.N, Math.round(this.Nact * 1.15));
    },
    still() {
      if (this.fb) return this.fb.still();
      // a settled frame: each slot fully grown, points run onto the attractor, then a long exposure
      const t = 1000;
      this.count = 0; this.slots.forEach((S) => { this.spawn(t - BIRTH - 5, S); });
      this.lean = [0, 0];
      for (let i = 0; i < 40; i++) this.run(t, 1 / 30, false);
      for (let i = 0; i < 24; i++) this.run(t, 1 / 30, true);
      this.expose(t, 0); this.tone(t);
      // frame() restarts its clock at 0, so move the still's times onto that clock: otherwise a page
      // opened in a background tab (still first, frames later) holds an attractor "born" at t = 984 forever
      for (const S of this.slots) if (S.L) { S.L.born -= t; if (S.L.dying !== null) S.L.dying -= t; }
    },
  };

  window.RLScenes.attractor = attractor;
  window.addEventListener("pointermove", (e) => {
    if (document.documentElement.dataset.bg === "attractor" && e.pointerType === "mouse") attractor.pointer(RLX(e), RLY(e));
  }, { passive: true });
})();
