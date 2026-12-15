/* melt: page titles sit still until you touch them. on hover, letters near the cursor
 * drip down and lean toward it, a displacement filter smears their edges, and
 * everything springs back when the pointer leaves. a tap does the same briefly.
 * nothing happens under reduced motion or with motion turned off. */
(function () {
  const h = document.querySelector("h1.glitch");
  if (!h) return;
  const rm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const text = h.textContent;
  h.setAttribute("aria-label", text);
  h.textContent = "";
  // letters sit inside one nowrap span per word, so a long title wraps between words, never inside one
  const spans = [];
  text.split(/(\s+)/).forEach((part) => {
    if (!part) return;
    if (/^\s+$/.test(part)) { h.appendChild(document.createTextNode(" ")); return; }
    const w = document.createElement("span"); w.className = "w"; w.setAttribute("aria-hidden", "true"); h.appendChild(w);
    [...part].forEach((ch) => {
      const s = document.createElement("span"); s.className = "ch"; s.textContent = ch;
      w.appendChild(s); spans.push({ el: s, x: 0, y: 0, sy: 1, vx: 0, vy: 0, vs: 0 });
    });
  });

  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
  svg.setAttribute("width", "0"); svg.setAttribute("height", "0"); svg.style.position = "absolute";
  svg.innerHTML = '<filter id="melt-f" x="-10%" y="-20%" width="120%" height="160%">' +
    '<feTurbulence type="fractalNoise" baseFrequency="0.008 0.04" numOctaves="2" seed="3" result="n"/>' +
    '<feDisplacementMap in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G"/></filter>';
  document.body.appendChild(svg);
  const disp = svg.querySelector("feDisplacementMap"), turb = svg.querySelector("feTurbulence");

  let px = 0, py = 0, lastX = 0, active = false, energy = 0, raf = 0, tapTimer = 0, t = 0;
  const off = () => rm.matches || document.documentElement.classList.contains("still");

  function tick() {
    raf = 0; t += 1;
    const r = h.getBoundingClientRect(), em = parseFloat(getComputedStyle(h).fontSize), R = em * 1.1;
    let moving = false;
    for (const s of spans) {
      let tx = 0, ty = 0, ts = 1;
      if (active) {
        const b = s.el.getBoundingClientRect(), cx = b.left + b.width / 2 - s.x, cy = r.top + r.height / 2;
        const d = Math.hypot(px - cx, (py - cy) * 0.6), f = Math.exp(-(d / R) * (d / R));
        tx = (px - cx) * 0.22 * f;
        ty = em * 0.1 * f;
        ts = 1 + 0.26 * f;
      }
      // damped springs
      s.vx = (s.vx + (tx - s.x) * 0.12) * 0.78; s.x += s.vx;
      s.vy = (s.vy + (ty - s.y) * 0.12) * 0.78; s.y += s.vy;
      s.vs = (s.vs + (ts - s.sy) * 0.12) * 0.78; s.sy += s.vs;
      if (Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.sy - 1) > 0.01 || Math.abs(s.vx) + Math.abs(s.vy) > 0.01) moving = true;
      s.el.style.transform = `translate(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px) scaleY(${s.sy.toFixed(3)})`;
    }
    energy *= 0.9;
    const sc = Math.min(10, energy);
    disp.setAttribute("scale", sc.toFixed(1));
    turb.setAttribute("seed", String(3 + ((t / 6) | 0) % 5));
    h.style.filter = sc > 0.3 ? "url(#melt-f)" : "";
    if (sc > 2 && window.RLAch) RLAch.unlock("melt");
    if (moving || active || sc > 0.3) raf = requestAnimationFrame(tick);
    else for (const s of spans) s.el.style.transform = "";
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

  h.addEventListener("pointermove", e => {
    if (off() || e.pointerType === "touch") return;
    active = true; energy += Math.min(6, Math.abs(e.clientX - lastX) * 0.25) + 0.6;
    px = e.clientX; py = e.clientY; lastX = e.clientX; kick();
  });
  h.addEventListener("pointerleave", () => { active = false; kick(); });
  h.addEventListener("pointerdown", e => {
    if (off() || e.pointerType !== "touch") return;
    active = true; energy = 14; px = e.clientX; py = e.clientY; kick();
    clearTimeout(tapTimer); tapTimer = setTimeout(() => { active = false; kick(); }, 650);
  });
})();

// ---------- 19 quick clicks on the logo: rainbow ----------
(() => {
  const sig = document.querySelector("header.bar .sig");
  if (!sig) return;
  sig.style.cursor = "default"; sig.style.userSelect = "none";
  let n = 0, last = 0;
  sig.addEventListener("click", () => {
    const now = performance.now();
    n = (now - last < 1500) ? n + 1 : 1; last = now;
    if (n >= 19) { n = 0; document.documentElement.classList.toggle("rainbow"); }
  });
})();

// ---------- the mark: hover (or tap) transliterates "rl" to "рл", and back when the pointer leaves ----------
(() => {
  const tiles = document.querySelectorAll(".mark b");
  if (!tiles.length) return;
  const LAT = ["r", "l"], CYR = ["р", "л"];
  let cyr = false, timer = 0;
  function set(to) {
    if (to === cyr) return;
    cyr = to;
    tiles.forEach((b, i) => {
      setTimeout(() => {
        b.classList.add("out");
        setTimeout(() => {
          b.textContent = (to ? CYR : LAT)[i];
          b.classList.remove("out"); b.classList.add("in"); void b.offsetWidth; b.classList.remove("in");
        }, 180);
      }, i * 90);
    });
  }
  const mark = tiles[0].parentElement;
  const found = () => { if (window.RLAch) RLAch.unlock("flip"); };
  mark.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { found(); set(true); } });
  mark.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") set(false); });
  mark.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    found(); set(true); clearTimeout(timer); timer = setTimeout(() => set(false), 1800);
  });
})();
