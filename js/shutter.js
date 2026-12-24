/* the shutter, in explore mode: open it and the background stops forgetting. every frame is laid over
 * the last and each pixel keeps the brightest it has been, like film on a dark night; close it and the
 * print can be kept as a png. nothing is uploaded. js/glitch.js calls RLFrame after each frame it draws. */
(function () {
  "use strict";
  const LONGEST = 120;                                  // seconds; then it closes itself
  const root = document.documentElement;
  const print = document.createElement("canvas"); print.id = "print"; print.hidden = true; print.setAttribute("aria-hidden", "true");
  const x = print.getContext("2d");
  const act = document.createElement("span"); act.className = "pk-shutter";
  act.innerHTML = '<button type="button" data-s="shut"></button><button type="button" data-s="save">save</button><button type="button" data-s="drop">discard</button>';
  const [shut, keep, toss] = act.children;
  let state = "off", bg = "", secs = 0, last = 0;       // off, open (exposing), done (a print to keep or toss)

  function sync() {
    print.hidden = state === "off"; shut.hidden = state === "done"; keep.hidden = toss.hidden = state !== "done";
    root.classList.toggle("exposing", state !== "off");
    shut.textContent = state === "open" ? `close shutter, ${Math.floor(secs)} s` : "open shutter";
  }
  function lay(src) {
    x.globalCompositeOperation = "lighten"; x.drawImage(src, 0, 0);
  }
  function frame(src) {
    if (state !== "open") return;
    if (root.dataset.bg !== bg || src.width !== print.width || src.height !== print.height) { drop(); return; }   // another scene, or another size: start over
    lay(src);
    const now = performance.now(), was = Math.floor(secs);
    secs += Math.min(0.25, (now - last) / 1000); last = now;            // a hidden tab doesn't count
    if (Math.floor(secs) !== was) sync();
    if (secs >= LONGEST) close();
  }
  function open() {
    const still = root.classList.contains("still"), gl = document.getElementById("glitch"), sc = document.getElementById("scene");
    const src = sc && sc.style.display !== "none" ? sc : gl;
    print.className = src === gl ? "lo" : "";                         // the camera is low resolution on purpose
    print.width = src.width; print.height = src.height;                 // also clears it
    x.fillStyle = "#000"; x.fillRect(0, 0, print.width, print.height);
    bg = root.dataset.bg; secs = 0; last = performance.now(); state = "open"; window.RLFrame = frame;
    if (still) { if (window.RLStill) window.RLStill(); close(); }       // nothing moves, so one frame is the whole exposure
    sync();
  }
  function close() {
    window.RLFrame = null; state = "done"; sync(); keep.focus({ preventScroll: true });
    if (secs >= 10 && window.RLAch) RLAch.unlock("exposed");
  }
  function drop() {
    if (state === "off") return false;
    const had = act.contains(document.activeElement);
    window.RLFrame = null; state = "off"; print.width = print.height = 1; sync(); if (had) shut.focus({ preventScroll: true }); return true;
  }
  function save() {
    // the caption goes on the copy, small, in the corner
    const n = print.className ? Math.max(1, Math.round(window.innerWidth * Math.min(window.devicePixelRatio || 1, 2) / print.width)) : 1;
    const c = document.createElement("canvas"), w = c.width = print.width * n, h = c.height = print.height * n, g = c.getContext("2d"), u = Math.max(11, Math.min(w, h) * 0.014);
    g.imageSmoothingEnabled = false; g.filter = getComputedStyle(print).filter; g.drawImage(print, 0, 0, w, h); g.filter = "none";
    const s = Math.floor(secs), t = `${bg}${s ? `, ${s} s` : ""} · roblewi.com`;
    g.font = `${u}px ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace`; g.textAlign = "right"; g.textBaseline = "alphabetic";
    g.fillStyle = "rgba(0,0,0,.6)"; const m = g.measureText(t).width; g.fillRect(w - m - u * 2.2, h - u * 2.6, m + u * 1.2, u * 1.7);
    g.fillStyle = "#dcd7cc"; g.fillText(t, w - u * 1.6, h - u * 1.4);
    c.toBlob((b) => {
      if (!b) return;
      const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `${bg}${s ? `-${s}s` : ""}.png`;
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }, "image/png");
  }
  shut.addEventListener("click", () => (state === "open" ? close() : open()));
  keep.addEventListener("click", save); toss.addEventListener("click", drop);
  const pill = document.getElementById("explore-pill"), under = document.getElementById("scene") || document.getElementById("glitch");
  if (!pill || !under) return;
  under.after(print); pill.append(act); sync();
  window.RLShutter = { drop, state: () => state, of: () => bg };
})();
