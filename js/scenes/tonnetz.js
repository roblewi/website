/*
 * tonnetz: euler's lattice of notes. along a row each step is a fifth, up-right is a major
 * third, so every triangle is a triad (point-up major, point-down minor). a chord walk moves
 * to a neighbouring triangle each beat: P (parallel), R (relative) or L (leading-tone),
 * the neo-riemannian moves. click or tap a triangle to send the walk there.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "tonnetz", BG = "#07060a";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const NOTES = ["C", "D♭", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
  const MAJ_RN = ["I", "♭II", "II", "♭III", "III", "IV", "♯IV", "V", "♭VI", "VI", "♭VII", "VII"];
  const PASTEL = [[255, 196, 120], [255, 140, 150], [250, 220, 160], [235, 120, 110]];   // brass and rose
  // the palette drifts: every color is turned round the hue wheel by an angle that wanders slowly
  // over a few minutes, so brass and rose pass through ember, plum, and dusk blue and come back
  function hueTurn(c, deg) {
    const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), k = 1 / 3, q = Math.sqrt(k);
    const m = (i, j) => (i === j ? cs + (1 - cs) * k : (1 - cs) * k + ((j - i + 3) % 3 === 1 ? -1 : 1) * q * sn);
    return [0, 1, 2].map((i) => Math.max(0, Math.min(255, Math.round(c[0] * m(i, 0) + c[1] * m(i, 1) + c[2] * m(i, 2)))));
  }
  const drift = (t) => -45 * (1 - Math.cos(t / 23)) - 40 * (1 - Math.cos(t / 71));   // 0 down to about -170°: brass to ember, rose, plum, dusk blue, and back

  // ---------- sound: through the site's sound switch (js/sound.js); each chord is a soft voiced triad ----------
  // the three upper voices each go to the nearest note of the next chord, whichever way of sharing them out
  // moves least. so P, L, and R do what they do on the lattice: two voices hold and one steps, by a semitone
  // for P and L and a whole tone for R. a voice that wanders out of range goes up or down an octave
  const ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], LOW = 52, HIGH = 76;
  const triad = (C) => [C.root, (C.root + (C.major ? 4 : 3)) % 12, (C.root + 7) % 12];
  function lead(from, C) {
    const want = triad(C), near = (m, q) => m + ((((q - m) % 12) + 18) % 12) - 6;
    if (!from) return want.map((q) => 60 + ((q + 5) % 12) - 5).sort((a, b) => a - b);
    let best = null, cost = Infinity;
    for (const o of ORDERS) { const v = from.map((m, i) => near(m, want[o[i]])), c = v.reduce((a, m, i) => a + Math.abs(m - from[i]), 0); if (c < cost) { cost = c; best = v; } }
    return best.map((m) => (m < LOW ? m + 12 : m > HIGH ? m - 12 : m));
  }
  const audio = {
    voices: null,
    note(S, midi, t, len, vel) {
      const c = S.ctx, f = 440 * Math.pow(2, (midi - 69) / 12), g = S.route(0, 0.45);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
      const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2200; lp.connect(g);
      for (const [type, det] of [["triangle", -4], ["sine", 5]]) {
        const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det;
        o.connect(lp); o.start(t); o.stop(t + len + 0.05); if (type === "sine") o.onended = g._free;
      }
    },
    chord(C) {
      const S = window.RLSound && RLSound.live(NAME); if (!S) return;
      const t = S.ctx.currentTime + 0.02, r = 48 + C.root;
      this.voices = lead(this.voices, C);
      const L = Math.min(1, 1.3 / SPEEDS[scene.speed]);           // faster tempo, shorter notes, so chords don't smear
      this.note(S, r - 12, t, 2.4 * L, 0.014);                     // bass
      this.voices.slice().sort((a, b) => a - b).forEach((m, i) => this.note(S, m, t + i * 0.035, 2.0 * L, 0.011));   // a gentle strum
    },
  };
  const BEAT = 1.6;
  const SPEEDS = [0.25, 0.5, 1, 2, 4];                 // tempo: chords per beat of 1.6 s
  const pc = (i, j) => (((7 * i + 4 * j) % 12) + 12) % 12;
  // triangle {i, j, up}: up has corners (i,j) (i+1,j) (i,j+1); down has (i+1,j) (i,j+1) (i+1,j+1)
  const corners = (T) => (T.up ? [[T.i, T.j], [T.i + 1, T.j], [T.i, T.j + 1]] : [[T.i + 1, T.j], [T.i, T.j + 1], [T.i + 1, T.j + 1]]);
  const chord = (T) => (T.up ? { root: pc(T.i, T.j), major: true } : { root: pc(T.i, T.j + 1), major: false });
  const name = (c) => NOTES[c.root] + (c.major ? "" : "m");
  const numeral = (c) => { const r = MAJ_RN[c.root]; return c.major ? r : r.replace(/[IV]+/, (m) => m.toLowerCase()); };
  function neighbours(T) {
    return T.up
      ? [{ i: T.i, j: T.j, up: false }, { i: T.i - 1, j: T.j, up: false }, { i: T.i, j: T.j - 1, up: false }]
      : [{ i: T.i, j: T.j, up: true }, { i: T.i + 1, j: T.j, up: true }, { i: T.i, j: T.j + 1, up: true }];
  }
  function move(a, b) {          // which neo-riemannian move takes chord a to chord b
    const A = chord(a), B = chord(b), M = A.major ? A : B, m = A.major ? B : A;
    if (m.root === M.root) return "P";
    if (m.root === (M.root + 9) % 12) return "R";
    return "L";
  }

  const scene = {
    accent: "#ffc478", bg: "#0b0809",
    speed: 2, lead,
    // a new window size: the walk lives on the lattice, so only the lattice's size and center move
    resize(x, w, h) {
      if (!this.cur) return this.setup(x, w, h);
      const [cx, cy] = this.center(this.cur), fx = cx / this.w, fy = cy / this.h;   // the current chord keeps its place on screen
      this.x = x; this.w = w; this.h = h;
      this.s = Math.max(58, Math.min(w, h) / 7.2);
      this.ox = w / 2; this.oy = h / 2;
      const [nx, ny] = this.center(this.cur); this.ox += fx * w - nx; this.oy += fy * h - ny;
    },
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h;
      this.s = Math.max(58, Math.min(w, h) / 7.2);
      this.ox = w / 2; this.oy = h / 2;
      const i0 = Math.round((w * (Math.random() < 0.5 ? 0.12 : 0.85) - this.ox) / this.s);
      this.cur = { i: i0, j: 0, up: true }; this.trail = []; this.tLast = null; this.hist = [name(chord(this.cur))];
      this.target = null;
    },
    pos(i, j) { return [this.ox + (i + j / 2) * this.s, this.oy - j * this.s * 0.866]; },
    center(T) { const c = corners(T).map(([i, j]) => this.pos(i, j)); return [(c[0][0] + c[1][0] + c[2][0]) / 3, (c[0][1] + c[1][1] + c[2][1]) / 3]; },
    step(t) {
      const opts = neighbours(this.cur);
      let pick;
      if (this.target && ++this.tsteps > 40) this.target = null;
      if (this.target) {          // head for a tapped triangle, one move at a time
        const [tx, ty] = this.center(this.target);
        pick = opts.reduce((b, o) => { const [cx, cy] = this.center(o); const d = Math.hypot(cx - tx, cy - ty); return d < b.d ? { o, d } : b; }, { d: Infinity }).o;
        if (pick.i === this.target.i && pick.j === this.target.j && pick.up === this.target.up) this.target = null;
      } else {                    // wander, but lean back towards the middle and avoid undoing the last move
        const prev = this.trail.length ? this.trail[this.trail.length - 1].T : null;
        const scored = opts.map((o) => {
          const [cx, cy] = this.center(o);
          const off = Math.max(0, Math.abs(cx / this.w - 0.5) - 0.4) * 8 + Math.max(0, Math.abs(cy / this.h - 0.5) - 0.36) * 8;
          const back = prev && prev.i === o.i && prev.j === o.j && prev.up === o.up ? 0.6 : 0;
          return { o, sc: Math.random() - off * 2.2 - back };
        });
        pick = scored.sort((a, b) => b.sc - a.sc)[0].o;
      }
      this.trail.push({ T: this.cur, t, mv: move(this.cur, pick), k: (this.steps = (this.steps || 0) + 1) % PASTEL.length });   // a running count: trail.length stops changing once the trail is full
      if (this.trail.length > 40) this.trail.shift();
      this.hist.push(move(this.cur, pick) + " " + name(chord(pick)));
      if (this.hist.length > 9) this.hist.shift();
      this.cur = pick; this.tLast = t;
      audio.chord(chord(pick));
    },
    tri(T) { const c = corners(T).map(([i, j]) => this.pos(i, j)); const x = this.x; x.beginPath(); x.moveTo(...c[0]); x.lineTo(...c[1]); x.lineTo(...c[2]); x.closePath(); },
    draw(t) {
      const { x, w, h, s } = this;
      x.fillStyle = "#0b0809"; x.fillRect(0, 0, w, h);
      const J = Math.ceil(h / (s * 0.866) / 2) + 2, I = Math.ceil(w / s / 2) + J + 2;
      // lattice edges
      x.strokeStyle = "rgba(200,160,140,0.14)"; x.lineWidth = 1; x.beginPath();
      for (let j = -J; j <= J; j++) for (let i = -I; i <= I; i++) {
        const [ax, ay] = this.pos(i, j);
        if (ax < -s * 2 || ax > w + s * 2) continue;
        for (const [di, dj] of [[1, 0], [0, 1], [-1, 1]]) { const [bx, by] = this.pos(i + di, j + dj); x.moveTo(ax, ay); x.lineTo(bx, by); }
      }
      x.stroke();
      // trail of recent chords, fading
      const hue = drift(t);
      for (const tr of this.trail) {
        const age = t - tr.t, a = Math.max(0, 0.32 - age * 0.012);
        if (a <= 0) continue;
        const c = hueTurn(PASTEL[tr.k], hue + (tr.k % 2 ? 12 : -12)); this.tri(tr.T); x.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`; x.fill();
      }
      // current chord
      const since = this.tLast === null ? 1 : Math.min(1, (t - this.tLast) / 0.35), cc = hueTurn([255, 190, 110], hue), ce = hueTurn([255, 196, 120], hue);
      this.tri(this.cur); x.fillStyle = `rgba(${cc},${(0.22 + 0.33 * since).toFixed(3)})`; x.fill();
      x.strokeStyle = `rgba(${ce},0.9)`; x.lineWidth = 2; x.stroke();
      if (!this.accAt || t - this.accAt > 2) { this.accAt = t; document.documentElement.style.setProperty("--hot", `rgb(${ce})`); }
      const lit = corners(this.cur).map(([i, j]) => i + "," + j);
      // note names on every node
      x.textAlign = "center"; x.textBaseline = "middle";
      for (let j = -J; j <= J; j++) for (let i = -I; i <= I; i++) {
        const [px, py] = this.pos(i, j);
        if (px < -20 || px > w + 20 || py < -20 || py > h + 20) continue;
        const on = lit.includes(i + "," + j);
        x.fillStyle = "#0b0809"; x.beginPath(); x.arc(px, py, s * 0.2, 0, 7); x.fill();
        x.strokeStyle = on ? "rgba(255,236,210,0.85)" : "rgba(200,160,140,0.3)"; x.lineWidth = on ? 1.5 : 1; x.stroke();
        x.fillStyle = on ? "rgba(242,239,230,0.95)" : "rgba(185,179,166,0.45)";
        x.font = `${on ? "700 " : ""}${Math.round(s * 0.17)}px ${SERIF}`;
        x.fillText(NOTES[pc(i, j)], px, py + 1);
      }
      // the chord, its numeral in C, and the last few moves
      const c = chord(this.cur), lx = Math.max(14, w * 0.02), fs = Math.max(12, Math.min(15, h * 0.017));
      x.textAlign = "left"; x.textBaseline = "alphabetic";
      x.font = `${fs}px ${MONO}`;
      x.fillStyle = "rgba(11,8,9,0.85)"; x.fillRect(0, h - fs * 6.6, Math.max(lx + x.measureText(this.hist.join(" → ")).width + 16, 260), fs * 6.6);
      x.font = `italic ${Math.round(fs * 2.4)}px ${SERIF}`; x.fillStyle = "rgba(242,239,230,0.85)";
      x.fillText(`${NOTES[c.root]} ${c.major ? "major" : "minor"}`, lx, h - fs * 4.2);
      x.font = `${fs}px ${MONO}`; x.fillStyle = `rgba(${ce},0.85)`;
      x.fillText(`${numeral(c)} in C`, lx, h - fs * 2.6);
      x.fillStyle = "rgba(185,179,166,0.5)";
      x.fillText(this.hist.join(" → "), lx, h - fs * 1.2);
    },
    frame(t) {
      if (this.tLast === null) this.tLast = t;
      this.tNow = t;
      if (this.hold && t < this.hold && t >= this.hold - 2) { this.draw(t); return; }   // let a tapped chord ring before the walk sets off
      const beat = BEAT / SPEEDS[this.speed];
      if (t - this.tLast > (this.target ? Math.min(beat, BEAT * 0.4) : beat) || t < this.tLast) this.step(t);
      this.draw(t);
    },
    still() {
      for (let k = 0; k < 7; k++) this.step(k * BEAT);
      this.draw(7 * BEAT + 1);
    },
    tap(px, py) {                 // find the triangle under the pointer
      const j = Math.floor((this.oy - py) / (this.s * 0.866)), fi = (px - this.ox) / this.s - ((this.oy - py) / (this.s * 0.866)) / 2;
      const i = Math.floor(fi), fj = (this.oy - py) / (this.s * 0.866) - j, fx = fi - i;
      this.target = { i, j, up: fx + fj < 1 }; this.tsteps = 0; this.hold = (this.tNow || 0) + 1;
      audio.chord(chord(this.target));
    },
  };

  window.addEventListener("pointerdown", (e) => {
    const r = document.documentElement;
    if (r.dataset.bg !== NAME || r.classList.contains("still") || e.target.closest("a,button,input,textarea,select,label,.scene-ctl,.panel,header")) return;
    scene.tap(RLX(e), RLY(e));
  });
  // the control: tempo, bottom right, only on this background (sound is the header's switch)
  const ctl = document.createElement("div");
  ctl.id = "tonnetz-ctl"; ctl.className = "scene-ctl"; ctl.hidden = true;
  ctl.innerHTML = '<button type="button"></button>';
  const tb = ctl.querySelector("button");
  function sync() { tb.textContent = `tempo: ${SPEEDS[scene.speed]}×`; tb.title = "Slow the chords down or speed them up"; }
  tb.addEventListener("click", (e) => { scene.speed = (scene.speed + (e.shiftKey ? SPEEDS.length - 1 : 1)) % SPEEDS.length; sync(); if (window.RLAch) RLAch.unlock("presto"); });
  function show() {
    const r = document.documentElement, on = r.dataset.bg === NAME && !r.classList.contains("still");
    ctl.hidden = !on; if (on) sync();
  }
  const mount = () => { document.body.appendChild(ctl); show(); new MutationObserver(show).observe(document.documentElement, { attributes: true, attributeFilter: ["data-bg", "class"] }); };
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
  window.RLScenes[NAME] = scene;
})();
