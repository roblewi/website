/*
 * sound.js: one switch for sound on every background. "sound: off" sits in the header next to
 * motion; it starts off on every page load (browsers block audio until a click anyway) and stays
 * on across background switches. the volume slider beside it is remembered ("rl-volume").
 *
 * everything is made live with the web audio api, no samples. each background has a voice below:
 * it watches its scene's own state from one frame to the next (the scene objects keep it in plain
 * fields) and plays what happens there: a split-flap clatter, a knight's tour as a melody, an
 * attractor being born from a point, a fourier shape heard as its own harmonics. a voice plays into its
 * own bus, which fades out and is torn down when the background changes. nothing plays while
 * motion is off (or the tab is hidden): no motion, nothing happening, nothing to hear.
 *
 * scenes that know their sound best play it themselves (tonnetz, pendulums) through
 * RLSound.live(name), which hands back the kit below while that background is the one sounding.
 */
(function () {
  "use strict";
  const AC = window.AudioContext || window.webkitAudioContext;
  const root = document.documentElement, LEVEL = 0.9;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  let on = false;
  try { localStorage.removeItem("rl-sound"); } catch (e) {}  // the old remembered switch
  // master volume, 0..1, from the slider beside the switch; squared on the way out so it feels even
  let vol = clamp01(parseFloat(store("rl-volume")));
  function clamp01(v) { return isFinite(v) ? Math.max(0, Math.min(1, v)) : 1; }
  let ctx = null, master = null, verbIn = null, noiseBuf = null, meter = null, cur = null, ticker = 0;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const PENTA = [0, 2, 4, 7, 9];
  const deg = (i, base, sc = PENTA) => base + 12 * Math.floor(i / sc.length) + sc[((i % sc.length) + sc.length) % sc.length];
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------- the graph: master → gentle lowpass → compressor → out, with one shared room ----------
  function init() {
    if (ctx) return true;
    if (!AC) return false;
    ctx = new AC({ latencyHint: "interactive" });
    master = ctx.createGain(); master.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 9000; lp.Q.value = 0.5;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -22; comp.knee.value = 14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.3;
    master.connect(lp); lp.connect(comp); comp.connect(ctx.destination);
    meter = ctx.createAnalyser(); meter.fftSize = 2048; comp.connect(meter);
    // a room: decaying stereo noise as the impulse response
    const len = Math.round(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    const verb = ctx.createConvolver(); verb.buffer = ir;
    verbIn = ctx.createGain(); const vOut = ctx.createGain(); vOut.gain.value = 0.5;
    verbIn.connect(verb); verb.connect(vOut); vOut.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    return true;
  }

  // ---------- the kit a voice plays with ----------
  function kit(name) {
    const bus = ctx.createGain(), wet = ctx.createGain(), held = new Set(), undo = [], gates = {};
    bus.gain.value = 0; bus.gain.setTargetAtTime(1, ctx.currentTime, 0.15);
    bus.connect(master); wet.connect(verbIn);
    const S = {
      name, ctx, out: bus, wet, alive: true, hz, deg, PENTA,
      // a gain node to play into, panned, with some of it sent to the room
      route(pan = 0, send = 0.25) {
        const g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null, end = p || g, rest = [];
        if (p) { p.pan.value = clamp(pan || 0, -1, 1); g.connect(p); rest.push(p); }
        end.connect(bus);
        if (send > 0) { const s = ctx.createGain(); s.gain.value = send; end.connect(s); s.connect(wet); rest.push(s); }
        g._free = () => { g.disconnect(); rest.forEach((n) => n.disconnect()); };
        g._pan = p;
        return g;
      },
      env(g, o, t) {
        const a = o.a ?? 0.005, d = o.d ?? 0.5, v = Math.max(1e-4, o.v ?? 0.05);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(1e-4, t + a + d);
        return t + a + d + 0.05;
      },
      // an enveloped oscillator (or a few, detuned). o: at, a, d, v, type, pan, send, lp, q, glide, det
      tone(f, o = {}) {
        if (!S.alive) return;
        const t = ctx.currentTime + 0.01 + (o.at || 0), g = S.route(o.pan, o.send ?? 0.25), end = S.env(g, o, t);
        let dest = g;
        if (o.lp) { const fl = ctx.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = o.lp; fl.Q.value = o.q || 0.7; fl.connect(g); dest = fl; }
        const types = [].concat(o.type || "sine");
        types.forEach((ty, i) => {
          const os = ctx.createOscillator(); os.type = ty; os.frequency.setValueAtTime(f, t);
          if (o.glide) os.frequency.exponentialRampToValueAtTime(o.glide, t + (o.gt || (o.a ?? 0.005) + (o.d ?? 0.5)));
          if (o.det || i) os.detune.value = (o.det || 4) * (i % 2 ? -1 : 1);
          os.connect(dest); os.start(t); os.stop(end);
          if (!i) os.onended = g._free;
        });
      },
      // a struck bar or bell: a few inharmonic partials
      bell(f, o = {}) {
        S.tone(f, { ...o, d: o.d ?? 1.6 });
        S.tone(f * 2.76, { ...o, v: (o.v ?? 0.05) * 0.3, d: (o.d ?? 1.6) * 0.45 });
        S.tone(f * 5.4, { ...o, v: (o.v ?? 0.05) * 0.12, d: (o.d ?? 1.6) * 0.25 });
      },
      // a wooden knock: a dropping sine and a click
      knock(f, o = {}) {
        S.tone(f, { v: o.v ?? 0.06, d: o.d ?? 0.09, glide: f * 0.62, pan: o.pan, at: o.at, send: o.send ?? 0.15 });
        S.noise({ f: f * 6, q: 3, d: 0.02, v: (o.v ?? 0.06) * 0.6, pan: o.pan, at: o.at, send: 0.1 });
      },
      // a filtered noise burst. o: at, a, d, v, f, q, ft (filter type), sweep, pan, send
      noise(o = {}) {
        if (!S.alive) return;
        const t = ctx.currentTime + 0.01 + (o.at || 0), g = S.route(o.pan, o.send ?? 0.2), end = S.env(g, o, t);
        const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        const fl = ctx.createBiquadFilter(); fl.type = o.ft || "bandpass"; fl.frequency.setValueAtTime(o.f || 2000, t); fl.Q.value = o.q ?? 1;
        if (o.sweep) fl.frequency.exponentialRampToValueAtTime(o.sweep, end - 0.05);
        src.connect(fl); fl.connect(g); src.start(t, Math.random() * 1.5); src.stop(end);
        src.onended = g._free;
        // a handle to cut it short (or before it starts), with a quick fade so it doesn't click
        return { end, cut(rel = 0.03) {
          const n = ctx.currentTime; if (n >= end) return;
          g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, rel / 3);
          try { src.stop(Math.min(end, n + rel + 0.02)); } catch (e) {}
        } };
      },
      // a held oscillator: set(f, v, glide seconds), pan(p), lp(f), stop(release)
      drone(f, o = {}) {
        const g = S.route(o.pan, o.send ?? 0.3), os = ctx.createOscillator(), fl = ctx.createBiquadFilter();
        os.type = o.type || "sine"; os.frequency.value = f; fl.type = "lowpass"; fl.frequency.value = o.lp || 4000; fl.Q.value = 0.5;
        g.gain.value = 0; os.connect(fl); fl.connect(g); os.start();
        const D = {
          set(fr, v, tc = 0.1) {
            const t = ctx.currentTime;
            if (fr != null && isFinite(fr) && fr > 0) {
              const ratio = fr / Math.max(1, os.frequency.value);
              if (ratio > 1.6 || ratio < 0.62) os.frequency.setValueAtTime(fr, t); else os.frequency.setTargetAtTime(fr, t, tc);
            }
            if (v != null && isFinite(v)) g.gain.setTargetAtTime(Math.max(0, v), t, tc);
          },
          pan(p) { if (g._pan) g._pan.pan.setTargetAtTime(clamp(p, -1, 1), ctx.currentTime, 0.1); },
          lp(fr) { fl.frequency.setTargetAtTime(fr, ctx.currentTime, 0.1); },
          stop(rel = 0.3) { if (!held.has(D)) return; held.delete(D); g.gain.setTargetAtTime(0, ctx.currentTime, rel / 3); os.stop(ctx.currentTime + rel + 0.1); os.onended = g._free; },
        };
        held.add(D); if (o.v) D.set(null, o.v, 0.3);
        return D;
      },
      // held filtered noise: set(f, v), stop()
      hiss(o = {}) {
        const g = S.route(o.pan, o.send ?? 0.2), src = ctx.createBufferSource(), fl = ctx.createBiquadFilter();
        src.buffer = noiseBuf; src.loop = true; fl.type = o.type || "lowpass"; fl.frequency.value = o.f || 800; fl.Q.value = o.q ?? 0.7;
        g.gain.value = 0; src.connect(fl); fl.connect(g); src.start(0, Math.random() * 1.5);
        const D = {
          set(fr, v, tc = 0.15) { const t = ctx.currentTime; if (fr != null) fl.frequency.setTargetAtTime(fr, t, tc); if (v != null) g.gain.setTargetAtTime(Math.max(0, v), t, tc); },
          stop(rel = 0.3) { if (!held.has(D)) return; held.delete(D); g.gain.setTargetAtTime(0, ctx.currentTime, rel / 3); src.stop(ctx.currentTime + rel + 0.1); src.onended = g._free; },
        };
        held.add(D); if (o.v) D.set(null, o.v, 0.4);
        return D;
      },
      // true at most once every ms milliseconds per key, so busy scenes don't pile notes up
      gate(key, ms) { const n = performance.now(); if (n - (gates[key] || 0) < ms) return false; gates[key] = n; return true; },
      // listen to a scene method without changing what it does; undone when the voice stops
      hook(obj, m, fn) {
        const orig = obj[m]; if (typeof orig !== "function") return;
        const w = function () { const r = orig.apply(this, arguments); if (S.alive && running()) { try { fn.apply(this, arguments); } catch (e) {} } return r; };
        obj[m] = w; undo.push(() => { if (obj[m] === w) obj[m] = orig; });
      },
      stop() {
        if (!S.alive) return; S.alive = false;
        undo.forEach((u) => u()); held.forEach((D) => D.stop(0.4));
        const t = ctx.currentTime; bus.gain.cancelScheduledValues(t); bus.gain.setTargetAtTime(0, t, 0.1); wet.gain.setTargetAtTime(0, t, 0.1);
        setTimeout(() => { bus.disconnect(); wet.disconnect(); }, 900);
      },
    };
    return S;
  }
  const running = () => ctx && ctx.state === "running";

  // ---------- the voices: one per background ----------
  const EULER = new Set(); for (let n = 0; n < 40; n++) EULER.add(n * n + n + 41);
  const isPrime = (n) => { if (n < 2) return false; if (n % 2 === 0) return n === 2; for (let d = 3; d * d <= n; d += 2) if (n % d === 0) return false; return true; };
  const chord = (S, notes, o = {}) => notes.forEach((m, i) => S.tone(hz(m), { type: "triangle", v: o.v ?? 0.025, d: o.d ?? 2.2, a: 0.02, at: (o.at || 0) + i * (o.strum ?? 0.05), lp: 2200, send: 0.5, pan: (i / Math.max(1, notes.length - 1) - 0.5) * 0.6 }));

  const VOICES = {
    // split-flap: a click for each tile turning, a lower clack as a row settles, glass for an equation
    flap(S) {
      let last = null, busy = null; const born = new WeakSet();
      return { frame(sc) {
        if (!sc.grid || sc.lastTick === last) return;
        last = sc.lastTick;
        const flips = [], now = [];
        sc.grid.forEach((row) => { let b = false; row.forEach((c, i) => { if (c.n > 0) { b = true; flips.push(i / sc.cols); } }); now.push(b); });
        for (let k = 0, n = Math.min(flips.length, 4); k < n; k++) {
          const u = flips[(Math.random() * flips.length) | 0];
          S.noise({ at: Math.random() * 0.08, f: rnd(2400, 4200), q: 2.5, a: 0.001, d: 0.022, v: 0.08, pan: u * 1.6 - 0.8, send: 0.08 });
        }
        if (busy) now.forEach((b, r) => { if (!b && busy[r]) S.noise({ f: 850, q: 3, a: 0.001, d: 0.05, v: 0.09, send: 0.2, at: Math.random() * 0.03 }); });
        busy = now;
        (sc.tex || []).forEach((T, r) => { if (T && T.M && T.born !== null && T.born > 0 && !born.has(T)) { born.add(T); S.bell(hz(deg(r % 9, 72)), { v: 0.018, d: 2.4, send: 0.6 }); } });
        // a shiny word lands: a quick run up a bright arpeggio, a shimmer of air, and one high bell left ringing
        (sc.shiny || []).forEach((Sh) => {
          if (!Sh || Sh.born === null || Sh.born <= 0 || born.has(Sh)) return;
          born.add(Sh); const pan = ((Sh.off + Sh.n / 2) / sc.cols) * 1.4 - 0.7;
          [79, 83, 86, 91, 95, 98].forEach((m, k) => S.bell(hz(m), { v: 0.016, d: 1.4, at: k * 0.055, send: 0.7, pan }));
          S.noise({ f: 7000, q: 0.8, a: 0.15, d: 1.2, v: 0.025, send: 0.6, pan });
          S.bell(hz(103), { v: 0.012, d: 3.5, at: 0.4, send: 0.8, pan });
        });
      } };
    },
    // a famous game: a wooden knock for each move, a double one for a capture, a ring for check
    "1-0"(S) {
      let ply = null, G = null;
      const pieces = (b) => { let n = 0; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (b[r][c] !== " ") n++; return n; };
      return { frame(sc) {
        if (sc.G !== G) { G = sc.G; ply = sc.ply; return; }
        if (sc.ply === ply) return;
        const p = ply = sc.ply; if (p < 0 || !sc.boards[p + 1]) return;
        const cap = pieces(sc.boards[p + 1]) < pieces(sc.boards[p]), san = G.san[p] || "", pan = (G.uci[p].charCodeAt(2) - 100.5) / 5;
        S.knock(cap ? 150 : 200, { v: cap ? 0.11 : 0.08, pan });
        if (cap) S.knock(130, { v: 0.05, pan, at: 0.07 });
        if (san.includes("#")) chord(S, [45, 52, 57, 60, 64], { v: 0.03, d: 3.5, at: 0.2, strum: 0.09 });
        else if (san.includes("+")) S.tone(hz(84), { v: 0.015, d: 0.6, at: 0.06, pan, send: 0.5 });
        const q = G.q && G.q[p];
        if (q === "!!" || q === "!") S.bell(hz(q === "!!" ? 88 : 83), { v: 0.02, d: 1.2, at: 0.12, pan });
        else if (q === "?" || q === "??") { S.tone(hz(52), { v: 0.025, d: 0.8, at: 0.12, type: "triangle", lp: 600 }); S.tone(hz(53), { v: 0.02, d: 0.8, at: 0.12, type: "triangle", lp: 600 }); }
      } };
    },
    // quincunx: each ball that lands sounds its bin, low on the left, high on the right; the bell
    // curve comes out as a melody that keeps returning to the middle notes. when a run is done its
    // three fullest bins sound as a chord, the run echoes back a few of its own notes, and a soft pad
    // holds the chord until the next run's first ball lands, so the fall in between isn't silent
    galton(S) {
      let prev = null, R = 0, last, pad = null, padT = 0;
      const hush = (rel) => { if (pad) { pad.forEach((o) => o.stop(rel)); pad = null; } };
      return { frame(sc) {
        if (!sc.bins) return;
        const P = sc.past[sc.past.length - 1];
        if (!prev || sc.R !== R || prev.length !== sc.bins.length || P !== last) {
          if (prev && P && P !== last) {                    // a run is done (past is capped at 8, so watch the last entry, not the length)
            const top = P.bins.map((v, k) => [v, k]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, k]) => deg(Math.round(k / P.R * 10), 57));
            const notes = [...new Set(top)].sort((a, b) => a - b);
            chord(S, notes, { v: 0.02, d: 3.5 });
            // the echo: six notes drawn from the finished histogram, slowing and fading
            const tot = P.bins.reduce((a, b) => a + b, 0) || 1;
            for (let i = 0, at = 0.45; i < 6; i++, at += 0.38 + i * 0.05) {
              let r = Math.random() * tot, k = 0; while (k < P.bins.length - 1 && (r -= P.bins[k]) > 0) k++;
              const u = k / P.R;
              S.tone(hz(deg(Math.round(u * 10), 60)), { at, v: 0.017 - i * 0.002, d: 0.5, type: "triangle", lp: 2200, pan: u * 1.4 - 0.7, send: 0.35 });
            }
            hush(0.5);
            pad = [S.drone(hz(notes[0] - 12), { v: 0.007, lp: 600, send: 0.5 }), S.drone(hz(notes[notes.length - 1]), { v: 0.004, type: "triangle", lp: 900, send: 0.5 })];
            padT = performance.now();
          }
          R = sc.R; last = P; prev = sc.bins.slice(); return;
        }
        const land = []; sc.bins.forEach((v, k) => { for (let j = prev[k]; j < v; j++) land.push(k); }); prev = sc.bins.slice();
        if (pad && (land.length ? performance.now() - padT > 800 : performance.now() - padT > 9000)) hush(1.6);   // the new run has arrived
        if (land.length && S.gate("land", 70)) {
          const k = land[(Math.random() * land.length) | 0], u = k / R;
          S.tone(hz(deg(Math.round(u * 10), 60)), { v: 0.022, d: 0.3, type: "triangle", lp: 2600, pan: u * 1.4 - 0.7, send: 0.2 });
        }
        if (sc.balls.length && Math.random() < sc.balls.length / 250) S.noise({ f: 6500, q: 0.8, d: 0.006, v: 0.006, pan: rnd(-0.6, 0.6), send: 0 });
        if (sc.balls.some((b) => b.mine && b.i === sc.R - 1 && b.p > 0.9) && S.gate("mine", 60)) S.tone(hz(84), { v: 0.012, d: 0.25, send: 0.3 });
      } };
    },
    // attractor: one tone at birth that grows into a chord as the shape fills out (one, two, four notes), then turns
    // restless once the shape is chaotic, and folds back to one as it dies
    attractor(S, sc) {
      const STEPS = [[0, 0, 0, 0], [0, 0, 7, 7], [0, 4, 7, 12], [0, 4, 7, 12]], ROOTS = [38, 41, 43, 45, 36, 40];
      const map = new Map(); let n = 0, pad = null;
      return {
        frame() {
          const A = sc.fb || sc;
          if (!A.slots || !A.progress) {                       // the cpu fallback: a plain slow pad
            if (!pad) pad = [S.drone(hz(43), { v: 0.01, lp: 700 }), S.drone(hz(50), { v: 0.006, type: "triangle", lp: 700 })];
            return;
          }
          const t = A.now || 0, live = new Set();
          for (const Sl of A.slots) {
            const L = Sl.L; if (!L) continue; live.add(L);
            let d = map.get(L);
            if (!d) { const r = ROOTS[n++ % ROOTS.length], pan = rnd(-0.5, 0.5); d = { r, o: [0, 1, 2, 3].map((i) => S.drone(hz(r), { type: i % 2 ? "triangle" : "sine", lp: 400, pan: pan + (i - 1.5) * 0.15, send: 0.5 })) }; map.set(L, d); }
            const p = clamp(A.progress(L, t), 0, 1), st = p < 0.3 ? 0 : p < 0.55 ? 1 : p < 0.85 ? 2 : 3;
            d.o.forEach((o, i) => {
              const jit = st === 3 ? Math.sin(t * (0.6 + i * 0.37) + i * 2) * 22 : 0;
              o.set(hz(d.r + STEPS[st][i]) * Math.pow(2, jit / 1200), 0.008 * Math.sqrt(p), 0.2); o.lp(300 + 1600 * p);
            });
          }
          for (const [L, d] of map) if (!live.has(L)) { d.o.forEach((o) => o.stop(1.5)); map.delete(L); }
        },
        tap() { S.tone(hz(74), { v: 0.02, d: 1.4, glide: hz(62), send: 0.6 }); },
      };
    },
    // flow: the pen of each attractor is heard: height as pitch, left and right as pan, so a lorenz
    // trace audibly flips between its two lobes
    flow(S) {
      const map = new Map();
      return { frame(sc, t) {
        const live = new Set();
        for (const L of sc.layers || []) {
          live.add(L);
          let d = map.get(L);
          if (!d) { d = { a: S.drone(hz(50), { type: "triangle", lp: 900, send: 0.45 }), b: S.drone(hz(57), { type: "sine", send: 0.45 }) }; map.set(L, d); }
          const z = clamp((L.v[2] - L.c[2]) * L.sc / (sc.sh * 0.4), -1, 1), x = clamp((L.v[0] - L.c[0]) * L.sc / (sc.sw * 0.3), -1, 1);
          const fin = clamp((t - L.born) / 3, 0, 1), fout = L.fading === null ? 1 : clamp(1 - (t - L.fading) / 4, 0, 1), g = fin * fout;
          d.a.set(hz(50 + z * 7), 0.015 * g, 0.12); d.b.set(hz(57 + z * 7), 0.006 * g, 0.12); d.a.pan(x * 0.8); d.b.pan(-x * 0.5);
        }
        for (const [L, d] of map) if (!live.has(L)) { d.a.stop(1); d.b.stop(1); map.delete(L); }
      } };
    },
    // life: each generation, the busiest strips of newborn cells sound, left to right across a scale
    // with decay on it listens to the dying instead: each death strip a falling sine, low wind that thins
    // with the population, and one long low bell when the last cell goes
    life(S) {
      let gen = -1, wind = null, top = 1, was = false; const B = 8;
      return { frame(sc) {
        if (!sc.a || sc.gen === gen) return;
        gen = sc.gen;
        if (sc.decay !== was) {
          was = sc.decay;
          if (was) { top = Math.max(1, sc.pop); wind = S.hiss({ f: 420, q: 0.6, send: 0.5 }); S.tone(hz(55), { v: 0.03, d: 1.6, glide: hz(43), type: "triangle", lp: 900, send: 0.5 }); }
          else if (wind) { wind.stop(1); wind = null; }
        }
        if (was) {
          const p = Math.sqrt((sc.pop || 0) / top);
          if (wind) wind.set(180 + 500 * p, 0.012 * p);
          if (sc.dead) { if (wind) { wind.stop(2); wind = null; S.bell(hz(31), { v: 0.06, d: 6, send: 0.7, lp: 1200 }); } return; }
          if (gen % 2 || !sc.died) return;
          sc.died.map((v, k) => [v, k]).sort((p, q) => q[0] - p[0]).slice(0, 2).forEach(([v, k], j) => {
            if (v > 1) { const f = hz(deg(7 - k, 45, [0, 3, 5, 7, 10])); S.tone(f, { v: Math.min(0.022, 0.006 * Math.log2(v + 1)), d: 0.7, glide: f * 0.7, lp: 1600, pan: k / (B - 1) * 1.4 - 0.7, send: 0.45, at: j * 0.06 }); }
          });
          return;
        }
        if (gen % 2) return;
        const { gw, gh, a, age } = sc, births = new Array(B).fill(0);
        for (let i = 0; i < gw * gh; i++) if (a[i] && age[i] === 1) births[((i % gw) * B / gw) | 0]++;
        births.map((v, k) => [v, k]).sort((p, q) => q[0] - p[0]).slice(0, 2).forEach(([v, k], j) => {
          if (v > 3) S.tone(hz(deg(k + (gen >> 3) % 3, 60)), { v: Math.min(0.024, 0.005 * Math.log2(v)), d: 0.35, type: "triangle", lp: 2400, pan: k / (B - 1) * 1.4 - 0.7, send: 0.3, at: j * 0.04 });
        });
      } };
    },
    // fourier: the shape's own series, heard. its biggest terms become sine partials at their own
    // multiples of one pitch, counter-rotating circles in opposite ears; the slider changes the timbre
    fourier(S, sc) {
      let ser = null, N = null, bank = [], level = 0, heard = 0;
      S.hook(sc, "draw", (i, u, alpha, chain) => { level = (alpha || 0) * (chain ? 1 : 0.45); });
      return { frame() {
        const Sr = sc.S; if (!Sr || !Sr.terms) return;
        if (Sr !== ser || sc.N !== N) {
          bank.forEach((b) => b.o.stop(0.8)); ser = Sr; N = sc.N;
          const terms = Sr.terms.filter((T) => T.k !== 0 && Math.abs(T.k) <= 24).slice(0, Math.min(sc.N, 14)), tot = terms.reduce((s, T) => s + T.amp, 0) || 1;
          bank = terms.map((T) => ({ w: T.amp / tot, o: S.drone(hz(48) * Math.abs(T.k) * (T.k < 0 ? 1.003 : 1), { pan: Math.sign(T.k) * Math.min(0.7, Math.abs(T.k) / 4), send: 0.35 }) }));
        }
        bank.forEach((b) => b.o.set(null, 0.016 * b.w * level, 0.15));
        // the timelapse: each circle as it joins is a short sine at its own harmonic, in its own ear;
        // the first few are clear notes, the rest a rising shimmer, and the 200th rings like a bell.
        // kept soft: event peaks near -30 dBFS, drone near -42
        const L = sc.tl;
        if (!L) { heard = 0; return; }
        if (L.n < heard) heard = 0;
        for (; heard < L.n; heard++) {
          const T = Sr.terms[heard]; if (!T || T.k === 0) continue;
          let f = hz(48) * Math.abs(T.k); while (f > 2400) f /= 2;
          const early = heard < 12;
          if (early || S.gate("fourier-lapse", 55)) S.tone(f * (T.k < 0 ? 1.003 : 1), { v: early ? 0.009 : 0.004, d: early ? 0.9 : 0.28, lp: 1800, pan: Math.sign(T.k) * Math.min(0.7, Math.abs(T.k) / 6), send: 0.45 });
        }
        if (L.n >= Sr.terms.length && !L.rang) { L.rang = true; S.bell(hz(72), { v: 0.008, d: 2.6, lp: 1500, send: 0.6 }); S.bell(hz(79), { v: 0.005, d: 2.2, lp: 1500, send: 0.6, at: 0.09 }); }
      } };
    },
    // crossword: a pencil stroke for each letter written in, two soft notes when an entry is done.
    // a rebus square sounds different: a little glass arpeggio rising from a bell, a sparkle on top
    crossword(S) {
      const seen = new WeakMap(), rang = new WeakSet();
      return { frame(sc, t) {
        for (const P of sc.pops || []) {
          if (rang.has(P)) continue; rang.add(P);
          if (t - P.t > 0.5) continue;                 // old news (switching back to the scene)
          const pan = P.col * 1.4 - 0.7, root = 74 + ((P.r * 7 + P.c * 3) % 5);
          S.bell(hz(root), { v: 0.03, d: 2.2, pan, send: 0.6 });
          [0, 4, 7, 12].forEach((iv, j) => S.tone(hz(deg(root - 74 + iv, 74)), { v: 0.014, d: 0.9, type: "sine", pan: pan + (j - 1.5) * 0.1, at: 0.09 + j * 0.08, send: 0.55 }));
          S.noise({ f: 7000, q: 2, a: 0.02, d: 0.5, sweep: 11000, v: 0.008, pan, at: 0.3, send: 0.5 });
        }
        for (const F of sc.fills || []) {
          const k = Math.floor((t - F.t0) / F.per), L = F.W.cells.length;
          if (!seen.has(F)) { seen.set(F, Math.max(0, k)); continue; }
          const prev = seen.get(F); if (k <= prev || prev >= L) continue;
          seen.set(F, k);
          const c = F.W.cells[Math.min(L - 1, k - 1)], pan = (c[1] / sc.cols) * 1.4 - 0.7;
          S.noise({ f: rnd(3000, 5200), q: 1.6, a: 0.004, d: rnd(0.035, 0.07), v: 0.03, pan, send: 0.05 });
          if (k >= L) { S.tone(hz(deg(L, 64)), { v: 0.02, d: 0.9, type: "triangle", lp: 2400, pan, at: 0.12, send: 0.4 }); S.tone(hz(deg(L + 2, 64)), { v: 0.018, d: 1.1, type: "triangle", lp: 2400, pan, at: 0.24, send: 0.4 }); }
        }
      } };
    },
    tonnetz() { return {}; },        // plays its own chords (js/scenes/tonnetz.js)
    pendulums() { return {}; },      // and its own notes (js/scenes/pendulums.js)
    // foucault: the air the bob moves through (louder as it passes the middle, a steady hush once
    // time runs fast), a wooden tick for each peg it knocks, pitched by where on the ring it stood,
    // and a low bell when the last one falls
    foucault(S, sc) {
      const air = S.hiss({ type: "lowpass", f: 240, q: 0.4, send: 0.4 }), M = [0, 2, 4, 7, 9];
      let kn = null, dn = null;
      return { frame() {
        const fast = sc.rate > 60, v = sc.vfrac || 0;
        air.set(fast ? 300 : 170 + 260 * v, fast ? 0.024 : 0.008 + 0.04 * v * v, fast ? 0.4 : 0.06);
        if (kn === null) { kn = sc.knocks; dn = sc.downs; return; }
        if (sc.knocks > kn && sc.lastPeg >= 0 && S.gate("peg", 70)) {
          const j = sc.lastPeg, a = j / 72 * 2 * Math.PI, k = Math.round(j / 72 * 10);
          S.knock(hz(64 + 12 * Math.floor(k / 5) + M[k % 5]), { v: 0.03, pan: Math.cos(a) * 0.7 });
        }
        kn = sc.knocks;
        if (sc.downs > dn) { S.bell(hz(43), { v: 0.03, d: 4, send: 0.6 }); S.bell(hz(50), { v: 0.018, d: 4, at: 0.25, send: 0.6 }); }
        dn = sc.downs;
      } };
    },
    // eigen: the matrix's eigenvalues as two tones. real ones are two pitches (a saddle is a wide,
    // uneasy interval); complex ones are one pitch beating at the rate of the imaginary part, so a
    // spiral is heard as a slow wobble
    eigen(S) {
      const a = S.drone(220, { lp: 1500, pan: -0.35, send: 0.3 }), b = S.drone(220, { lp: 1500, pan: 0.35, send: 0.3 }); let t0;
      return { frame(sc) {
        if (!sc.A) return;
        const [[p, q], [r, s]] = sc.A, tr = p + s, dt = p * s - q * r, disc = tr * tr / 4 - dt, m = (l) => 196 * Math.pow(2, clamp(l * 0.6, -1.5, 1.5));
        let f1, f2;
        if (disc >= 0) { const d = Math.sqrt(disc); f1 = m(tr / 2 - d); f2 = m(tr / 2 + d); } else { f1 = m(tr / 2); f2 = f1 + Math.min(7, 1.6 * Math.sqrt(-disc)); }
        a.set(f1, 0.011, 0.25); b.set(f2, 0.011, 0.25);
        if (t0 !== undefined && sc.t0 !== t0) S.noise({ f: 500, sweep: 2600, q: 0.8, a: 0.3, d: 0.8, v: 0.015, send: 0.5 });
        t0 = sc.t0;
      } };
    },
    // pi: seven ways to π, each with its own sound. needles tick, and a crossing pings, tuned by the
    // running estimate so it drifts into tune; polygons climb a step as the sides double; the blocks
    // click at each collision; coprime pairs ping softly; the wheel's ruler ticks as it zooms in.
    // a chord whenever a method finishes
    pi(S) {
      let m = null, n = 0, hits = 0, k = 0, rest = null, z = 0, hn = 0, hh = 0; const bz = { r: 0, d: null, at: 0 };
      return { frame(sc) {
        const M = sc.cur; if (!M) return;
        if (bz.d && sc.m !== 2) { bz.d.set(null, 0, 0.1); bz.r = 0; }
        if (m !== sc.m || (M.n !== undefined && M.n < n)) { m = sc.m; n = M.n ?? 0; hits = M.hits ?? 0; k = M.k ?? 0; z = 0; rest = sc.rest; hn = M.handN || 0; hh = M.handHits || 0; return; }
        if (sc.m === 0) {
          // a handful dropped by hand: its own clatter as it lands, and a ping for each that crosses a seam
          const dhn = (M.handN || 0) - hn, dhh = (M.handHits || 0) - hh;
          if (dhn > 0) {
            const pan = clamp((M.handX || 0) / (sc.w || 1) * 1.4 - 0.7, -0.7, 0.7);
            for (let i = 0; i < Math.min(8, dhn); i++) S.noise({ at: rnd(0, 0.14), f: rnd(1800, 2800), q: 4, a: 0.001, d: 0.018, v: 0.022, pan: clamp(pan + rnd(-0.2, 0.2), -0.8, 0.8), send: 0.08 });
            for (let i = 0; i < Math.min(3, dhh); i++) { const cents = clamp((M.est() / Math.PI - 1) * 4800, -300, 300); S.tone(880 * Math.pow(2, cents / 1200), { at: 0.05 + i * 0.09, v: 0.014, d: 0.5, pan, send: 0.4 }); }
            hn = M.handN; hh = M.handHits; n = M.n; hits = M.hits;
          }
          const dn = M.n - n, dh = M.hits - hits;
          if (dn - dh > 0 && S.gate("tick", 45)) S.noise({ f: rnd(1700, 2400), q: 4, d: 0.015, v: 0.014 + 0.003 * Math.min(5, dn - dh), pan: rnd(-0.7, 0.7), send: 0.05 });
          if (dh > 0 && S.gate("ping", 170)) {
            const cents = clamp((M.est() / Math.PI - 1) * 4800, -300, 300);
            S.tone(880 * Math.pow(2, cents / 1200), { v: 0.016, d: 0.5, pan: rnd(-0.5, 0.5), send: 0.4 });
          }
          n = M.n; hits = M.hits;
        } else if (sc.m === 1) {
          if (M.k !== k) { k = M.k; S.tone(hz(deg(k + 3, 57)), { type: "triangle", v: 0.03, d: 1.2, lp: 2400, send: 0.45 }); }
        } else if (sc.m === 2) {
          // a lone collision is a wooden knock; the burst against the wall (hundreds a second) is a soft
          // tone that rises as the count climbs and fades the moment the collisions stop
          if (M.k !== k) { k = M.k; n = 0; }
          const di = Math.max(0, M.i - n), now = performance.now() / 1000, dt = Math.min(0.1, Math.max(0.001, now - (bz.at || now - 0.016))); bz.at = now;
          bz.r += (di / dt - bz.r) * Math.min(1, dt * 8);
          if (!bz.d) bz.d = S.drone(hz(45), { type: "triangle", lp: 900, send: 0.45, pan: -0.2 });
          const busy = bz.r > 12;
          bz.d.set(hz(45 + 3.2 * Math.log2(M.i + 1)), busy ? Math.min(0.014, 0.004 + bz.r * 0.00002) : 0, busy ? 0.05 : 0.12);
          if (di > 0 && !busy && S.gate("clack", 70)) S.knock(hz(57 + Math.min(12, M.i % 5 * 2)), { v: 0.03, d: 0.08, pan: -0.3 });
          if (M.i === (M.ev ? M.ev.length - 1 : -1) && n < M.i) S.bell(hz(69 + 2 * M.k), { v: 0.018, d: 2, send: 0.5, pan: -0.2 });
          n = M.i;
        } else if (sc.m === 3) {
          if (M.hits > hits && S.gate("ping", 110)) S.tone(hz(deg((Math.random() * 10) | 0, 69)), { v: 0.012, d: 0.45, pan: rnd(-0.6, 0.6), send: 0.45 });
          n = M.n; hits = M.hits;
        } else if (sc.m === 4) {
          if (Math.ceil(M.z) > z) { z = Math.ceil(M.z); S.tone(hz(deg(z + 4, 64)), { v: 0.022, d: 0.9, send: 0.4 }); }
        } else if (sc.m === 5) {
          // the agm: a bell for each step, a fifth higher each time, as the digits double
          if (M.k > k) { k = M.k; S.bell(hz(57 + 7 * Math.min(4, k - 1)), { v: 0.02, d: 2.2, send: 0.5 }); }
        } else if (sc.m === 6) {
          // lattice points: a soft tick for each new radius, while they can still be counted by ear
          if (M.r !== z && S.gate("tick", 60)) { z = M.r; S.noise({ f: rnd(2200, 2800), q: 5, d: 0.012, v: 0.012, pan: rnd(-0.5, 0.5), send: 0.1 }); }
        }
        if (sc.rest != null && rest == null) chord(S, [57, 64, 69, 73, 76], { v: 0.022, d: 3 });
        rest = sc.rest;
      } };
    },
    // shuffle: the riffle itself. a lift as the packets part, then a click for each card as it
    // falls, left packet in the left ear; overhand comes in clumps, the pile shuffle slaps
    // a riffle is scheduled all at once, ~3 s ahead; skipping to the next one cuts what's left of it
    shuffle(S) {
      let t0 = null, live = [];
      const play = (o) => { const h = S.noise(o); if (h) live.push(h); };
      return { frame(sc, t) {
        if (t0 === null) { t0 = sc.t0; return; }
        if (sc.t0 === t0 || !sc.deck) return;
        t0 = sc.t0; const off = sc.t0 - t;
        live.forEach((h) => h.cut()); live = [];
        const was = [], now = []; sc.prev.forEach((c, i) => (was[c] = i)); sc.deck.forEach((c, i) => (now[c] = i));
        play({ at: off, f: 900, sweep: 2800, q: 0.7, a: 0.25, d: 0.4, v: 0.012, send: 0.2 });
        for (let c = 0; c < 52; c++) {
          const i1 = now[c], packet = sc.group ? sc.group[c] % 2 : was[c] < sc.cut ? 0 : 1, at = off + 0.8 + i1 * 0.045 + 0.42, pan = packet ? 0.35 : -0.35;
          if (sc.mode === "piles") play({ at, f: rnd(500, 700), q: 1.5, a: 0.002, d: 0.06, v: 0.06, pan: rnd(-0.5, 0.5), send: 0.15 });
          else if (sc.mode === "overhand") { if (c % 4 === 0) play({ at, f: rnd(1100, 1500), q: 1.8, a: 0.002, d: 0.045, v: 0.06, pan, send: 0.1 }); }
          else play({ at, f: rnd(2300, 3200), q: 3, a: 0.001, d: 0.018, v: 0.06, pan, send: 0.08 });
        }
      } };
    },
    // contour: wind over the hills, rising where the pointer lifts one; a tap is a slow swell upward
    contour(S) {
      const wind = S.hiss({ type: "lowpass", f: 400, q: 0.5, v: 0.02, send: 0.25 }); let last;
      return { frame(sc, t) {
        const P = sc.ptr; if (!P) return;
        wind.set(300 + 1300 * P.a + 120 * Math.sin(t * 0.13), 0.02 + 0.04 * P.a);
        const k = sc.pokes && sc.pokes[sc.pokes.length - 1];
        if (last !== undefined && k && k !== last && k.a > 0.5) S.tone(hz(43), { glide: hz(55), a: 0.15, d: 1.1, v: 0.05, type: "sine", pan: k.x * 1.4 - 0.7, send: 0.45 });
        last = k;
      } };
    },
    // verse: a brush. one soft, breathy swish a word, a stroke for each part of a cjk character, no grit
    // (picked over a fountain pen, pencil, and ballpoint, 2026-12-15; "quieter"). a poem opens
    // with the page turning
    verse(S) {
      const word = /[\p{L}\p{N}]/u, hash = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
      let t0, last = -1;
      return { frame(sc, t) {
        if (!sc.starts) return;
        if (sc.t0 !== t0) { if (t0 !== undefined) S.noise({ ft: "lowpass", f: 2400, sweep: 600, q: 0.5, a: 0.12, d: 0.45, v: 0.007, send: 0.3 }); t0 = sc.t0; }
        const e = t - sc.t0;
        for (let i = 0; i < sc.starts.length; i++) {
          const text = sc.text ? sc.text(i) : "", pos = (e - sc.starts[i]) / sc.ch;
          if (pos < 0 || pos >= text.length) continue;
          const idx = Math.floor(pos), u = pos - idx;
          if (!word.test(text[idx])) break;
          let id, len;
          if (sc.ch > 0.1) {                             // a cjk character: 3 to 6 strokes
            const n = 3 + Math.floor(hash(i, idx) * 4), k = Math.floor(u * n);
            id = i * 1e5 + idx * 10 + k; len = sc.ch / n * 0.8;
          } else {                                       // a word: one stroke, as long as the word takes
            let w0 = idx; while (w0 > 0 && word.test(text[w0 - 1])) w0--;
            let w1 = idx; while (w1 < text.length && word.test(text[w1])) w1++;
            id = i * 1e5 + w0 * 10; len = (w1 - w0) * sc.ch;
          }
          if (id !== last) {
            last = id; const d = Math.min(0.9, Math.max(0.18, len * 0.9));
            S.noise({ ft: "lowpass", f: 700, sweep: rnd(1800, 2600), q: 0.6, a: d * 0.35, d: d * 0.65, v: 0.011, pan: -0.5 + Math.min(1, pos / Math.max(10, text.length)), send: 0.25 });
          }
          break;
        }
      } };
    },
    // tour: the knight's path as a melody, each square a note (further from a1, higher); a step
    // taken back is a muffled low note, a pósa flip a sweep; a chord when the tour closes
    tour(S, sc) {
      let done = -1, steps = null, last = 0;
      S.hook(sc, "draw", function (k) {
        if (this.steps !== steps) { steps = this.steps; done = Math.floor(k); return; }
        const d = Math.min(this.steps.length, Math.floor(k)); if (d === done) return;
        const prev = done; done = d; if (d < prev || d - prev > 3 || d < 1) return;
        const st = this.steps[d - 1], P = st.path, s = P[P.length - 1], c = s % 8, r = s >> 3, pan = (c - 3.5) / 5;
        const now = performance.now(), sk = clamp((now - last) / 300, 0.45, 1); last = now;   // the faster the steps, the softer
        if (st.kind === "back") S.tone(hz(deg(c + (7 - r), 43)), { v: 0.018 * sk, d: 0.25, lp: 700, type: "triangle", pan });
        else if (st.kind === "flip") S.noise({ f: 1200, sweep: 300, q: 1, a: 0.05, d: 0.4, v: 0.018 * sk, pan });
        else S.tone(hz(deg(c + (7 - r), 55)), { v: 0.026 * sk, d: 0.4 * (0.5 + 0.5 * sk), type: "triangle", lp: 2200, pan, send: 0.3 });
        if (d === this.steps.length) chord(S, this.closed ? [55, 62, 67, 71, 74] : [55, 62, 67, 70], { v: 0.022, at: 0.3 });
      });
      return {};
    },
    // earth: the sea, very low, and the air rushing past when the globe is spun; a bell for a new city;
    // a click is a drop in the sea, a thud on land, a crunch on snow, and five places answer in their own way
    earth(S, sc) {
      const sea = S.hiss({ type: "lowpass", f: 450, q: 0.3, v: 0.02, send: 0.35 }), air = S.hiss({ type: "bandpass", f: 700, q: 0.7, send: 0.2 }); let guests, taps = sc.tapped ? sc.tapped.n : 0;
      return { frame(sc, t) {
        const sp = sc.spin ? Math.hypot(sc.spin.l, sc.spin.p) : 0;
        sea.set(400 + 160 * Math.sin(t * 0.21), 0.02 + 0.008 * Math.sin(t * 0.13));
        air.set(500 + sp * 2.5, Math.min(0.05, sp / 720 * 0.08) + (sc.drag ? 0.008 : 0));
        const g = sc.guests ? sc.guests.length : undefined;
        if (guests !== undefined && g !== undefined && g > guests) S.bell(hz(76), { v: 0.03, d: 2.5, send: 0.6 });
        if (g !== undefined) guests = g;
        // a click on the globe: a drop into the sea, a thud on land, a crunch on snow, and the hidden places
        const T = sc.tapped; if (!T || T.n === taps) return; taps = T.n;
        const k = T.kind;
        if (k === "sea") {
          const f = rnd(420, 720);
          S.tone(f, { glide: f * 2.3, gt: 0.07, a: 0.002, d: 0.13, v: 0.05, send: 0.35 });
          S.noise({ f: 1400, q: 1.5, a: 0.001, d: 0.04, v: 0.012 });
          if (Math.random() < 0.6) S.tone(f * 1.6, { glide: f * 3.4, gt: 0.05, a: 0.002, d: 0.08, v: 0.02, at: rnd(0.12, 0.22), send: 0.4 });
        } else if (k === "land") {
          S.tone(105, { glide: 58, a: 0.003, d: 0.18, v: 0.07, lp: 420, send: 0.12 });
          S.noise({ f: 900, q: 1.1, a: 0.002, d: 0.07, v: 0.022, send: 0.1 });
          for (let i = 0; i < 3; i++) S.noise({ f: rnd(2200, 4200), q: 4, a: 0.001, d: 0.015, v: 0.008, at: 0.02 + i * rnd(0.02, 0.04), send: 0.05 });
        } else if (k === "ice") {
          for (let i = 0; i < 6; i++) S.noise({ f: rnd(3000, 6500), q: 3, a: 0.001, d: rnd(0.012, 0.03), v: 0.014, at: i * rnd(0.018, 0.035), send: 0.15 });
          S.tone(80, { glide: 60, d: 0.1, v: 0.03, lp: 300 });
        } else if (k === "nemo") {                      // a sonar ping into nothing, and its echo
          S.bell(hz(86), { v: 0.035, d: 2.4, send: 0.8 });
          S.bell(hz(86), { v: 0.01, d: 2.4, send: 0.9, at: 1.1 });
        } else if (k === "deep") {                      // a drop that keeps sinking
          S.tone(900, { glide: 55, gt: 2.4, a: 0.003, d: 2.6, v: 0.05, send: 0.5 });
          S.noise({ f: 300, ft: "lowpass", a: 0.4, d: 2.2, v: 0.03, sweep: 90, send: 0.4 });
        } else if (k === "summit") {                    // thin air
          S.noise({ f: 1100, q: 6, a: 0.5, d: 2.2, v: 0.04, sweep: 600, send: 0.5 });
          S.noise({ f: 1700, q: 8, a: 0.8, d: 1.8, v: 0.02, sweep: 2300, send: 0.5 });
        } else if (k === "salt") {                      // a drop that bobs back up
          S.tone(500, { glide: 900, gt: 0.08, a: 0.002, d: 0.12, v: 0.04, send: 0.3 });
          [0.3, 0.6, 0.9].forEach((at, i) => S.tone(330 - i * 20, { glide: 400 - i * 20, gt: 0.2, a: 0.04, d: 0.22, v: 0.016 / (i + 1), at, send: 0.3 }));
        } else if (k === "null") {                      // a blip from nowhere
          [0, 0.09, 0.18].forEach((at, i) => S.tone([880, 660, 440][i], { type: "square", a: 0.002, d: 0.06, v: 0.012, lp: 3000, at, send: 0.1 }));
        }
      } };
    },
    // sand: a hush of falling grains, louder the more cells are toppling, and a grain of your own as a
    // small knock, with a low bell under it when it brings down a thousand
    sand(S, sc) {
      const fall = S.hiss({ type: "bandpass", f: 1800, q: 0.5, send: 0.3 }); let was = null, av = null, rung = null;
      return { frame() {
        if (!sc.b) return;
        const T = sc.b.topples, k = was === null || T < was ? 0 : T - was; was = T;
        const u = Math.min(1, Math.log10(1 + k) / 5); fall.set(900 + 2200 * u, 0.018 * u * u, 0.12);
        if (sc.av && sc.av !== av) S.knock(hz(76), { v: 0.02 });
        av = sc.av;
        if (av && av.one && av !== rung && T - av.from >= 1000) { rung = av; S.bell(hz(45), { v: 0.025, d: 3, send: 0.6 }); }
      } };
    },
    // domino: each step sets its new pairs down, higher the more there are, until they run into a patter,
    // and a bell when the circle closes
    domino(S, sc) {
      const patter = S.hiss({ type: "bandpass", f: 2600, q: 0.8, send: 0.25 }); let n = 0;
      return { frame() {
        if (!sc.D) return;
        const k = sc.n; if (k === n) { patter.set(2600, 0, 0.25); return; }
        if (k > n) { if (k <= 30) S.knock(hz([57, 60, 62, 64, 67, 69][sc.D[0].T.made % 6]), { v: 0.02 }); else patter.set(2200 + 8 * k, 0.012, 0.05); }
        if (k === sc.N && n) S.bell(hz(57), { v: 0.02, d: 3, send: 0.6 });
        n = k;
      } };
    },
    // ruin: the ball going round the wheel each spin; a thud for each bust, a bell for each winner
    ruin(S) {
      let spin = null, ends = [];
      return { frame(sc) {
        if (!sc.players || sc.spin === spin) return;
        if (spin === null || sc.spin < spin) { spin = sc.spin; ends = sc.players.map((p) => p.end); return; }
        spin = sc.spin;
        if (sc.players.some((p) => !p.end) && S.gate("ball", 80)) S.noise({ f: rnd(4800, 6500), q: 5, a: 0.001, d: 0.012, v: 0.009, pan: Math.sin(sc.spin * 0.7) * 0.6, send: 0.1 });
        sc.players.forEach((p, i) => {
          if (p.end && !ends[i]) {
            if (p.end === "bust") S.tone(hz(p.mart ? 31 : 38), { glide: hz(p.mart ? 26 : 33), v: p.mart ? 0.05 : 0.025, d: 0.45, lp: 500, send: 0.2, pan: rnd(-0.4, 0.4) });
            else S.bell(hz(deg(i % 10, 72)), { v: 0.018, d: 1.4, pan: rnd(-0.5, 0.5), send: 0.5 });
          }
          ends[i] = p.end;
        });
      } };
    },
    // ulam: primes plucked as the spiral reaches them (last digit picks the note, ring the octave),
    // one at a time and no faster than one every ~0.2 s, so the early rush stays a melody; euler's
    // primes ring like bells; once the spiral outruns that, a sparse high shimmer
    ulam(S) {
      let shown = 0, t0, tgt; const pad = S.drone(hz(45), { send: 0.5 }), DIG = { 1: 0, 3: 1, 7: 2, 9: 3, 2: 4, 5: 4 };
      const pluck = (p, at, v) => {
        const ring = Math.ceil((Math.sqrt(p) - 1) / 2), m = deg((DIG[p % 10] || 0) + (ring % 4) * 2, 60);
        if (EULER.has(p)) S.bell(hz(m + 12), { v: 0.012, d: 1.6, at, send: 0.5 }); else S.tone(hz(m), { v, d: 0.35, type: "triangle", lp: 2200, at, send: 0.3, pan: rnd(-0.5, 0.5) });
      };
      return { frame(sc, t) {
        if (sc.t0 == null) return;
        if (sc.t0 !== t0) { t0 = sc.t0; shown = 0; }
        const e = Math.max(0, t - sc.t0), now = Math.min(sc.N, Math.floor(40 * Math.pow(e, 2.2)));
        if (now > shown) {
          if (now - shown < 300) {
            const ps = []; for (let n = shown + 1; n <= now; n++) if (isPrime(n)) ps.push(n);
            const eu = ps.find((p) => EULER.has(p));
            if (ps.length && S.gate("sp", eu ? 200 : ps.length > 3 ? 260 : 190)) pluck(eu || ps[ps.length - 1], 0, ps.length > 3 ? 0.008 : 0.012);
          } else if (S.gate("sp", 320)) S.tone(hz(deg((Math.random() * 10) | 0, 79)), { v: 0.004, d: 0.3, send: 0.5, pan: rnd(-0.7, 0.7) });
        }
        shown = now;
        pad.set(null, Math.min(0.005, Math.log10(now + 1) * 0.0011), 0.5);
        if (tgt !== undefined && sc.target !== tgt) S.noise({ ft: "lowpass", f: 300, sweep: 1500, q: 0.7, a: 0.6, d: 1.4, v: 0.014, send: 0.6 });
        tgt = sc.target;
      } };
    },
    // anagram: the letters flutter up and land one by one, each a little higher, so the new phrase
    // arrives as a run up the scale
    anagram(S) {
      const st = new WeakMap();
      return { frame(sc, t) {
        (sc.rows || []).forEach((R, ri) => {
          if (R.t0 === null || !R.tiles) return;
          const e = t - R.t0, u = clamp((e - 2.5) / 2.2, 0, 1), L = Math.max(R.A.n, R.B.n), pan = sc.wide ? (R.side ? 0.45 : -0.45) : 0;
          let s = st.get(R);
          if (!s || s.tiles !== R.tiles) { s = { tiles: R.tiles, landed: 0, lifted: false, fresh: e < 2.6 }; st.set(R, s); }
          if (!s.fresh) return;
          if (u > 0 && !s.lifted) { s.lifted = true; S.noise({ f: 1500, sweep: 4000, q: 0.8, a: 0.15, d: 0.4, v: 0.012, pan, send: 0.2 }); }
          let n = 0; for (const T of R.tiles) if ((u - (R.A.at[T.i] / L) * 0.35) / 0.65 >= 1) n++;
          while (s.landed < n) { s.landed++; S.knock(hz(deg(s.landed + ri * 2, 67)), { v: 0.03, pan, at: (s.landed % 3) * 0.015 }); }
        });
      } };
    },
    // dragon: each generation of folding is a step up the scale with a paper rustle; a chord when done
    dragon(S) {
      let gen, C;
      return { frame(sc) {
        if (!sc.C) return;
        if (sc.C !== C) { C = sc.C; gen = sc.gen; return; }
        if (sc.gen === gen) return;
        gen = sc.gen;
        S.tone(hz(deg(gen, 48)), { type: "triangle", v: 0.03, d: 1.6, lp: 2000, send: 0.5 });
        S.noise({ f: 3000, sweep: 900, q: 0.6, a: 0.02, d: 0.3, v: 0.01, send: 0.1 });
        if (gen >= C.gens) chord(S, [48, 55, 60, 64, 67], { v: 0.02, at: 0.4, d: 3 });
      } };
    },
    // zeta: a tone that follows |ζ| down as the curve nears 0 and goes quiet there; a clear bell
    // for every zero it passes through, a muffled one for the near misses off the line
    zeta(S) {
      const d = S.drone(220, { type: "triangle", lp: 1200, send: 0.3 }); const seen = new WeakSet(); let first = true;
      return { frame(sc) {
        const P = sc.P; if (!P || !P.re) return;
        const i = clamp(Math.floor(sc.t / 0.01), P.i0 || 0, P.n - 1) - (P.i0 || 0), re = P.re[i], im = P.im[i], m = Math.hypot(re, im) * (sc.zoom || 1);   // |ζ| as drawn, so the pitch keeps moving as the view zooms out
        const k = 1 - (sc.fade || 0);                 // fades out with the picture at the top of the climb
        d.set(hz(45 + Math.min(24, m * 8)), k * (0.004 + Math.min(0.022, m * 0.011)), 0.08); d.pan(clamp(re / 3, -0.8, 0.8));
        for (const f of sc.flash || []) if (!seen.has(f)) { seen.add(f); if (!first) { if (f.m < 0.02) S.bell(hz(81), { v: 0.035, d: 2, send: 0.5 }); else S.bell(hz(69), { v: 0.02, d: 0.8, lp: 900, send: 0.3 }); } }
        first = false;
      } };
    },
    // numerals: a clock's tick and tock, a low bell on the minute; counting aloud, a note per second
    numerals(S) {
      let sec = null;
      return { frame(sc) {
        if (sc.sec === sec || sc.sec < 0) return;
        const first = sec === null; sec = sc.sec; if (first) return;
        if (sc.mode) S.tone(hz(deg(sec % 8, 64)), { v: 0.025, d: 0.5, type: "triangle", lp: 2200, send: 0.3 });
        else { S.noise({ f: sec % 2 ? 2300 : 1700, q: 6, a: 0.001, d: 0.03, v: 0.08, send: 0.12 }); if (sec === 0) S.bell(hz(57), { v: 0.04, d: 3, send: 0.6 }); }
      } };
    },
    // strata: the gas as a low hush, a pot on the stove. more heat doesn't brighten it, it makes it
    // roll: a warm burner drone comes up underneath and soft low bubbles rise, faster as it boils.
    // a vent is a puff that rises for the light gases and sinks for the heavy ones
    strata(S) {
      const gas = S.hiss({ type: "lowpass", f: 320, q: 0.3, v: 0.02, send: 0.3 }), burn = [S.drone(hz(36), { type: "triangle", lp: 420, send: 0.4, pan: -0.2 }), S.drone(hz(43) * 1.003, { type: "triangle", lp: 420, send: 0.4, pan: 0.2 })];
      let ring;
      return { frame(sc, t) {
        const h = sc.heat || 0;
        gas.set([320, 480, 640][h] + 40 * Math.sin(t * 0.3), [0.02, 0.022, 0.022][h]);
        const sw = 0.75 + 0.25 * Math.sin(t * [0.4, 0.9, 1.7][h]);
        burn.forEach((d, i) => d.set(null, [0, 0.006, 0.011][h] * (i ? 1 - sw * 0.4 : sw), 0.3));
        if (h && Math.random() < [0, 0.04, 0.12][h] && S.gate("bub", [0, 180, 70][h])) {
          const f = hz(rnd(48, 60)), pan = rnd(-0.6, 0.6);
          S.tone(f, { glide: f * rnd(1.3, 1.6), a: 0.008, d: rnd(0.08, 0.16), v: rnd(0.008, 0.016), lp: 700, pan, send: 0.35 });
        }
        if (ring !== undefined && sc.ring && sc.ring !== ring) {
          const up = sc.ring.k < 2, pan = clamp(sc.ring.x / sc.w * 1.4 - 0.7, -0.7, 0.7);
          S.noise({ ft: "lowpass", f: up ? 300 : 1100, sweep: up ? 1100 : 280, q: 0.7, a: 0.06, d: 0.8, v: 0.04, pan, send: 0.4 });
          S.tone(hz(up ? 67 : 43), { glide: hz(up ? 79 : 36), a: 0.05, d: 0.6, v: 0.012, lp: 1500, pan, send: 0.4 });
        }
        ring = sc.ring;
      } };
    },
    // penrose: a quiet bed of root and fifth, and a chime for every deflation. the chime is a dyad
    // whose interval is the next ratio of fibonacci numbers, 2/1, 3/2, 5/3, 8/5, 13/8, ..., the
    // consonances that close in on φ, so the zoom walks toward the golden ratio by ear. while the
    // new edges fade in, the odd soft pluck: a fat tile's note about φ times as often as a thin one's
    penrose(S) {
      const R = hz(50), bed = [S.drone(hz(38), { type: "triangle", lp: 500, send: 0.6, pan: -0.2 }), S.drone(hz(45) * 1.002, { type: "triangle", lp: 600, send: 0.6, pan: 0.2 })];
      const FIB = [1, 1, 2, 3, 5, 8, 13, 21, 34], FAT = [74, 78, 81], THIN = [69, 71, 76];
      let n = 1, lf = null, first = true;
      return { frame(sc, t) {
        const f = sc.f || 0;
        bed[0].set(null, 0.009 + 0.002 * Math.sin(t * 0.25), 0.5); bed[1].set(null, 0.006 + 0.002 * Math.sin(t * 0.19 + 1), 0.5);
        if (lf !== null && f < lf - 0.5) {
          n = n >= FIB.length - 2 ? 1 : n + 1;
          const lo = R * (n % 2 ? 1 : 1.5), r = FIB[n + 1] / FIB[n];
          S.bell(lo, { v: 0.022, d: 3.2, send: 0.6, pan: -0.25 });
          S.bell(lo * r, { v: 0.018, d: 3.2, at: 0.18, send: 0.6, pan: 0.25 });
        }
        lf = f;
        if (!first && f < 0.8 && Math.random() < 0.012 && S.gate("pen", 900)) {
          const fat = Math.random() < (Math.sqrt(5) - 1) / 2, set = fat ? FAT : THIN;
          S.tone(hz(set[Math.floor(Math.random() * 3)]), { type: "triangle", v: 0.012, a: 0.01, d: 1.4, lp: 1800, pan: rnd(-0.6, 0.6), send: 0.55 });
        }
        first = false;
      } };
    },
    // perlin: one tone per octave of noise, each twice the pitch and half as loud, each one's
    // loudness steered by the noise itself; a tap plays the value under it
    perlin(S, sc) {
      const o = [0, 1, 2, 3, 4].map((k) => S.drone(hz(57 + 12 * k) * (k ? 1.002 : 1), { send: 0.35, pan: k % 2 ? 0.3 : -0.3 })); let probe;
      return { frame(sc2, t) {
        const n = sc.oct || 1;
        o.forEach((d, k) => { const nv = sc.noise1 ? sc.noise1(t * 0.3 * (k + 1), 3.7 + k * 1.3, k) : 0; d.set(null, k < n ? 0.014 * Math.pow(0.5, k) * clamp(0.55 + 0.9 * nv, 0.1, 1.2) : 0, 0.15); });
        if (probe !== undefined && sc.probe && sc.probe !== probe && sc.noise1 && sc.L) {
          const v = sc.noise1(sc.probe[0] / sc.L, sc.probe[1] / sc.L, 0);
          S.tone(hz(69) * Math.pow(2, clamp(v, -1, 1)), { v: 0.03, d: 1, type: "triangle", lp: 2400, send: 0.4, pan: clamp(sc.probe[0] / sc.w * 1.4 - 0.7, -0.7, 0.7) });
        }
        probe = sc.probe;
      } };
    },
    // queens: a note for each safe square tried, a muffled tap for one under attack, a falling note
    // for each step back, and a soft chord for a solution. when the search runs faster than a person
    // can follow (run, fly), the notes give way to one low hum that follows how deep the search is,
    // and solutions ring rarer and quieter the faster they come
    queens(S) {
      let steps = null, sols = 0, hum = null, busy = 0;
      return { frame(sc) {
        if (steps === null || sc.steps < steps) { steps = sc.steps; sols = sc.sols ? sc.sols.length : 0; return; }
        const n = sc.steps - steps; steps = sc.steps;
        busy = busy * 0.9 + (n > 2 ? 0.1 : 0);                  // ~1 while running fast, fades in a second or so
        if (busy > 0.3) {
          if (!hum) hum = S.drone(hz(45), { type: "triangle", lp: 700, send: 0.45 });
          const d = sc.state && sc.state.cols ? sc.state.cols.length : 0;
          hum.set(hz(deg(d, 45)), 0.0045 * Math.min(1, busy), 0.12);
        } else if (hum) hum.set(null, 0, 0.3);
        if (!n) return;
        const st = sc.state;
        if (sc.sols.length > sols) {
          sols = sc.sols.length;
          const fast = n > 2, gap = n > 10 ? 1400 : fast ? 700 : 0;
          if (!gap || S.gate("qsol", gap)) chord(S, [60, 64, 67, 72].map((m) => m + (sols % 5) * 2), { v: n > 10 ? 0.0055 : fast ? 0.0075 : 0.011, d: 1.4, strum: 0.04 });
          return;
        }
        if (n > 2) return;
        if (st.kind === "try") {
          if (st.by < 0) S.tone(hz(deg(st.c + st.r, 60)), { v: 0.03, d: 0.25, type: "triangle", lp: 2400, pan: (st.c - 3.5) / 5, send: 0.2 });
          else S.noise({ f: 800, q: 4, d: 0.03, v: 0.022, pan: (st.c - 3.5) / 5 });
        } else if (st.kind === "back") S.tone(hz(deg(st.r, 52)), { glide: hz(deg(st.r, 52) - 3), v: 0.024, d: 0.25, lp: 900 });
      } };
    },
    // squares: queens on top, the knight's tour below, each with its own voice
    squares(S) {
      const P = window.RLParts || {}, q = P.queens ? VOICES.queens(S, P.queens) : {};
      if (P.tour) VOICES.tour(S, P.tour);
      return { frame() { if (q.frame && P.queens) q.frame(P.queens); } };
    },
    // palimpsest: vellum scraped: a dry rasp that follows the stylus
    palimpsest(S, sc) {
      const h = S.hiss({ type: "bandpass", f: 1800, q: 0.9, send: 0.15 }); let act = 0, lx = null;
      S.hook(sc, "scrape", (x, y, s) => { act = Math.min(1, act + (lx === null ? 0 : Math.min(0.3, Math.abs(x - lx) / 80)) * (s || 1) + 0.03); lx = x; });
      return { frame() { act *= 0.85; h.set(1300 + 1800 * act, 0.03 * act, 0.05); } };
    },
    // thermal: a camera's fan and mains hum, the odd crackle of a torn line, a beep when the palette changes
    thermal(S) {
      const fan = S.hiss({ type: "bandpass", f: 190, q: 0.8, v: 0.014, send: 0.1 }), hum = S.drone(60, { v: 0.008, send: 0 }), hum3 = S.drone(180, { v: 0.003, send: 0 });
      return {
        tick(t) { fan.set(185 + 10 * Math.sin(t * 0.7), null); if (Math.random() < 0.12) S.noise({ f: 4500, q: 0.8, a: 0.001, d: rnd(0.01, 0.04), v: 0.01, pan: rnd(-0.6, 0.6), send: 0 }); },
        tap() { S.tone(1760, { v: 0.02, d: 0.06, send: 0.1 }); S.tone(2349, { v: 0.02, d: 0.08, at: 0.09, send: 0.1 }); },
      };
    },
  };
  // anything new without a voice of its own: a quiet two-note pad, so no background is silent
  const fallback = (S) => { S.drone(hz(45), { v: 0.008, lp: 600, send: 0.5 }); S.drone(hz(52), { v: 0.005, type: "triangle", lp: 600, send: 0.5 }); return {}; };

  // ---------- running a voice ----------
  const ACH = { tonnetz: "sound", pendulums: "chime" };
  const scenes = () => window.RLScenes || {};
  function wrapFrames() {                       // every scene's frame reports to the voice playing for it
    const all = scenes();
    for (const k in all) {
      const sc = all[k]; if (!sc || typeof sc.frame !== "function" || sc.frame._rl) continue;
      const orig = sc.frame;
      const w = function (t) { const r = orig.apply(this, arguments); if (cur && cur.sc === this && cur.v.frame && running()) { try { cur.v.frame(this, t); } catch (e) {} } return r; };
      w._rl = true; sc.frame = w;
    }
  }
  function startVoice(name) {
    wrapFrames();
    const sc = scenes()[name] || null, S = kit(name);
    let v = {};
    try { v = (VOICES[name] || fallback)(S, sc) || {}; } catch (e) { v = {}; }
    cur = { name, sc, S, v };
    clearInterval(ticker); ticker = setInterval(() => { if (cur && cur.v.tick && running()) { try { cur.v.tick(ctx.currentTime); } catch (e) {} } }, 100);
    if (ACH[name] && window.RLAch) RLAch.unlock(ACH[name]);
    heard(name);
  }
  function stopVoice() { if (!cur) return; cur.S.stop(); cur = null; clearInterval(ticker); ticker = 0; }
  function heard(name) {
    let h = []; try { h = JSON.parse(store("rl-heard") || "[]"); } catch (e) { h = []; }
    if (!h.includes(name)) { h.push(name); store("rl-heard", JSON.stringify(h)); }
    if (h.length >= 10 && window.RLAch) RLAch.unlock("earful");
  }

  function sync() {
    const name = root.dataset.bg, play = on && ctx && name && !root.classList.contains("still") && !document.hidden;
    if (cur && (!play || cur.name !== name)) stopVoice();
    if (play && !cur) startVoice(name);
    if (ctx) { const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(on ? LEVEL * vol * vol : 0, t, 0.08); }
  }
  // the first click or key of the page lets a remembered "on" actually start
  function wake() {
    if (!on) return;
    if (!init()) return;
    if (ctx.state !== "running") ctx.resume().then(sync, () => {});
    sync();
  }
  ["pointerdown", "keydown", "touchend"].forEach((ev) => window.addEventListener(ev, wake, { capture: true, passive: true }));
  // a click on the background itself, for voices that answer one
  window.addEventListener("pointerdown", (e) => {
    if (!cur || !cur.v.tap || root.classList.contains("still") || !e.target.closest || e.target.closest("a,button,input,textarea,select,label,.panel,header,.scene-ctl,.toast,#picker")) return;
    setTimeout(() => { if (cur && cur.v.tap && running()) cur.v.tap(e); }, 0);
  });
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["data-bg", "class"] });
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {}); else if (on) ctx.resume().then(sync, () => {});
    sync();
  });

  // ---------- the switch, in the header next to motion ----------
  let btn = null, knob = null;
  function label() {
    if (!btn) return;
    btn.innerHTML = "sound<span class=\"sw\">: " + (on ? "on" : "off") + "</span>";
    btn.setAttribute("aria-pressed", String(on));
    if (knob) knob.hidden = !on;
  }
  function setVolume(v) {
    vol = clamp01(v); store("rl-volume", vol.toFixed(2));
    if (knob && +knob.value !== Math.round(vol * 100)) knob.value = Math.round(vol * 100);
    if (knob) knob.setAttribute("aria-valuetext", Math.round(vol * 100) + "%");
    sync();
  }
  function set(v) {
    on = v;
    if (on) { if (!init()) { on = false; label(); return; } ctx.resume().then(sync, () => {}); if (window.RLAch) RLAch.unlock("listen"); }
    sync(); label();
  }
  function mount() {
    const motion = document.getElementById("motion-toggle");
    if (!motion || !AC) return;
    btn = document.createElement("button");
    btn.id = "sound-toggle"; btn.type = "button"; btn.title = "turn the sound on or off. each background has its own";
    knob = document.createElement("input");
    knob.id = "sound-volume"; knob.type = "range"; knob.min = "0"; knob.max = "100"; knob.step = "1";
    knob.value = String(Math.round(vol * 100)); knob.title = "volume"; knob.setAttribute("aria-label", "volume");
    knob.setAttribute("aria-valuetext", knob.value + "%");
    motion.after(btn); btn.after(knob); label();
    btn.addEventListener("click", () => set(!on));
    knob.addEventListener("input", () => setVolume(knob.value / 100));
    // keep keys typed on the slider from reaching the site's shortcuts (b, m, ...)
    knob.addEventListener("keydown", (e) => { if (e.key !== "Escape") e.stopPropagation(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();

  window.RLSound = {
    get on() { return on; },
    set,
    get volume() { return vol; },
    set volume(v) { setVolume(v); },
    // the kit, for a scene that plays its own sound, while that scene is the one sounding
    live(name) { return cur && cur.name === name && cur.S.alive && running() ? cur.S : null; },
    // for testing: how loud the output is right now, in dBFS (rms over the last ~40 ms)
    level() { if (!meter) return -Infinity; const a = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(a); let s = 0, pk = 0; for (const v of a) { s += v * v; pk = Math.max(pk, Math.abs(v)); } return { rms: 10 * Math.log10(s / a.length + 1e-12), peak: 20 * Math.log10(pk + 1e-12) }; },
  };
})();
