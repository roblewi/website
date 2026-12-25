/*
 * pendulums: a pendulum wave. eighteen pendulums, each a little shorter than the last, tuned so that
 * in one minute the longest swings 51 times and the shortest 68. let go together, they drift out of
 * step into travelling waves, then split into two, three, or four interleaved rows wherever the minute
 * divides that way (at 60p/q seconds, q rows), and at exactly sixty seconds they are all back in step. lengths on the right are what real ones would need
 * (l = g·T²/4π²). click or tap to let them go again; drag sideways to pull
 * them through the minute by hand. bottom right: time from 0.25× to 8×. with the
 * site's sound on, a pentatonic note each time a bob reaches the end of its swing.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "pendulums", BG = "#0a0a0e";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const N = 18, CYCLE = 60, FIRST = 51, G = 9.80665;
  const SPEEDS = [0.25, 0.5, 1, 2, 4, 8];
  const NOTES = Array.from({ length: 18 }, (_, k) => 130.81 * Math.pow(2, ([0, 2, 4, 7, 9][k % 5] + 12 * Math.floor(k / 5)) / 12));   // c major pentatonic, longest lowest
  const RAMP = [[255, 209, 102], [239, 71, 111], [17, 138, 178]];
  const col = (u) => { const k = u < 0.5 ? 0 : 1, f = u < 0.5 ? u * 2 : u * 2 - 1; return RAMP[k].map((v, i) => Math.round(v + (RAMP[k + 1][i] - v) * f)); };
  // a soft note each time a bob reaches the end of its swing, through the site's sound switch (js/sound.js)
  function note(S, k) {
    const ac = S.ctx, t = ac.currentTime, o = ac.createOscillator(), g = S.route((k / (N - 1)) * 1.2 - 0.6, 0.35);
    o.type = "sine"; o.frequency.value = NOTES[k];
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.012, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g); o.start(t); o.stop(t + 0.95); o.onended = g._free;
  }
  // what the rows are doing at second ph. neighbors are ph/60 of a turn apart, so at 60p/q the eighteen fall into
  // q rows. the outermost bob has slid a tenth of a swing off its row after about 0.44 s, which is as long as it looks like one
  const SPLITS = [[30, "in twos"], [20, "in threes"], [40, "in threes"], [15, "in fours"], [45, "in fours"]];
  function shape(ph) {
    if (Math.min(ph, CYCLE - ph) < 0.3) return "all in step";
    const s = SPLITS.find(([at]) => Math.abs(ph - at) < 0.44);
    return s ? s[1] : "pendulum wave";
  }
  // the still frame: just past twenty seconds, where the three rows are a third of a turn apart and none hides another
  const STILL = CYCLE / 3 + CYCLE / (FIRST + (N - 1) / 2) / 12;
  const scene = {
    accent: "#ffd166", bg: BG, speed: 1,   // starts at 0.5×: a full minute of the wave takes two
    setup(x, w, h) { this.x = x; this.w = w; this.h = h; this.sim = this.sim || 0; this.prev = null; },
    pos(k, t) { return Math.cos(2 * Math.PI * (FIRST + k) * t / CYCLE); },
    draw() {
      const { x, w, h } = this, t = this.sim;
      x.fillStyle = BG; x.fillRect(0, 0, w, h);
      const Gw = document.documentElement.classList.contains("exploring") ? Math.min(w * 0.3, 420) : Math.max(0, (w - 992) / 2 + 14), wide = w >= 700 && Gw >= 170;
      const top = Math.max(80, h * 0.1), bot = h - Math.max(90, h * 0.12), lane = (bot - top) / (N - 1);
      // on wide screens the swing lives in the left gutter and the phases in the right; otherwise full width
      const x0 = wide ? 18 : Math.max(24, w * 0.03), x1 = wide ? (document.documentElement.classList.contains("exploring") ? w - Gw - 40 : Gw - 22) : w - 24, mid = (x0 + x1) / 2, A = Math.min((x1 - x0) / 2, 140);   // a capped swing: wide gutters made the bobs leap ~40 px a frame
      const r = Math.max(3.5, Math.min(8, lane * 0.26));
      for (let k = 0; k < N; k++) {
        const y = top + k * lane, c = col(k / (N - 1));
        x.strokeStyle = "rgba(230,230,240,0.07)"; x.lineWidth = 1;
        x.beginPath(); x.moveTo(mid - A - 2 * r, Math.round(y) + 0.5); x.lineTo(mid + A + 2 * r, Math.round(y) + 0.5); x.stroke();
        x.lineWidth = r * 0.9;                          // a short trail: where it was over the last fifth of a second
        x.lineCap = "butt";
        for (let j = 6; j >= 1; j--) {
          const a = mid + A * this.pos(k, t - j * 0.035), b = mid + A * this.pos(k, t - (j - 1) * 0.035);
          x.strokeStyle = `rgba(${c},${0.14 * (1 - j / 7)})`; x.beginPath(); x.moveTo(a, y); x.lineTo(b, y); x.stroke();
        }
        x.fillStyle = `rgb(${c})`; x.beginPath(); x.arc(mid + A * this.pos(k, t), y, r, 0, 7); x.fill();
      }
      const ls = Math.max(11, Math.min(13, h * 0.015)), ph = t % CYCLE;
      if (wide) {                                      // each pendulum's phase as a hand on a dial: a spiral that winds up and comes undone
        const cx = w - Gw / 2 + 4, cy = top + Math.min(Gw * 0.45, (bot - top) * 0.3), R = Math.min(Gw * 0.42, (bot - top) * 0.3);
        x.strokeStyle = "rgba(230,230,240,0.08)"; x.lineWidth = 1;
        x.beginPath(); x.arc(cx, cy, R, 0, 7); x.moveTo(cx - R, cy); x.lineTo(cx + R, cy); x.stroke();
        x.strokeStyle = "rgba(230,230,240,0.22)"; x.beginPath();
        for (let k = 0; k < N; k++) {
          const a = 2 * Math.PI * (FIRST + k) * t / CYCLE, rr = R * (0.25 + 0.75 * k / (N - 1));
          k ? x.lineTo(cx + rr * Math.cos(a), cy - rr * Math.sin(a)) : x.moveTo(cx + rr * Math.cos(a), cy - rr * Math.sin(a));
        }
        x.stroke();
        for (let k = 0; k < N; k++) {
          const a = 2 * Math.PI * (FIRST + k) * t / CYCLE, rr = R * (0.25 + 0.75 * k / (N - 1));
          x.fillStyle = `rgb(${col(k / (N - 1))})`; x.beginPath(); x.arc(cx + rr * Math.cos(a), cy - rr * Math.sin(a), 3, 0, 7); x.fill();
        }
        x.font = `${ls}px ${MONO}`; x.fillStyle = "rgba(240,238,232,0.45)"; x.textAlign = "left";
        const tx = w - Gw + 26, L = (k) => (G * Math.pow(CYCLE / (FIRST + k), 2) / (4 * Math.PI * Math.PI) * 100).toFixed(1);
        [`phases, ${N} pendulums`, `${FIRST} to ${FIRST + N - 1} swings a minute`, `lengths ${L(0)} to ${L(N - 1)} cm`, "l = g·T² / 4π²"].forEach((l, i) => x.fillText(l, tx, cy + R + ls * (2.4 + i * 1.5)));
      }
      const lx = Math.max(14, w * 0.02);
      x.fillStyle = "rgba(10,10,14,0.85)"; x.fillRect(lx - 10, h - ls * 4.3, ls * 17, ls * 4.3); x.fillRect(w - 280, h - 56, 280, 56);
      x.textAlign = "left"; x.font = `italic ${Math.round(ls * 1.6)}px ${SERIF}`; x.fillStyle = "rgba(240,238,232,0.9)";
      x.fillText(shape(ph), lx, h - ls * 2.2);
      x.font = `${ls}px ${MONO}`; x.fillStyle = "rgba(240,238,232,0.55)";
      x.fillText(`t = ${ph.toFixed(1).padStart(4)} s of ${CYCLE}`, lx, h - ls * 0.8);
    },
    frame(now) {
      const dt = this.prev === null ? 0 : Math.min(0.1, now - this.prev); this.prev = now;
      const before = this.sim; if (!this.held) this.sim += dt * SPEEDS[this.speed];   // in hand, time goes only where it's pulled
      const S = window.RLSound && RLSound.live(NAME);
      if (S && this.sim > before) for (let k = 0; k < N; k++) {   // a soft note each time a bob reaches the right end of its swing
        if (Math.floor((FIRST + k) * this.sim / CYCLE) > Math.floor((FIRST + k) * before / CYCLE)) note(S, k);
      }
      if (Math.floor(this.sim / CYCLE) > Math.floor(before / CYCLE) && window.RLAch) RLAch.unlock("instep");
      this.draw();
    },
    still() { this.held = null; this.sim = STILL; this.draw(); },
    shape,
  };
  // a click lets them go again. a sideways drag is time: the width of the window is half the minute
  window.addEventListener("pointerdown", (e) => {
    const r = document.documentElement;
    if (r.dataset.bg !== NAME || r.classList.contains("still") || e.target.closest("a,button,input,textarea,select,label,.scene-ctl,.panel,header")) return;
    scene.grab = { id: e.pointerId, x: RLX(e), at: scene.sim };
  });
  window.addEventListener("pointermove", (e) => {
    const g = scene.grab; if (!g || g.id !== e.pointerId) return;
    if (document.documentElement.dataset.bg !== NAME) { scene.grab = scene.held = null; return; }
    const d = RLX(e) - g.x; if (Math.abs(d) > 6) scene.held = g;
    if (scene.held) scene.sim = Math.max(0, g.at + d / scene.w * CYCLE / 2);
  }, { passive: true });
  for (const k of ["pointerup", "pointercancel"]) window.addEventListener(k, (e) => {
    const g = scene.grab; if (!g || g.id !== e.pointerId) return;
    if (!scene.held && k === "pointerup" && document.documentElement.dataset.bg === NAME) scene.sim = 0;
    scene.grab = scene.held = null;
  });
  // the control: time, bottom right, only on this background (sound is the header's switch)
  const ctl = document.createElement("div");
  ctl.id = "pendulums-ctl"; ctl.className = "scene-ctl"; ctl.hidden = true;
  ctl.innerHTML = '<button type="button" data-k="time"></button>';
  const tb = ctl.querySelector("button");
  function sync() { tb.textContent = `time: ${SPEEDS[scene.speed]}×`; tb.title = "Slow time down or speed it up"; }
  tb.addEventListener("click", (e) => { scene.speed = (scene.speed + (e.shiftKey ? SPEEDS.length - 1 : 1)) % SPEEDS.length; sync(); });
  function show() {
    const r = document.documentElement, on = r.dataset.bg === NAME && !r.classList.contains("still");
    ctl.hidden = !on; if (on) sync();
  }
  const mount = () => { document.body.appendChild(ctl); show(); new MutationObserver(show).observe(document.documentElement, { attributes: true, attributeFilter: ["data-bg", "class"] }); };
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
  window.RLScenes[NAME] = scene;
})();
