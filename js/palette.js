/*
 * palette.js: make a thermal palette. five stops from cold to hot, mixed in oklab (glitch.js does
 * the mixing, so the camera and this page agree), a name, and who made it. "preview" puts it on the
 * camera without keeping it; "publish" keeps it in this browser, adds it to the menu, and gives a
 * link that carries it to anyone else (?bg=thermal&palette=…). it also goes to the home-cities
 * worker (POST /palettes), and every visitor's palettes menu lists the published ones after their own.
 *
 * the one thing it checks is lightness. a thermal palette is read as "brighter is hotter", so if
 * oklab lightness doesn't rise (or fall) steadily from one end to the other, a cooler patch can
 * look hotter than a warmer one. the curve under the strip shades any stretch where the order breaks.
 */
(function () {
  "use strict";
  const T = window.RLThermal;
  if (!T) return;
  const hex = (c) => c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0")).join("");
  const STARTS = [                                     // a few starting points; the first is a quiet night
    ["0b0e2a", "1f3f8c", "4f8fd0", "b8d8f0", "fff8e8"],
    ["120812", "5a1450", "c0305a", "f39a4a", "fff2c4"],
    ["03130f", "0d4a3c", "2f9c7a", "b5e08a", "fbffe6"],
  ];
  let ui = null, stops = null, name = "", by = "";

  const css = `
    #pal-make {display:flex;flex-direction:column;gap:12px}
    #pal-make .pm-row {position:relative;display:flex;justify-content:space-between;align-items:center;padding:6px 2px}
    #pal-make .pm-line {position:absolute;left:22px;right:22px;top:50%;height:4px;margin-top:-2px;border-radius:2px}
    #pal-make .pm-row label {position:relative;display:flex;flex-direction:column;align-items:center;gap:5px;font-size:11px;color:#9a96a0}
    #pal-make input[type=color] {width:40px;height:40px;padding:0;border:2px solid #f2efe6;border-radius:50%;background:none;cursor:pointer;overflow:hidden}
    #pal-make input[type=color]::-webkit-color-swatch-wrapper {padding:0}
    #pal-make input[type=color]::-webkit-color-swatch {border:none;border-radius:50%}
    #pal-make input[type=color]::-moz-color-swatch {border:none;border-radius:50%}
    #pal-make .pm-strip {display:block;width:100%;height:22px;image-rendering:auto;border:1px solid #39363e}
    #pal-make .pm-l {display:block;width:100%;height:34px}
    #pal-make .pm-fields {display:grid;grid-template-columns:auto 1fr;gap:6px 10px;align-items:center}
    #pal-make .pm-fields input {font:inherit;color:#f2efe6;background:#05040a;border:1px solid #59555b;padding:6px 8px;min-width:0}
    #pal-make .pm-acts {display:flex;gap:6px;flex-wrap:wrap}
    #pal-make .pm-acts button {flex:1;text-align:center}
    #pal-make .pm-link {display:flex;gap:6px}
    #pal-make .pm-link input {flex:1;font:11px var(--mono,monospace);color:#cfcad4;background:#05040a;border:1px solid #39363e;padding:5px 6px;min-width:0}
    #pal-make[hidden],#pal-make .pm-link[hidden] {display:none}
  `;

  function build(menu) {
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    ui = document.createElement("div"); ui.id = "pal-make"; ui.hidden = true;
    ui.innerHTML =
      `<div class="pm-row"><div class="pm-line"></div>` +
      ["cold", "", "", "", "hot"].map((l, i) => `<label><input type="color" data-i="${i}" aria-label="${["coldest", "cool", "middle", "warm", "hottest"][i]} color"><span>${l || "&nbsp;"}</span></label>`).join("") +
      `</div>` +
      `<canvas class="pm-strip" width="256" height="1" aria-hidden="true"></canvas>` +
      `<canvas class="pm-l" width="512" height="68" role="img" aria-label="lightness from cold to hot"></canvas>` +
      `<div class="pm-fields"><label for="pm-name">name</label><input id="pm-name" maxlength="24" placeholder="midnight" autocomplete="off" spellcheck="false">` +
      `<label for="pm-by">by</label><input id="pm-by" maxlength="24" placeholder="you" autocomplete="nickname" spellcheck="false"></div>` +
      `<div class="pm-acts"><button type="button" data-do="back">← palettes</button><button type="button" data-do="preview">preview</button><button type="button" data-do="publish">publish</button></div>` +
      `<div class="pm-link" hidden><input readonly aria-label="link to this palette"><button type="button" data-do="copy">copy</button></div>`;
    menu.appendChild(ui);
    ui.addEventListener("input", (e) => {
      const i = e.target.dataset && e.target.dataset.i;
      if (i !== undefined) { stops[+i] = e.target.value.slice(1); draw(); }
      if (e.target.id === "pm-name") name = e.target.value;
      if (e.target.id === "pm-by") by = e.target.value;
      ui.querySelector(".pm-link").hidden = true;
    });
    ui.addEventListener("click", (e) => {
      const b = e.target.closest("[data-do]"); if (!b) return;
      const m = { name: name || "untitled", by, c: stops.slice() };
      if (b.dataset.do === "back") show(false);
      else if (b.dataset.do === "preview") T.preview(m);
      else if (b.dataset.do === "publish") {
        T.keep(m);
        const L = ui.querySelector(".pm-link"), inp = L.querySelector("input");
        inp.value = T.link(m); L.hidden = false; inp.focus(); inp.select();
        if (window.RLAch) RLAch.unlock("palette");
      } else if (b.dataset.do === "copy") {
        const inp = ui.querySelector(".pm-link input");
        const done = () => { b.textContent = "copied"; setTimeout(() => { b.textContent = "copy"; }, 1500); };
        if (navigator.clipboard) navigator.clipboard.writeText(inp.value).then(done, () => inp.select()); else inp.select();
      }
    });
  }

  // the ramp, its lightness curve, and whether that curve keeps one direction
  function draw() {
    const f = T.ramp(stops);
    ui.querySelectorAll("input[type=color]").forEach((el, i) => { el.value = "#" + stops[i]; });
    const sc = ui.querySelector(".pm-strip"), sx = sc.getContext("2d"), im = sx.createImageData(256, 1);
    const L = [];
    for (let i = 0; i < 256; i++) {
      const c = f(i / 255); im.data.set([...c.map((v) => Math.round(v * 255)), 255], i * 4);
      L.push(T.lab(c)[0]);
    }
    sx.putImageData(im, 0, 0);
    const grad = [0, 0.25, 0.5, 0.75, 1].map((t) => `#${hex(f(t))} ${t * 100}%`).join(",");
    ui.querySelector(".pm-line").style.background = `linear-gradient(90deg,${grad})`;
    // lightness, 0 to 1, with the stretch that runs the wrong way marked
    const lc = ui.querySelector(".pm-l"), lx = lc.getContext("2d"), W = lc.width, H = lc.height;
    const up = L[255] >= L[0], bad = [];
    for (let i = 1; i < 256; i++) if ((up ? L[i] - L[i - 1] : L[i - 1] - L[i]) < -0.002) bad.push(i);
    lx.clearRect(0, 0, W, H);
    lx.strokeStyle = "#39363e"; lx.lineWidth = 1; lx.strokeRect(0.5, 0.5, W - 1, H - 1);
    for (const i of bad) { lx.fillStyle = "rgba(255,120,60,0.25)"; lx.fillRect(i / 255 * W - 1, 0, W / 255 + 2, H); }
    lx.strokeStyle = "#f2efe6"; lx.lineWidth = 2; lx.beginPath();
    L.forEach((v, i) => { const X = i / 255 * W, Y = H - 4 - v * (H - 8); i ? lx.lineTo(X, Y) : lx.moveTo(X, Y); });
    lx.stroke();
    lx.font = "20px " + getComputedStyle(document.body).getPropertyValue("--mono"); lx.fillStyle = "#9a96a0"; lx.fillText("L", 8, 24);
  }

  function show(on) {
    const grid = ui.parentNode.querySelector(".tm-grid"), make = ui.parentNode.querySelector(".tm-make");
    grid.hidden = on; make.hidden = on; ui.hidden = !on;
    if (on) { draw(); ui.querySelector("input[type=color]").focus(); }
    else ui.parentNode.querySelector(".tm-new").focus();
  }

  window.RLPaletteMaker = {
    open(menu) {
      if (!ui) build(menu);
      if (!stops) stops = STARTS[(Math.random() * STARTS.length) | 0].slice();
      show(true);
    },
  };
})();
