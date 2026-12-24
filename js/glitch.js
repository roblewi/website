/*
 * glitch.js: the background effect for every page.
 *
 * Three GPU passes run on a small (~1/3 resolution) ping-pong buffer:
 *   1. datamosh: each 16px block either keeps the previous frame shifted by its
 *      own motion vector (a P-frame) or refreshes from the source image (an I-frame).
 *      Mouse and scroll movement inject extra motion, like a real codec smearing.
 *   2. pixel sort: an odd-even transposition sort along columns, one compare-and-
 *      swap step per pass, limited to bright intervals in some columns. Over many
 *      frames this becomes a real (not faked) pixel sort that melts downwards.
 *   3. display: thermal (ironbow palette, line tearing).
 * The "bg:" button cycles these plus the 2D scenes in scenes.js and js/scenes/
 * (flap is the default); the choice is kept in localStorage ("glitch-bg").
 * Keys: b / shift+b cycle it, m toggles motion. Thermal also draws a camera
 * readout on a 2D overlay; clicking the background changes its palette.
 *
 * Cost: three cheap full-screen passes on ~200k pixels, capped at 30 fps,
 * paused when the tab is hidden. prefers-reduced-motion renders one still frame.
 */
(function () {
  "use strict";

  const canvas = document.getElementById("glitch");
  if (!canvas) return;

  const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const storedPref = RLStore.get("glitch");
  let motionOn = storedPref ? storedPref === "on" : !reduceMotionQuery.matches;
  // WebGL looks map to a shader branch; the rest are 2D scenes from scenes.js
  // renamed scenes: carry old links, choices, and favorites over. globe became home, then earth; buffon became pi
  // (no b in a name, since typing b changes the background); queens and tour merged into squares
  const RENAMED = { globe: "earth", home: "earth", buffon: "pi", queens: "squares", tour: "squares" };
  // parked scenes: out of rotation and the picker (marked preview), still reachable by ?bg= link
  const PARKED = { anagram: "flap" };
  let askedBg = new URLSearchParams(location.search).get("bg");
  let askedAt = new URLSearchParams(location.search).get("at");   // which matrix, which attractor: the scene reads it (open) and writes it (share)
  try {
    const b0 = RLStore.get("glitch-bg"), to = RENAMED[b0] || (askedBg !== b0 && PARKED[b0]);
    if (to) RLStore.set("glitch-bg", to);
    const f = JSON.parse(RLStore.get("rl-fav") || "[]");
    if (Array.isArray(f) && f.some((n) => RENAMED[n] || PARKED[n])) RLStore.set("rl-fav", JSON.stringify([...new Set(f.map((n) => RENAMED[n] || PARKED[n] || n))]));
  } catch (e) {}
  if (RENAMED[askedBg]) askedBg = RENAMED[askedBg];   // ?bg=name: a shared link to one scene
  // the scene list: js/scenes/registry.js gives the order and how to load each one; scenes.js, flow.js,
  // and attractor.js are always here; anything else that registered itself goes on the end.
  // a preview scene is only reachable by its ?bg= link
  const GL = { thermal: { u: 0, sort: true } };
  const BUILTIN = ["flap", "thermal", "1-0", "galton", "attractor", "flow", "life"];
  const REG = {};
  (window.RLRegistry || []).forEach((r) => { REG[r.name] = r; });
  const shown = (n, preview) => !preview || askedBg === n;
  const MODES = [];
  (window.RLRegistry || []).forEach((r) => {
    const here = r.files || GL[r.name] || (window.RLScenes && window.RLScenes[r.name]);
    if (here && shown(r.name, r.preview)) MODES.push(r.name);
  });
  BUILTIN.forEach((n) => { if (!MODES.includes(n)) MODES.push(n); });
  if (window.RLScenes) for (const k in window.RLScenes) if (!MODES.includes(k) && shown(k, window.RLScenes[k].preview)) MODES.push(k);

  // loading on demand: a scene's files are fetched the first time it's wanted, in order, once each.
  // a failed fetch can be tried again later; whoever asked checks that the scene really arrived
  const fileP = {}, sceneP = {};
  const hasScene = (n) => !!(GL[n] || (window.RLScenes && window.RLScenes[n]));
  const ready = (n) => hasScene(n) || !(REG[n] && REG[n].files);
  function loadFile(src) {
    return fileP[src] || (fileP[src] = new Promise((ok, fail) => {
      const el = document.createElement("script"); el.src = src; el.async = false;
      el.onload = ok; el.onerror = () => { delete fileP[src]; el.remove(); fail(new Error("couldn't load " + src)); };
      document.body.appendChild(el);
    }));
  }
  function ensure(n) {
    if (ready(n)) return Promise.resolve(true);
    return sceneP[n] || (sceneP[n] = REG[n].files.reduce((p, src) => p.then(() => loadFile(src)), Promise.resolve())
      .then(() => hasScene(n), (e) => { console.warn("scene " + n + ":", e.message); return false; })
      .finally(() => { delete sceneP[n]; }));
  }
  const extrasDone = {};
  function extras(n) {               // files a scene can draw without (flap's typeset math), after the page has loaded
    const list = (window.RLRegistryExtras || {})[n];
    if (!list || extrasDone[n]) return;
    extrasDone[n] = true;
    const go = () => list.forEach((src) => loadFile(src).catch(() => { extrasDone[n] = false; }));
    if (document.readyState === "complete") go(); else window.addEventListener("load", go, { once: true });
  }
  window.RLEnsureScene = ensure;
  if (askedBg && MODES.includes(askedBg)) RLStore.set("glitch-bg", askedBg);
  let mode = Math.max(0, MODES.indexOf(RLStore.get("glitch-bg") || "flap"));
  const isGL = () => !!GL[MODES[mode]];

  // without WebGL only thermal is lost: the 2D scenes carry on. with neither, css shows a gradient
  let gl = null;
  try { gl = canvas.getContext("webgl", { antialias: false, depth: false, preserveDrawingBuffer: false, powerPreference: "low-power" }); } catch (e) { gl = null; }
  function dropGL() {
    gl = null;
    const i = MODES.indexOf("thermal"); if (i >= 0) { MODES.splice(i, 1); if (mode > i) mode--; else if (mode === i) mode = Math.max(0, MODES.indexOf("flap")); }
    delete GL.thermal;
    if (!window.RLScenes) document.documentElement.classList.add("no-webgl");
  }
  if (!gl) dropGL();
  if (!gl && !window.RLScenes) return;

  // ---------- shaders ----------
  const VERT = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const COMMON = `
    precision mediump float;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }`;

  const MOSH = COMMON + `
    uniform sampler2D uPrev, uSrc;
    uniform vec2 uRes, uMouse, uMouseVel;
    uniform float uTime, uKey, uScrollVel;
    void main(){
      vec2 block = floor(vUv * uRes / 16.0);
      float t = floor(uTime * 3.0);
      vec2 mv = (vec2(hash(block + t), hash(block * 1.7 + t + 3.1)) - 0.5) * 3.0 / uRes;
      // the occasional block slides hard, the way a dropped keyframe does
      mv *= 1.0 + 8.0 * step(0.93, hash(block + t * 0.37 + 11.0));
      vec2 d = (vUv - uMouse) * vec2(uRes.x / uRes.y, 1.0);
      mv += uMouseVel * exp(-dot(d, d) * 18.0) * 0.6;
      mv.y += uScrollVel * 0.004;
      vec4 prev = texture2D(uPrev, vUv - mv);
      vec4 src = texture2D(uSrc, vUv);
      float refresh = step(0.992 - uKey, hash(block + t * 1.3 + 9.0));
      gl_FragColor = mix(prev, src, max(refresh, 0.015));
    }`;

  const SORT = COMMON + `
    uniform sampler2D uState;
    uniform vec2 uRes;
    uniform float uParity, uThresh, uEpoch;
    void main(){
      vec2 px = floor(vUv * uRes);
      float colOn = step(0.55, hash(vec2(floor(px.x / 4.0), uEpoch)));
      float dir = mod(px.y + uParity, 2.0) < 0.5 ? 1.0 : -1.0;
      vec2 nUv = (px + vec2(0.0, dir) + 0.5) / uRes;
      vec4 me = texture2D(uState, vUv);
      vec4 other = texture2D(uState, nUv);
      float lm = lum(me.rgb), lo = lum(other.rgb);
      bool ok = colOn > 0.5 && nUv.y > 0.0 && nUv.y < 1.0 && lm > uThresh && lo > uThresh;
      vec4 outc = me;
      if (ok) {
        if (dir > 0.0) { if (lm > lo) outc = other; }
        else           { if (lm < lo) outc = other; }
      }
      gl_FragColor = outc;
    }`;

  const DISPLAY = COMMON + `
    uniform sampler2D uState;
    uniform vec2 uRes;
    uniform float uTime, uDim, uMode, uRow;
    uniform vec2 uRange;
    uniform sampler2D uMap;
    vec3 thermal(float t){ return texture2D(uMap,vec2(clamp(t,0.0,1.0),uRow)).rgb; }
    float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
    float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
    vec3 rgbAt(vec2 uv, float ca){
      return vec3(texture2D(uState, uv + vec2(ca, 0.0)).r, texture2D(uState, uv).g, texture2D(uState, uv - vec2(ca, 0.0)).b);
    }
    void main(){
      vec2 uv = vUv;
      float tick = floor(uTime * 7.0);
      vec3 col;
      if (uMode < 0.5) {
        // 0 thermal: ironbow palette and line tearing
        float row = floor(vUv.y * 70.0);
        float tear = step(0.975, hash(vec2(row, tick))) * (hash(vec2(row, tick + 1.0)) - 0.5) * 0.08;
        uv.x += tear;
        col = rgbAt(uv, 1.5 / uRes.x + abs(tear) * 0.2);
        float heat = (lum(col) - uRange.x) / (uRange.y - uRange.x);
        col = thermal(heat);
        col *= 0.88 + 0.12 * sin(gl_FragCoord.y * 3.14159);
      }
      col += (hash(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.06;
      vec2 v = vUv - 0.5;
      col *= 1.0 - dot(v, v) * 0.9;
      gl_FragColor = vec4(col * uDim, 1.0);
    }`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function program(fragSrc) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fragSrc));
    gl.bindAttribLocation(p, 0, "aPos");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i).name;
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  let progs;
  if (gl) try {
    progs = { mosh: program(MOSH), sort: program(SORT), display: program(DISPLAY) };
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  } catch (e) {
    console.warn("glitch: shader setup failed; thermal is off, the 2D scenes carry on", e);
    dropGL();
    if (!window.RLScenes) return;
  }

  function makeTex(w, h, source) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  }
  function makeTarget(w, h) {
    const tex = makeTex(w, h);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb };
  }

  // ---------- source image: drawn once per size, per page ----------
  const words = (document.body.dataset.glitch || "robert lewison").split("|");
  function drawSource(w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#050505"); g.addColorStop(0.6, "#2a2a2a"); g.addColorStop(1, "#5a5a5a");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 9; i++) {           // warm "bodies" for the thermal map
      const cx = rnd() * w, cy = rnd() * h, r = (0.1 + rnd() * 0.25) * Math.max(w, h);
      const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      rg.addColorStop(0, `rgba(255,255,255,${0.35 + rnd() * 0.4})`); rg.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = rg; x.fillRect(0, 0, w, h);
    }
    x.strokeStyle = "rgba(255,255,255,0.12)"; x.lineWidth = 1;
    for (let gx = 0; gx < w; gx += 12) { x.beginPath(); x.moveTo(gx + 0.5, 0); x.lineTo(gx + 0.5, h); x.stroke(); }
    x.textBaseline = "middle";
    words.forEach((word, i) => {
      const size = Math.round(h * (0.16 + rnd() * 0.14));
      x.font = `900 ${size}px "Arial Black", Impact, sans-serif`;
      x.fillStyle = `rgba(255,255,255,${0.55 + rnd() * 0.45})`;
      const y = h * (0.18 + (i / Math.max(words.length, 1)) * 0.75);
      x.fillText(word, w * (rnd() * 0.25 - 0.05), y);
    });
    x.font = `700 ${Math.round(h * 0.05)}px monospace`;
    x.fillStyle = "rgba(255,255,255,0.7)";
    for (let i = 0; i < 6; i++) x.fillText("ПОМЕХИ // СИГНАЛ // 0x" + Math.floor(rnd() * 1e6).toString(16), rnd() * w * 0.6, rnd() * h);
    return c;
  }

  // ---------- state ----------
  let W = 0, H = 0, srcTex, A, B, frame = 0, lastKey = 0;
  function setup() {
    if (!gl) return;
    const scale = window.innerWidth < 700 ? 0.5 : 0.34;
    W = Math.max(64, Math.min(640, Math.round(window.innerWidth * scale)));
    H = Math.max(64, Math.round(W * window.innerHeight / window.innerWidth));
    canvas.width = W; canvas.height = H;
    [srcTex, A && A.tex, B && B.tex].forEach((t) => t && gl.deleteTexture(t));
    [A && A.fb, B && B.fb].forEach((f) => f && gl.deleteFramebuffer(f));
    srcTex = makeTex(W, H, drawSource(W, H));
    A = makeTarget(W, H); B = makeTarget(W, H);
    frame = 0;
  }

  function pass(prog, target, binds) {
    gl.useProgram(prog.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    gl.viewport(0, 0, W, H);
    let unit = 0;
    for (const k in binds) {
      const v = binds[k], loc = prog.u[k];
      if (loc == null) continue;
      if (v && v.tex !== undefined) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex); gl.uniform1i(loc, unit++); }
      else if (Array.isArray(v)) gl.uniform2f(loc, v[0], v[1]);
      else gl.uniform1f(loc, v);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  const swap = () => { const t = A; A = B; B = t; };

  // ---------- input ----------
  const mouse = [0.5, 0.5], mouseVel = [0, 0];
  let scrollVel = 0, lastScroll = window.scrollY;
  window.addEventListener("pointermove", (e) => {
    const nx = e.clientX / window.innerWidth, ny = 1 - e.clientY / window.innerHeight;
    mouseVel[0] += (nx - mouse[0]) * 0.5; mouseVel[1] += (ny - mouse[1]) * 0.5;
    mouse[0] = nx; mouse[1] = ny;
  }, { passive: true });
  window.addEventListener("scroll", () => {
    scrollVel += (window.scrollY - lastScroll); lastScroll = window.scrollY;
  }, { passive: true });

  function step(time) {
    // a full keyframe only at the start; after that, every ~30 s about a quarter of the blocks
    // refresh at once, so the smear keeps building instead of snapping back to the clean image
    let key = 0;
    if (frame === 0) { key = 1; lastKey = time; }
    else if (time - lastKey > 30) { key = 0.25; lastKey = time; }
    pass(progs.mosh, B, { uPrev: A, uSrc: { tex: srcTex }, uRes: [W, H], uMouse: mouse, uMouseVel: mouseVel, uTime: time, uKey: key, uScrollVel: Math.max(-40, Math.min(40, scrollVel)) });
    swap();
    for (let i = 0; i < (GL[MODES[mode]] && GL[MODES[mode]].sort ? 2 : 0); i++) {
      pass(progs.sort, B, { uState: A, uRes: [W, H], uParity: (frame * 2 + i) % 2, uThresh: 0.28, uEpoch: Math.floor(time / 5) });
      swap();
    }
    mouseVel[0] *= 0.85; mouseVel[1] *= 0.85; scrollVel *= 0.8;
    frame++;
  }
  function display(time) {
    hud.updateRange();
    pass(progs.display, null, { uRange: hud.range, uState: A, uRes: [W, H], uTime: time, uDim: 0.62, uMode: (GL[MODES[mode]] || GL.thermal).u, uMap: paletteTex, uRow: (hud.pal + 0.5) / PALS.length });
    hud.draw(time);
  }

  // ---------- thermal hud: a camera readout over the image. click cycles the palette ----------
  /* Curl and Phase from cmocean. Gist Stern from Matplotlib (GIST).
The MIT License (MIT)

Copyright (c) 2015 Kristen M. Thyng

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
  */
  function imported(name) {
    const bytes = atob({
      curl: "FB1D/xUfRP8VIUX/FiNG/xYlR/8XJ0j/FylK/xgrS/8YLUz/GC9N/xkwTv8ZMk//GTRQ/xo2Uv8aOFP/GjpU/xs8Vf8bPVb/Gz9X/xtBWf8bQ1r/G0Vb/xxHXP8cSF3/HEpe/xxMYP8cTmH/G1Bi/xtSY/8bU2T/G1Vl/xtXZv8aWWf/Gltp/xpdav8ZX2v/GWBs/xhibf8XZG7/F2Zv/xZocP8VanH/FWxy/xRuc/8TcHP/EnF0/xJzdf8RdXb/EXd3/xB5d/8Qe3j/EH15/xF/ev8RgHr/EoJ7/xSEe/8Vhnz/F4h8/xqKff8ci33/H41+/yKPfv8lkX7/KZJ//yyUf/8wln//NJeA/ziZgP88moH/P5yB/0Sdgv9In4L/TKCD/1Cig/9Uo4T/WKWF/1ymhf9fqIb/Y6mH/2eqiP9rrIn/b62K/3OujP92sI3/erGO/36yj/+BtJH/hbWS/4i3lP+MuJb/j7mX/5K7mf+WvJv/mb2c/5y/nv+gwKD/o8Ki/6bDpP+pxKb/rcap/7DHq/+zya3/tsqv/7nMsf+8zbT/v8+2/8LQuf/F0rv/yNS+/8vVwP/O18P/0djF/9TayP/W3Mv/2d3N/9zf0P/f4dP/4uLW/+Xk2P/n5tv/6uje/+3p4f/w6+T/8+3n//Xv6v/48e3/+/Pw//318//99fP/+/Lw//rw7f/57en/+Ovm//fp4//25t//9eTc//Th2P/z39X/8tzS//Hazv/w18v/79XI/+7SxP/t0MH/7M2+/+zLu//ryLf/6sa0/+nDsf/pwa7/6L+r/+e8qP/nuqX/5rei/+W1n//lspz/5LCZ/+Otlv/jq5P/4qiR/+Gmjv/ho4v/4KCJ/9+ehv/fm4T/3pmC/92Wf//dlH3/3JF7/9uPef/bjHf/2op1/9mHc//YhXH/14Jw/9eAbv/WfW3/1Xtr/9R4av/Tdmn/0nNo/9FxZ//Qb2b/zmxl/81qZP/MaGT/y2Vj/8ljYv/IYWL/x15h/8VcYf/EWmH/wlhg/8FWYP+/U2D/vVFg/7xPYP+6TWD/uEtg/7dJX/+1R1//s0Vf/7FDX/+wQV//rj9f/6w9YP+qPGD/qDpg/6Y4YP+kNmD/ojRg/6AzYP+eMWD/nC9g/5otYP+XLGD/lSpg/5MpYP+RJ2D/jyZg/4wkYP+KI2D/iCFg/4UgX/+DH1//gR5f/34cX/98G17/eRpe/3cZXf90GV3/chhc/28XW/9tFlr/ahZZ/2cVWP9lFVf/YhRW/18UVf9dFFP/WhNS/1cTUP9VE0//UhJN/08SS/9NEkr/ShFI/0gRRv9FEET/QhBC/0AQQP89Dz3/Ow47/zgOOf82DTf/Mw01/w==",
      phase: "p3cM/6l2Dv+qdRD/rHQS/610FP+vcxb/sHIX/7JxGf+zcBv/tG8c/7ZuHv+3bR//uGwh/7pqI/+7aST/vGgm/71nJ/++Zin/wGUr/8FkLP/CYy7/w2Iv/8RhMf/FYDP/xl80/8ddNv/IXDj/yVs6/8paO//LWT3/zFg//81WQf/OVUP/z1RE/9BTRv/RUUj/0lBK/9NPTP/TTk7/1ExQ/9VLU//WSlX/1khX/9dHWf/YRVv/2ERe/9lDYP/aQWP/2kBl/9s+aP/bPWr/3Dtt/9w6cP/cOXL/3Td1/902eP/dNHv/3jN+/94xgf/eMIT/3i+H/94tiv/eLI3/3iuQ/94qk//eKZb/3iiZ/90nnP/dJqD/3Saj/9wlpv/cJan/2yWs/9slr//aJbL/2SW1/9gmuP/YJrv/1ye+/9Yowf/VKcP/1CrG/9Mryf/SLMv/0S3O/88v0P/OMNL/zTLU/8wz1//KNdn/yTbb/8c43P/GOt7/xDvg/8M94v/BP+P/wEHl/75C5v+8ROj/u0bp/7lH6v+3Sev/tUvs/7RN7f+yTu7/sFDv/65S8P+sU/D/qlXx/6hW8v+mWPL/pFry/6Jb8/+gXfP/nl7z/5xg8/+ZYfT/l2P0/5Vk9P+TZvP/kGfz/45p8/+MavP/iWvy/4dt8v+EbvL/gnDx/39x8P99cvD/enPv/3h17v91du3/c3fs/3B46/9teur/anvp/2h86P9lfeb/Yn7l/19/5P9dgOL/WoHh/1eC3/9Ug93/UoTc/0+F2v9Mhtj/SYfW/0eI1P9EidL/QonQ/z+Kzv89i8z/OovK/ziMyP81jcb/M43E/zGOwv8vjsD/LY++/yuPvP8qkLn/KJC3/yaQtf8lkbP/I5Gx/yKSr/8hkq3/IJKr/x+Tqf8ek6f/HZOl/xyTo/8blKH/GpSf/xmUnf8YlJz/F5Wa/xaVmP8WlZb/FZWU/xSWkv8TlpD/EpaO/xGWjP8Ql4r/D5eI/w+Xhv8Ol4T/DZeC/wyYgP8MmH3/C5h7/wuYef8LmHf/C5l0/wuZcv8MmXD/DZlt/w+Za/8QmWj/Eplm/xSZY/8WmWD/GZpd/xuaW/8emlj/IZpV/ySZUv8nmU//KplM/y2ZSf8xmUb/NJlC/ziYP/87mDz/P5g4/0OXNf9HlzL/SpYu/06WK/9SlSj/VpUl/1qUIv9dkyD/YZId/2SSG/9okRn/a5AX/26PFf9xjhP/dI0S/3eNEf95jBD/fIsP/3+KD/+BiQ7/g4gO/4aHDf+Ihw3/ioYN/4yFDf+OhA3/kYMN/5OCDf+VgQ3/l4AN/5h/Df+afg3/nH0N/558Df+gew3/onoN/6R5Df+meAz/p3cM/w==",
      gist_stern: "AAAA/xIBAv8kAgT/NgMG/0kECP9bBQr/bQYM/38HDv+SCBD/pAkS/7YKFP/JCxb/2wwY/+0NGv/+Dhz/+Q8e//QQIP/vESL/6hIk/+UTJv/gFCj/2xUq/9YWLP/RFy7/zBgw/8cZMv/CGjT/vRs2/7gcOP+0HTr/rx48/6ofPv+lIED/oCBB/5siRP+WI0b/kSRI/4wkSf+HJkz/gidO/30oUP94KFH/cypU/24rVv9pLFj/ZCxZ/18uXP9aL17/VTBg/1AwYf9LMmT/RjNm/0E0aP88NGn/NzZs/zI3bv8tOHD/KDhx/yM6dP8eO3b/GTx4/xQ8ef8PPnz/Cj9+/0BAgP9BQYL/QUGD/0NDhv9ERIj/RUWK/0ZGjP9HR47/SEiQ/0lJkv9JSZP/S0uW/0xMmP9NTZr/Tk6c/09Pnv9QUKD/UVGi/1FRo/9TU6b/VFSo/1VVqv9WVqz/V1eu/1hYsP9ZWbL/WVmz/1tbtv9cXLj/XV26/15evP9fX77/YGDA/2Fhwv9hYcP/Y2PG/2RkyP9lZcr/ZmbM/2dnzv9oaND/aWnS/2lp0/9ra9b/bGzY/21t2v9ubtz/b2/e/3Bw4P9xceL/cXHj/3Nz5v90dOj/dXXq/3Z27P93d+7/eHjw/3l58v95efP/e3v2/3x8+P99ffr/fn78/39//v+AgPz/gYH4/4KC9P+Dg/D/g4Pr/4SF5/+GhuP/h4ff/4iI2v+Jidb/iorS/4uLzv+MjMn/jY3F/46Owf+Pj73/kJC4/5GRtP+SkrD/k5Os/5OTp/+VlaP/lpaf/5eXmv+YmJb/mZmS/5qajv+bm4n/nJyF/52dgf+enn3/n594/6CgdP+hoXD/oqJs/6OjZ/+jo2P/paVf/6amW/+np1b/qKhS/6mpTv+qqkr/q6tF/6ysQf+trT3/rq45/6+vNP+wsDD/sbEs/7KyKP+zsyP/s7Mf/7W1G/+2thf/t7cS/7i4Dv+5uQr/uroG/7u7Af+8vAL/vb0F/76+Cf+/vw3/wMAR/8HBFf/Cwhj/w8Mc/8PDIP/ExST/xcYn/8fHK//IyC//yckz/8rKN//Lyzr/y8w+/83NQv/Ozkb/z89J/9DQTf/R0VH/0tJV/9PTWP/T01z/1dVg/9bWZP/X12j/2Nhr/9nZb//a2nP/29t3/9zcev/d3X7/3t6C/9/fhv/g4Ir/4eGN/+Likf/j45X/4+OZ/+XlnP/m5qD/5+ek/+joqP/p6av/6uqv/+vrs//s7Lf/7e27/+7uvv/v78L/8PDG//Hxyv/y8s3/8/PR//Pz1f/09dn/9fbd//f34P/4+OT/+fno//r67P/7++//+/zz//399//+/vv//////w==",
    }[name]);
    return t => [0,1,2].map(k => bytes.charCodeAt(4*Math.round(t*255)+k)/255);
  }
  // Thermal: one RGB sampler per palette, shared by WebGL, HUD and picker.
  const clamp = x => Math.min(1, Math.max(0, x));
  const smooth = (a,b,t) => { const x = clamp((t-a)/(b-a)); return x*x*(3-2*x); };
  const mix = (a,b,t) => a.map((v,i) => v+(b[i]-v)*t);
  const gray = v => [v,v,v];
  const rgb = hex => hex.match(/[0-9a-f]{2}/gi).map(pair => parseInt(pair,16)/255);
  function ramp(colors, mode = "linear") {
    const stops = colors.map(c => typeof c === "string" ? rgb(c) : c);
    if (mode === "cyclic") stops.push(stops[0]);
    return t => {
      if (mode === "discrete") return stops[Math.min(stops.length-1, Math.floor(t*stops.length))];
      const x = t*(stops.length-1), i = Math.min(stops.length-2, Math.floor(x));
      return mix(stops[i],stops[i+1],mode === "smooth" ? smooth(0,1,x-i) : x-i);
    };
  }
  const five = (...colors) => ramp(colors, "smooth");
  const palette = (name,accent,sample) => ({name,accent,sample});
  const PALS = [
    palette("ironbow","#ff8a3d",t => {
      let c = mix([.02,0,.08],[.32,0,.55],smooth(0,.25,t));
      c = mix(c,[.86,.06,.28],smooth(.2,.5,t));
      c = mix(c,[1,.55,.02],smooth(.45,.75,t));
      return mix(c,[1,.98,.78],smooth(.72,1,t));
    }),
    palette("arctic","#5fd8f0",t => {
      let c = mix([0,.02,.1],[0,.25,.55],smooth(0,.35,t));
      c = mix(c,[.2,.85,.95],smooth(.3,.7,t));
      return mix(c,[1,.92,.6],smooth(.7,1,t));
    }),
    palette("white hot","#e8e8e8",t => gray(t**1.15)),
    palette("rainbow hc","#9cff6a",t => [3,2,1].map(n => clamp(1.5-Math.abs(t*4-n))*smooth(0,.15,t))),
    palette("lava","#ff6a3d",five([0,.02,.05],[0,.28,.42],[.45,.1,.45],[.95,.35,.12],[1,.95,.6])),
    palette("glowbow","#ffb23d",five(gray(0),[.45,0,0],[.95,.3,0],[1,.8,.15],[1,1,.95])),
    palette("black hot","#cfcfcf",t => gray((1-t)**1.15)),
    palette("sepia","#d9b48a",five([.05,.03,.01],[.28,.17,.08],[.55,.38,.2],[.8,.65,.45],[1,.94,.82])),
    palette("carolina","#7bafd4",five([.02,.04,.09],[.07,.16,.29],[.25,.45,.65],[.48,.69,.83],gray(1))),
    palette("aurora","#3fe0a8",five([.01,.03,.02],[.04,.24,.18],[.12,.75,.56],[.48,.31,.84],[.95,.85,1])),
    palette("phosphor","#6cff7a",t => mix([0,.03,0],[.25,1,.35],t**1.2).map((v,i) => v+[.6,.4,.6][i]*smooth(.85,1,t))),
    palette("cubehelix","#c99be0",t => {
      const a=2*Math.PI*(7/6-1.5*t), m=t*(1-t)/2, c=Math.cos(a), s=Math.sin(a);
      return [t+m*(-.14861*c+1.78277*s),t+m*(-.29227*c-.90649*s),t+m*1.97294*c];
    }),
    palette("porcelain","#ff8570",ramp(["040f33","0c39bc","fff5df","ff4221","420010"])),
    palette("toxic","#caff30",ramp(["030503","273000","b2ef00","fff000","fffec8"])),
    palette("cga","#55ffff",ramp(["000000","55ffff","ff55ff","ffffff"],"discrete")),
    palette("negative","#ffac93",ramp(["ffefbb","ff986b","c52651","530831","040006"])),
    palette("curl","#87e3ca",imported("curl")),
    palette("petroleum","#ff76c8",ramp(["060612","007782","f0279e","92ff46","051023"])),
    palette("gist stern","#f6de71",imported("gist_stern")),
    palette("phase","#e798ff",imported("phase")),
  ];

  // palettes people make (js/palette.js): five stops, cold to hot, mixed in oklab so equal steps of t
  // look like equal steps of color. kept in localStorage ("thermal-mine"), or arriving in a link:
  // ?bg=thermal&palette=hex-hex-hex-hex-hex&pn=name&pby=who
  const lin = v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  const unlin = v => v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  function oklab(c) {
    const [r, g, b] = c.map(lin);
    const l = Math.cbrt(0.4122214708*r + 0.5363325363*g + 0.0514459929*b), m = Math.cbrt(0.2119034982*r + 0.6806995451*g + 0.1073969566*b), q = Math.cbrt(0.0883024619*r + 0.2817188376*g + 0.6299787005*b);
    return [0.2104542553*l + 0.7936177850*m - 0.0040720468*q, 1.9779984951*l - 2.4285922050*m + 0.4505937099*q, 0.0259040371*l + 0.7827717662*m - 0.8086757660*q];
  }
  function unlab([L, A, B]) {
    const l = (L + 0.3963377774*A + 0.2158037573*B) ** 3, m = (L - 0.1055613458*A - 0.0638541728*B) ** 3, q = (L - 0.0894841775*A - 1.2914855480*B) ** 3;
    return [4.0767416621*l - 3.3077115913*m + 0.2309699292*q, -1.2684380046*l + 2.6097574011*m - 0.3413193965*q, -0.0041960863*l - 0.7034186147*m + 1.7076147010*q].map(v => clamp(unlin(clamp(v))));
  }
  function labRamp(hexes) {
    const L = hexes.map(h => oklab(rgb(h)));
    return t => { const x = clamp(t)*(L.length-1), i = Math.min(L.length-2, Math.floor(x)); return unlab(mix(L[i], L[i+1], x-i)); };
  }
  const HEX5 = /^([0-9a-f]{6}-){4}[0-9a-f]{6}$/;
  const tidy = (v, n) => String(v || "").toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N} '.-]+/gu, "").replace(/\s+/g, " ").trim().slice(0, n);
  function made(m) {                                  // {name, by, c: [5 hex]} → a palette, or null
    if (!m || !Array.isArray(m.c) || !HEX5.test(m.c.join("-"))) return null;
    const name = tidy(m.name, 24) || "untitled", by = tidy(m.by, 24);
    const p = palette(by ? `${name} · ${by}` : name, "#" + m.c[3], labRamp(m.c));
    p.made = { name, by, c: m.c.slice() };
    return p;
  }
  let mine = [];
  try { mine = JSON.parse(RLStore.get("thermal-mine") || "[]").map(made).filter(Boolean).slice(0, 12); } catch (e) { mine = []; }
  PALS.push(...mine);
  const linked = (() => {
    const q = new URLSearchParams(location.search), c = (q.get("palette") || "").toLowerCase();
    return HEX5.test(c) ? made({ name: q.get("pn"), by: q.get("pby"), c: c.split("-") }) : null;
  })();
  if (linked && !PALS.some(p => p.name === linked.name && p.made && p.made.c.join() === linked.made.c.join())) PALS.push(linked);

  // Keep v44 preferences meaningful after deletions. New choices use stable names.
  const oldNames = ["ironbow","arctic","white hot","rainbow hc","lava","glowbow","black hot","sepia",
    "ironbow","carolina","aurora","rainbow hc","white hot","phosphor","cubehelix"];
  const saved = (linked && linked.name) || RLStore.get("thermal-pal-name") || oldNames[Number(RLStore.get("thermal-pal"))];
  let table = new Uint8Array(0);
  function stripOf(p) {
    p.strip = p.strip || document.createElement("canvas");
    p.strip.width = 256; p.strip.height = 1;
    const ctx = p.strip.getContext("2d"), line = ctx.createImageData(256,1);
    for (let i=0;i<256;i++) {
      const color = p.sample(i/255).map(v => Math.round(255*clamp(v)));
      line.data.set([...color,255],4*i);
    }
    ctx.putImageData(line,0,0);
    return line.data;
  }
  function upload() {                                 // every palette is one row of the lookup texture
    table = new Uint8Array(256*4*PALS.length);
    PALS.forEach((p,row) => table.set(stripOf(p),row*1024));
    if (gl && paletteTex) { gl.bindTexture(gl.TEXTURE_2D,paletteTex.tex); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,PALS.length,0,gl.RGBA,gl.UNSIGNED_BYTE,table); }
  }
  const paletteTex = gl ? { tex: makeTex(256,PALS.length) } : null;
  upload();

  const hud = {
    pal: Math.max(0,PALS.findIndex(p => p.name === saved)), px: null, lo: null, hi: null, at: 0,
    cv: null, cx: null,
    ensure() {
      if (this.cv) return;
      this.cv = document.createElement("canvas"); this.cv.id = "hud"; this.cv.setAttribute("aria-hidden", "true");
      canvas.after(this.cv); this.cx = this.cv.getContext("2d"); this.size();
    },
    size() {
      if (!this.cv) return;
      const r = Math.min(window.devicePixelRatio || 1, 2);
      this.cv.width = Math.round(window.innerWidth * r); this.cv.height = Math.round(window.innerHeight * r);
      this.cx.setTransform(r, 0, 0, r, 0, 0); this.px = null;
    },
    show(on) { if (on) this.ensure(); if (this.cv) this.cv.style.display = on ? "" : "none"; },
    bins: new Uint32Array(256),
    range: [0, 1],
    target: [0, 1],
    lastFrame: -1,
    updateRange() {
      if (frame === this.lastFrame && this.px) return;
      this.lastFrame = frame;
      if (!this.px || frame % 8 === 1) this.sample();
      // Ease between measurements without changing the underlying temperature.
      for (let i = 0; i < 2; i++) this.range[i] += (this.target[i] - this.range[i]) * 0.12;
    },
    sample() {                                   // read the state buffer: hottest, coldest, and under the pointer
      if (!this.px || this.px.length !== W * H * 4) this.px = new Uint8Array(W * H * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, A.fb); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, this.px);
      const first = !this.lo;
      const bins = this.bins.fill(0);
      let lo = 1e9, hi = -1, li = 0, hiI = 0; const p = this.px;
      for (let i = 0; i < W * H; i += 3) {
        const v = p[i * 4] * 0.299 + p[i * 4 + 1] * 0.587 + p[i * 4 + 2] * 0.114;
        bins[Math.round(v)]++;
        if (v < lo) { lo = v; li = i; } if (v > hi) { hi = v; hiI = i; }
      }
      // Trim one percent from either tail using the existing HUD sample.
      const tail = Math.ceil(Math.ceil(W * H / 3) * 0.01);
      let low = 0, high = 255;
      for (let n = 0; low < 255 && (n += bins[low]) < tail; low++) {}
      for (let n = 0; high > 0 && (n += bins[high]) < tail; high--) {}
      // Limit gain in flat frames so tiny differences don't fill the scale.
      const span = Math.max(0.15, (high - low) / 255);
      this.target[0] = Math.max(0, Math.min(1 - span, (low + high) / 510 - span / 2));
      this.target[1] = this.target[0] + span;
      if (first) this.range = this.target.slice();
      const at = (i) => ({ x: (i % W) / W, y: 1 - Math.floor(i / W) / H });
      this.lo = { ...at(li), v: lo / 255 }; this.hi = { ...at(hiI), v: hi / 255 };
      const mx = Math.min(W - 1, Math.max(0, (mouse[0] * W) | 0)), my = Math.min(H - 1, Math.max(0, (mouse[1] * H) | 0)), j = (my * W + mx) * 4;
      this.at = (p[j] * 0.299 + p[j + 1] * 0.587 + p[j + 2] * 0.114) / 255;
    },
    draw(time) {
      if (!this.cv || MODES[mode] !== "thermal") return;
      const x = this.cx, w = window.innerWidth, h = window.innerHeight, c = PALS[this.pal].accent;
      const temp = (v) => (17 + v * 22).toFixed(1) + " °c";
      x.clearRect(0, 0, w, h);
      x.strokeStyle = c; x.fillStyle = c; x.lineWidth = 1; x.font = `12px ${'ui-monospace, "Cascadia Mono", Consolas, monospace'}`;
      // the reticle follows the pointer
      const rx = mouse[0] * w, ry = (1 - mouse[1]) * h, R = 18;
      x.globalAlpha = 0.9; x.beginPath();
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { x.moveTo(rx + dx * 6, ry + dy * 6); x.lineTo(rx + dx * R, ry + dy * R); }
      x.stroke(); x.strokeRect(rx - 2, ry - 2, 4, 4);
      x.textAlign = "left"; x.fillText(temp(this.at), rx + R + 6, ry - 6);
      // hottest and coldest spots
      for (const [P, lab] of [[this.hi, "max"], [this.lo, "min"]]) {
        if (!P) continue;
        const px = P.x * w, py = P.y * h; x.globalAlpha = 0.75;
        x.beginPath(); x.moveTo(px, py - 7); x.lineTo(px + 6, py + 4); x.lineTo(px - 6, py + 4); x.closePath(); x.stroke();
        x.fillText(`${lab} ${temp(P.v)}`, px + 10, py + 4);
      }
      // the scale bar, in the right gutter
      const bx = w - Math.max(28, w * 0.03), by = h * 0.25, bh = h * 0.5;
      x.save(); x.globalAlpha = 0.85; x.translate(bx,by+bh); x.rotate(-Math.PI/2);
      x.imageSmoothingEnabled = false;
      x.drawImage(PALS[this.pal].strip,0,0,bh,8); x.restore();
      x.globalAlpha = 0.85; x.strokeRect(bx-0.5,by-0.5,9,bh+1);
      x.fillStyle = c; x.textAlign = "right";
      x.fillText(temp(this.range[1]), bx - 6, by + 4); x.fillText(temp(this.range[0]), bx - 6, by + bh + 4);
      x.save(); x.translate(bx + 22, by + bh / 2); x.rotate(Math.PI / 2); x.textAlign = "center"; x.fillText(PALS[this.pal].name, 0, 0); x.restore();
      // a timestamp, as on a camera
      x.textAlign = "left"; x.globalAlpha = 0.6;
      x.fillText(`ir · ${new Date().toTimeString().slice(0, 8)} · emissivity ε 0.95`, Math.max(14, w * 0.02), h - 14);
      x.globalAlpha = 1;
    },
  };
  const palButton = document.createElement("button");
  palButton.type = "button"; palButton.id = "thermal-toggle";
  palButton.setAttribute("aria-haspopup","dialog");
  palButton.setAttribute("aria-controls","thermal-menu");
  palButton.setAttribute("aria-expanded","false");
  const menu = document.createElement("dialog");
  menu.id = "thermal-menu";
  menu.setAttribute("aria-label","Thermal palettes");
  menu.innerHTML = '<div class="tm-head">thermal / palettes<button type="button" aria-label="Close palettes">close ×</button></div><div class="tm-grid"></div><div class="tm-make"><button type="button" class="tm-new">make your own</button></div>';
  const grid = menu.querySelector(".tm-grid");
  const style = document.createElement("style");
  style.textContent = `
    #thermal-toggle,#thermal-menu,#thermal-menu button {font:13px var(--mono,monospace);color:#f2efe6;background:#0d0c11;border:1px solid #59555b;cursor:pointer}
    #thermal-toggle {position:fixed;right:max(14px,3vw);bottom:max(46px,env(safe-area-inset-bottom));z-index:5;padding:9px 12px;display:flex;gap:9px;align-items:center}
    #thermal-toggle canvas {width:34px;height:10px}
    html:not([data-bg="thermal"]) #thermal-toggle {display:none}
    #thermal-menu {cursor:default;padding:14px;width:min(440px,94vw);max-height:88vh;max-height:88dvh;overflow:auto;overscroll-behavior:contain;margin:auto}
    #thermal-menu::backdrop {background:#05040a70}
    #thermal-menu .tm-head {display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;color:var(--hot)}
    #thermal-menu .tm-grid {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
    #thermal-menu button {padding:8px;text-align:left;border-color:#39363e}
    #thermal-menu canvas {display:block;width:100%;height:9px;margin-top:6px;image-rendering:pixelated}
    #thermal-menu button[aria-pressed=true] {border-color:var(--hot);background:#242229}
    #thermal-menu button[aria-pressed=true]::before {content:"✓ ";color:var(--hot)}
    #thermal-menu .tm-make {margin-top:10px}
    #thermal-menu [hidden] {display:none}
    #thermal-menu .tm-new {width:100%;text-align:center;border-style:dashed}
    #thermal-menu button:hover,#thermal-toggle:hover {border-color:#fff}
    #thermal-menu button:focus-visible,#thermal-toggle:focus-visible {outline:2px solid #fff;outline-offset:1px}
    @media print {#thermal-menu,#thermal-toggle {display:none!important}}
  `;
  document.head.append(style);
  document.body.append(palButton,menu);
  const chip = document.createElement("canvas");
  chip.width = 256; chip.height = 1;
  palButton.append(chip,"palettes");
  function syncPalette() {
    const p = PALS[hud.pal];
    palButton.setAttribute("aria-label","Choose palette, current: "+p.name);
    chip.getContext("2d").drawImage(p.strip,0,0);
    Array.from(grid.children).forEach((b,i) => b.setAttribute("aria-pressed",String(i===hud.pal)));
  }
  function selectPalette(i) {
    hud.pal = i;
    RLStore.set("thermal-pal-name",PALS[i].name);
    ACCENT.thermal = PALS[i].accent;
    syncPalette(); syncBg();
    if (!raf) display(4.2);
  }
  function addButton(p,i) {
    const b = document.createElement("button");
    b.type = "button"; b.append(p.name,p.strip);
    b.onclick = () => { selectPalette(i); menu.close(); };
    grid.appendChild(b);
  }
  PALS.forEach(addButton);
  syncPalette();
  // the palette maker lives in js/palette.js, fetched the first time it's opened
  let maker = null;
  menu.querySelector(".tm-new").onclick = () => {
    if (window.RLPaletteMaker) return window.RLPaletteMaker.open(menu);
    if (maker) return;
    maker = document.createElement("script"); maker.src = "/js/palette.js?v=1";
    maker.onload = () => window.RLPaletteMaker && window.RLPaletteMaker.open(menu);
    maker.onerror = () => { maker.remove(); maker = null; };
    document.head.appendChild(maker);
  };
  // palettes other visitors published (the home-cities worker's /palettes): fetched the first time the
  // menu opens, listed after your own. publishing posts there too; if it can't be reached, a palette
  // still works here and in its link
  const PAL_API = window.RL_PAL_API || "https://home-cities.robertlewison.workers.dev";
  let shared = null;
  function fetchShared() {
    if (shared || !PAL_API) return;
    shared = fetch(PAL_API + "/palettes").then(r => r.ok ? r.json() : []).then(L => {
      const have = new Set(PALS.filter(p => p.made).map(p => p.made.c.join()));
      const add = (Array.isArray(L) ? L : []).map(made).filter(p => p && !have.has(p.made.c.join()));
      if (!add.length) return;
      if (trial >= 0) { PALS.splice(trial,1); trial = -1; }
      add.forEach(p => { p.shared = true; PALS.push(p); });
      upload(); grid.textContent = ""; PALS.forEach(addButton); syncPalette();
    }).catch(() => {});
  }
  // for the maker: try a palette on the camera without keeping it, or keep one
  let trial = -1;
  window.RLThermal = {
    lab: oklab, ramp: labRamp, names: () => PALS.map(p => p.name),
    preview(m) {                                     // m: {name, by, c}; shown, not saved, not in the menu
      const p = made(m); if (!p) return false;
      if (trial < 0) { trial = PALS.length; PALS.push(p); } else PALS[trial] = p;
      upload(); hud.pal = trial; ACCENT.thermal = p.accent; syncPalette(); syncBg();
      if (MODES[mode] !== "thermal") window.RLSetBg("thermal");
      if (!raf) display(4.2);
      return true;
    },
    keep(m) {                                        // saved in this browser and added to the menu
      const p = made(m); if (!p) return -1;
      if (trial >= 0) { PALS.splice(trial,1); trial = -1; }
      let i = PALS.findIndex(q => q.name === p.name && q.made);   // the same name and maker: a new version
      if (i >= 0) PALS[i] = p; else { i = PALS.length; PALS.push(p); }
      upload(); grid.textContent = ""; PALS.forEach(addButton);
      if (PAL_API && !p.shared) fetch(PAL_API + "/palettes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p.made) }).catch(() => {});
      const list = PALS.filter(q => q.made && !q.shared && q !== linked).map(q => q.made).slice(-12);
      RLStore.set("thermal-mine", JSON.stringify(list));
      selectPalette(i);
      return i;
    },
    link(m) {
      const q = new URLSearchParams({ bg: "thermal", palette: m.c.join("-") });
      if (tidy(m.name, 24)) q.set("pn", tidy(m.name, 24)); if (tidy(m.by, 24)) q.set("pby", tidy(m.by, 24));
      return location.origin + "/?" + q.toString();
    },
  };
  palButton.onclick = () => {
    fetchShared();
    palButton.setAttribute("aria-expanded","true");
    menu.showModal();
    grid.children[hud.pal].focus();
  };
  menu.onclose = () => palButton.setAttribute("aria-expanded","false");
  menu.querySelector("button").onclick = () => menu.close();
  menu.onclick = e => {
    if (e.target !== menu) return;
    const r = menu.getBoundingClientRect();
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) menu.close();
  };
  menu.addEventListener("keydown",e => e.stopPropagation());
  window.addEventListener("pointerdown",e => {
    if (menu.open || MODES[mode] !== "thermal" || e.target.closest("a,button,input,textarea,select,label,.panel,header,.scene-ctl")) return;
    selectPalette((hud.pal+1)%PALS.length);
  });

  // a drag that starts on the background turns or paints a scene; it must never select page text on
  // its way past the header or a panel, which also makes the drag stutter. so a press on the background
  // doesn't start a selection, and nothing is selectable until the button comes up
  const FG = "a,button,input,textarea,select,label,[contenteditable],.panel,header,.scene-ctl,#scene-act,.toast,#picker,#explore-pill,#type-box";
  const html = document.documentElement, endDrag = () => html.classList.remove("dragging");
  window.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || !e.target.closest || e.target.closest(FG)) return;
    e.preventDefault();                                          // no selection starts here
    const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur();   // still drop focus, as a click would
    const sel = window.getSelection && window.getSelection(); if (sel && !sel.isCollapsed) sel.removeAllRanges();
    html.classList.add("dragging");
  }, true);
  ["mouseup", "blur", "dragend"].forEach((t) => window.addEventListener(t, endDrag, true));

  // ---------- loop ----------
  let raf = 0, last = 0, t0 = performance.now();
  function loop(now) {
    raf = requestAnimationFrame(loop);
    // 30 fps cap. the slack matters: two refreshes apart is a hair under 33.3 ms, and without it a
    // 60 Hz screen skipped every third frame (33, 50, 33, 50 ms) and a 120 Hz one ran 33, 42, 33, 42
    if (now - last < 1000 / 30 - 4) return;
    last = now;
    const time = (now - t0) / 1000;
    if (isGL()) { step(time); display(time); } else scene().frame(time);
    if (window.RLFrame) window.RLFrame(isGL() ? canvas : sc);   // the shutter (js/shutter.js), while it's open
  }
  function still() {                                            // one glitched still frame
    cancelAnimationFrame(raf); raf = 0;
    if (!isGL()) { scene().still(); return; }
    for (let i = 0; i < 90; i++) step(1 + i / 30);
    display(4.2);
  }
  // a gl canvas is only readable in the frame that drew it, so a paused camera is drawn again first
  window.RLStill = () => { if (isGL()) still(); if (window.RLFrame) window.RLFrame(isGL() ? canvas : sc); };
  function start() {
    // a still frame's pending second draw (RLLater) would land on the running scene: drop it
    if (motionOn && !document.hidden) { if (!raf) { if (window.RLCancelLater) window.RLCancelLater(); raf = requestAnimationFrame(loop); } }
    else still();
  }

  // ---------- 2D scene canvas ----------
  const sc = document.createElement("canvas");
  sc.id = "scene"; sc.setAttribute("aria-hidden", "true");
  canvas.after(sc);
  const sx = sc.getContext("2d");
  const IDLE = { setup() {}, frame() {}, still() {} };   // stands in while a scene's files load
  const scene = () => (window.RLScenes && window.RLScenes[MODES[mode]]) || IDLE;
  function setupScene() {
    const showGL = isGL() || !window.RLScenes;
    if (!window.RLScenes && !isGL()) mode = MODES.indexOf("thermal");
    const want = MODES[mode];
    if (!showGL && !ready(want)) {
      // not here yet: fetch it, then carry on if it's still the one wanted (switching fast skips stale ones)
      ensure(want).then((ok) => {
        if (MODES[mode] !== want) return;
        if (!ok) { mode = Math.max(0, MODES.indexOf("flap")); RLStore.set("glitch-bg", MODES[mode]); }
        frame = 0; setupScene(); syncBg(); if (!raf) still();
        if (window.RLPicker) window.RLPicker.sync();
      });
      return;
    }
    extras(want);
    document.documentElement.dataset.bg = MODES[mode];   // css keys off this (life skips the vibrance boost)
    canvas.style.display = showGL ? "" : "none";
    if (!showGL && menu.open) menu.close();
    hud.show(MODES[mode] === "thermal" && showGL);
    sc.style.display = showGL ? "none" : "";
    lay = { w: window.innerWidth / uiScale(), iw: window.innerWidth, ih: window.innerHeight };
    if (showGL) return;
    // on big screens the root font grows (css), and scenes scale with it: they lay out on a
    // logical canvas of innerWidth / k, drawn k times larger, so text and controls keep pace
    const r = Math.min(window.devicePixelRatio || 1, 2), k = window.RLK = uiScale();
    sc.width = Math.round(window.innerWidth * r); sc.height = Math.round(window.innerHeight * r);
    sx.setTransform(r * k, 0, 0, r * k, 0, 0);
    if (askedAt && MODES[mode] === askedBg && scene().open) { scene().open(askedAt); askedAt = null; }
    scene().setup(sx, window.innerWidth / k, window.innerHeight / k);
  }
  // the size the current scene was laid out at; a zoom only changes how big it's drawn
  let lay = null;
  // after a resize: a scene with .resize(x, w, h) re-lays out its geometry and keeps going;
  // anything else starts over at the new size
  function resizeScene() {
    const s = scene();
    if (isGL() || !window.RLScenes || !s.resize) { setupScene(); return; }
    const r = Math.min(window.devicePixelRatio || 1, 2), k = window.RLK = uiScale();
    sc.width = Math.round(window.innerWidth * r); sc.height = Math.round(window.innerHeight * r);
    sx.setTransform(r * k, 0, 0, r * k, 0, 0);
    s.resize(sx, window.innerWidth / k, window.innerHeight / k);
    lay = { w: window.innerWidth / k, iw: window.innerWidth, ih: window.innerHeight };
  }
  function uiScale() { return Math.max(1, (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16); }
  window.RLK = uiScale();
  // explore mode: scenes that keep their key content in the side gutters lay out for the whole screen
  window.RLRelayout = () => { if (isGL()) return; frame = 0; resizeScene(); if (!raf) still(); };

  setup(); setupScene(); start();

  // browser zoom (ctrl +/-) fires resize with the window's shape unchanged, and a phone's toolbars
  // sliding away change only the height (the canvases are 100lvh, so they don't move). neither
  // needs the background to start over: keep both canvases as they are and only remap the pointer
  function onResize() {
    hud.size();
    const iw = window.innerWidth, ih = window.innerHeight;
    if (lay) {
      const zoom = iw !== lay.iw && Math.abs(iw / ih - lay.iw / lay.ih) < 0.01 * (lay.iw / lay.ih);
      const bars = iw === lay.iw && coarse.matches;
      if (zoom || bars || (iw === lay.iw && ih === lay.ih)) { window.RLK = iw / lay.w; return; }
    }
    setup(); resizeScene(); if (!motionOn) still();
  }
  const coarse = window.matchMedia("(pointer: coarse)");
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(onResize, 200);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (motionOn) start();
  });
  reduceMotionQuery.addEventListener("change", (e) => {
    if (RLStore.get("glitch")) return;
    motionOn = !e.matches; syncToggle(); start();
  });

  // ---------- motion toggle ----------
  const toggle = document.getElementById("motion-toggle");
  function syncToggle() {
    if (!toggle) return;
    toggle.setAttribute("aria-pressed", String(motionOn));
    toggle.innerHTML = "motion<span class=\"sw\">: " + (motionOn ? "on" : "off") + "</span>";
    document.documentElement.classList.toggle("still", !motionOn);
  }
  if (toggle) toggle.addEventListener("click", () => {
    motionOn = !motionOn;
    RLStore.set("glitch", motionOn ? "on" : "off");
    syncToggle(); start(); if (window.RLSyncAction) window.RLSyncAction();
  });
  syncToggle();

  // ---------- background picker ----------
  // each scene may set .accent (the site's highlight color follows it) and .action, a small
  // control that lives bottom right, out of the header: { label(), run(), hold?, title }
  const bgBtn = document.getElementById("bg-toggle");
  const ACCENT = { thermal: PALS[hud.pal].accent };
  const actBtn = document.createElement("button");
  actBtn.id = "scene-act"; actBtn.type = "button"; actBtn.hidden = true;
  document.body.appendChild(actBtn);
  let holdTimer = 0;
  const act = () => { const s = !isGL() && scene(); return s && s.action; };
  const stopHold = () => { clearInterval(holdTimer); holdTimer = 0; };
  actBtn.addEventListener("pointerdown", (e) => {
    const a = act(); if (!a || !a.hold) return;
    e.preventDefault(); a.run(); stopHold(); holdTimer = setInterval(() => a.run(), 80);
  });
  ["pointerup", "pointerleave", "pointercancel"].forEach((t) => actBtn.addEventListener(t, stopHold));
  actBtn.addEventListener("click", (e) => {
    const a = act(); if (!a) return;
    if (!a.hold || e.detail === 0) a.run();
    actBtn.textContent = a.label();
  });
  window.RLSyncAction = () => { const a = act(); actBtn.hidden = !a || !motionOn; if (a) { actBtn.textContent = a.label(); actBtn.title = a.title || ""; } };
  function syncBg() {
    const name = MODES[mode], s = !isGL() && window.RLScenes && window.RLScenes[name];
    const accent = (s && s.accent) || ACCENT[name] || "#dcd7cc";
    document.documentElement.style.setProperty("--hot", accent);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = (s && s.bg) || "#07060a";
    window.RLSyncAction();
    if (!bgBtn) return;
    bgBtn.textContent = "bg: " + name;
    bgBtn.setAttribute("aria-label", "background: " + name + ". click to choose another; b and shift+b step through them");
  }
  function stepBg(dir) {
    // the scene being left lets go of what it holds: its pending redraws, and anything its stop() frees
    const prev = !isGL() && scene();
    if (window.RLCancelLater) window.RLCancelLater();
    if (prev && prev.stop) { try { prev.stop(); } catch (e) { console.warn(e); } }
    mode = (mode + dir + MODES.length) % MODES.length;
    RLStore.set("glitch-bg", MODES[mode]);
    frame = 0; setupScene(); syncBg();
    if (!raf) still();
    if (window.RLPicker) window.RLPicker.sync();
  }
  // click opens the picker (js/picker.js) when it's there; shift-click still goes back one
  if (bgBtn) bgBtn.addEventListener("click", (e) => { if (e.shiftKey) stepBg(-1); else if (window.RLPicker) window.RLPicker.toggle(); else stepBg(1); });
  window.RLModes = MODES;
  window.RLStepBg = (dir) => stepBg(dir);
  window.RLSetBg = (name) => { const i = MODES.indexOf(name); if (i < 0 || i === mode) return false; stepBg(i - mode); return true; };
  syncBg();

  // ---------- keys: b / shift+b cycle the background, m toggles motion ----------
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const k = e.key.toLowerCase();
    if (k === "b" && bgBtn) { e.preventDefault(); stepBg(e.shiftKey ? -1 : 1); }
    else if (k === "m" && toggle) { e.preventDefault(); toggle.click(); }
  });
})();
