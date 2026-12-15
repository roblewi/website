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
  // renamed scenes: carry old links, choices, and favorites over. globe became home; buffon became pi
  // (no b in a name, since typing b changes the background); queens and tour merged into squares
  const RENAMED = { globe: "home", buffon: "pi", queens: "squares", tour: "squares" };
  // parked scenes: out of rotation and the picker (marked preview), still reachable by ?bg= link
  const PARKED = { anagram: "flap" };
  let askedBg = new URLSearchParams(location.search).get("bg");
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
    uniform float uTime, uDim, uMode, uPal, uEps, uRefl;
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    #define HP highp
    #else
    #define HP mediump
    #endif
    // what the camera reports for a surface of emissivity uEps: the sensor sees eps * the surface's own
    // radiance plus (1 - eps) * the surroundings it reflects, so T^4 is solved back out (kelvin / 300)
    HP float tobj(HP float ta){
      HP float a = ta * ta, r = uRefl * uRefl;
      return sqrt(sqrt(max((a * a - (1.0 - uEps) * r * r) / uEps, 1e-4)));
    }
    float span(float l){                    // luminance is the apparent (eps = 1) temperature, 17 to 39 °c
      HP float lo = tobj(290.15 / 300.0), hi = tobj(312.15 / 300.0);
      return (tobj((290.15 + 22.0 * l) / 300.0) - lo) / (hi - lo);
    }
    vec3 ramp5(float t, vec3 a, vec3 b, vec3 c, vec3 d, vec3 e){
      vec3 k = mix(a, b, smoothstep(0.0, 0.25, t));
      k = mix(k, c, smoothstep(0.25, 0.5, t));
      k = mix(k, d, smoothstep(0.5, 0.75, t));
      return mix(k, e, smoothstep(0.75, 1.0, t));
    }
    vec3 thermal(float t){
      // after the palettes on flir's cameras: 0 ironbow, 1 arctic, 2 white hot, 3 rainbow hc, 4 lava,
      // 5 glowbow, 6 black hot, 7 sepia, 8 fusion
      if (uPal > 7.5) return ramp5(t, vec3(0.02, 0.0, 0.12), vec3(0.35, 0.05, 0.65), vec3(0.85, 0.1, 0.45), vec3(1.0, 0.6, 0.1), vec3(1.0, 1.0, 0.75));
      if (uPal > 6.5) return ramp5(t, vec3(0.05, 0.03, 0.01), vec3(0.28, 0.17, 0.08), vec3(0.55, 0.38, 0.2), vec3(0.8, 0.65, 0.45), vec3(1.0, 0.94, 0.82));
      if (uPal > 5.5) return vec3(pow(1.0 - t, 1.15));
      if (uPal > 4.5) return ramp5(t, vec3(0.0), vec3(0.45, 0.0, 0.0), vec3(0.95, 0.3, 0.0), vec3(1.0, 0.8, 0.15), vec3(1.0, 1.0, 0.95));
      if (uPal > 3.5) return ramp5(t, vec3(0.0, 0.02, 0.05), vec3(0.0, 0.28, 0.42), vec3(0.45, 0.1, 0.45), vec3(0.95, 0.35, 0.12), vec3(1.0, 0.95, 0.6));
      if (uPal > 2.5) {          // 3 rainbow ("high contrast")
        return clamp(vec3(1.5 - abs(t * 4.0 - 3.0), 1.5 - abs(t * 4.0 - 2.0), 1.5 - abs(t * 4.0 - 1.0)), 0.0, 1.0) * smoothstep(0.0, 0.15, t);
      }
      if (uPal > 1.5) return vec3(pow(t, 1.15));                     // 2 white-hot
      if (uPal > 0.5) {          // 1 arctic: deep blue through cyan to white, a little gold at the top
        vec3 c = mix(vec3(0.0, 0.02, 0.1), vec3(0.0, 0.25, 0.55), smoothstep(0.0, 0.35, t));
        c = mix(c, vec3(0.2, 0.85, 0.95), smoothstep(0.3, 0.7, t));
        return mix(c, vec3(1.0, 0.92, 0.6), smoothstep(0.7, 1.0, t));
      }
      vec3 c = mix(vec3(0.02, 0.0, 0.08), vec3(0.32, 0.0, 0.55), smoothstep(0.0, 0.25, t));   // 0 ironbow
      c = mix(c, vec3(0.86, 0.06, 0.28), smoothstep(0.2, 0.5, t));
      c = mix(c, vec3(1.0, 0.55, 0.02), smoothstep(0.45, 0.75, t));
      return mix(c, vec3(1.0, 0.98, 0.78), smoothstep(0.72, 1.0, t));
    }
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
        col = thermal(span(lum(col)));   // the palette spans the corrected temperatures (auto range)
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
    pass(progs.display, null, { uState: A, uRes: [W, H], uTime: time, uDim: 0.62, uMode: (GL[MODES[mode]] || GL.thermal).u, uPal: hud.pal, uEps: hud.eps, uRefl: REFL / 300 });
    hud.draw(time);
  }

  // the emissivity slider, bottom right like the other scene controls; only on thermal
  const epsCtl = {
    el: null,
    show(on) {
      if (on && !this.el) this.make();
      if (this.el) { this.el.hidden = !on; if (on) this.sync(); }
    },
    make() {
      const c = this.el = document.createElement("div");
      c.id = "thermal-ctl"; c.className = "scene-ctl"; c.hidden = true;
      c.title = "what the camera assumes the surface emits. lower it and the same image reads hotter (above 20 °c) and colder (below)";
      c.innerHTML = '<label>emissivity ε <input type="range" min="0.1" max="1" step="0.01"> <output></output></label>';
      const rng = c.querySelector("input");
      let det = Math.round(hud.eps * 20);
      rng.addEventListener("input", () => {
        hud.eps = +rng.value; RLStore.set("thermal-eps", hud.eps); this.sync(); hud.lo = null;
        if (!raf) still();
        const d = Math.round(hud.eps * 20);                       // a camera-menu tick at every 0.05
        if (d !== det) { det = d; const S = window.RLSound && RLSound.live("thermal"); if (S) S.tone(900 + 1800 * (1 - hud.eps), { v: 0.012, d: 0.03, send: 0.05 }); }
        if (hud.eps <= 0.3 && window.RLAch) RLAch.unlock("gray");
      });
      document.body.appendChild(c);
    },
    sync() { if (!this.el) return; this.el.querySelector("input").value = hud.eps; this.el.querySelector("output").textContent = hud.eps.toFixed(2); },
  };

  // ---------- thermal hud: a camera readout over the image. click cycles the palette ----------
  const PALS = [["ironbow", "#ff8a3d"], ["arctic", "#5fd8f0"], ["white hot", "#e8e8e8"], ["rainbow hc", "#9cff6a"], ["lava", "#ff6a3d"],
    ["glowbow", "#ffb23d"], ["black hot", "#cfcfcf"], ["sepia", "#d9b48a"], ["fusion", "#ff5c8a"]];
  // emissivity: the sensor sees eps * the surface's radiance plus (1 - eps) * the reflected surroundings
  // (REFL, kelvin). luminance stands for the apparent temperature, 17 to 39 °c as if eps were 1; the
  // camera solves T^4 back out. lower eps reads hotter above REFL and colder below it, so the scale widens
  const REFL = 293.15, EPS0 = 0.95;
  const hud = {
    eps: Math.min(1, Math.max(0.1, +(RLStore.get("thermal-eps") || EPS0) || EPS0)),
    pal: +(RLStore.get("thermal-pal") || 0) % PALS.length, px: null, lo: null, hi: null, at: 0,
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
    show(on) { if (on) this.ensure(); if (this.cv) this.cv.style.display = on ? "" : "none"; epsCtl.show(on); },
    sample() {                                   // read the state buffer: hottest, coldest, and under the pointer
      if (!this.px || this.px.length !== W * H * 4) this.px = new Uint8Array(W * H * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, A.fb); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, this.px);
      let lo = 1e9, hi = -1, li = 0, hiI = 0; const p = this.px;
      for (let i = 0; i < W * H; i += 3) {
        const v = p[i * 4] * 0.299 + p[i * 4 + 1] * 0.587 + p[i * 4 + 2] * 0.114;
        if (v < lo) { lo = v; li = i; } if (v > hi) { hi = v; hiI = i; }
      }
      const at = (i) => ({ x: (i % W) / W, y: 1 - Math.floor(i / W) / H });
      this.lo = { ...at(li), v: lo / 255 }; this.hi = { ...at(hiI), v: hi / 255 };
      const mx = Math.min(W - 1, Math.max(0, (mouse[0] * W) | 0)), my = Math.min(H - 1, Math.max(0, (mouse[1] * H) | 0)), j = (my * W + mx) * 4;
      this.at = (p[j] * 0.299 + p[j + 1] * 0.587 + p[j + 2] * 0.114) / 255;
    },
    draw(time) {
      if (!this.cv || MODES[mode] !== "thermal") return;
      if (frame % 8 === 1 || this.lo === null) this.sample();
      const x = this.cx, w = window.innerWidth, h = window.innerHeight, c = PALS[this.pal][1];
      const e = this.eps, temp = (v) => {
        const ta = 290.15 + 22 * v, k = Math.pow(Math.max((ta ** 4 - (1 - e) * REFL ** 4) / e, 1), 0.25);
        return (k - 273.15).toFixed(1) + " °c";
      };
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
      const g = x.createLinearGradient(0, by + bh, 0, by), stops = this.ramp();
      stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col));
      x.globalAlpha = 0.85; x.fillStyle = g; x.fillRect(bx, by, 8, bh); x.strokeRect(bx - 0.5, by - 0.5, 9, bh + 1);
      x.fillStyle = c; x.textAlign = "right";
      x.fillText(temp(1), bx - 6, by + 4); x.fillText(temp(0), bx - 6, by + bh + 4);
      x.save(); x.translate(bx + 22, by + bh / 2); x.rotate(Math.PI / 2); x.textAlign = "center"; x.fillText(PALS[this.pal][0] + " · click to change", 0, 0); x.restore();
      // a timestamp, as on a camera
      x.textAlign = "left"; x.globalAlpha = 0.6;
      x.fillText(`ir · ${new Date().toTimeString().slice(0, 8)} · ε ${this.eps.toFixed(2)} · refl ${(REFL - 273.15).toFixed(1)} °c`, Math.max(14, w * 0.02), h - 14);
      x.globalAlpha = 1;
    },
    ramp() {
      return [["#050014", "#520089", "#db0f47", "#ff8c05", "#fffac7"], ["#00051a", "#00408c", "#33d9f2", "#ffeb99"], ["#000", "#fff"], ["#000", "#3366ff", "#33ff66", "#ffee33", "#ff3311"],
        ["#00050d", "#00476b", "#731a73", "#f2591f", "#fff299"], ["#000", "#730000", "#f24d00", "#ffcc26", "#fffff2"], ["#fff", "#000"],
        ["#0d0803", "#472b14", "#8c6133", "#cca673", "#fff0d1"], ["#05001f", "#590da6", "#d91a73", "#ff991a", "#ffffbf"]][this.pal];
    },
  };
  window.addEventListener("pointerdown", (e) => {
    if (MODES[mode] !== "thermal" || e.target.closest("a,button,input,textarea,select,label,.panel,header,.scene-ctl")) return;
    hud.pal = (hud.pal + 1) % PALS.length; RLStore.set("thermal-pal", hud.pal);
    ACCENT.thermal = PALS[hud.pal][1]; syncBg();
    if (!raf) still();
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
    if (now - last < 1000 / 30) return;                         // 30 fps cap
    last = now;
    const time = (now - t0) / 1000;
    if (isGL()) { step(time); display(time); } else scene().frame(time);
  }
  function still() {                                            // one glitched still frame
    cancelAnimationFrame(raf); raf = 0;
    if (!isGL()) { scene().still(); return; }
    for (let i = 0; i < 90; i++) step(1 + i / 30);
    display(4.2);
  }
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
    hud.show(MODES[mode] === "thermal" && showGL);
    sc.style.display = showGL ? "none" : "";
    lay = { w: window.innerWidth / uiScale(), iw: window.innerWidth, ih: window.innerHeight };
    if (showGL) return;
    // on big screens the root font grows (css), and scenes scale with it: they lay out on a
    // logical canvas of innerWidth / k, drawn k times larger, so text and controls keep pace
    const r = Math.min(window.devicePixelRatio || 1, 2), k = window.RLK = uiScale();
    sc.width = Math.round(window.innerWidth * r); sc.height = Math.round(window.innerHeight * r);
    sx.setTransform(r * k, 0, 0, r * k, 0, 0);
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
  const ACCENT = { thermal: PALS[hud.pal][1] };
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
