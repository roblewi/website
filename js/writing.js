// writing page: in a translation, pointing at (or tapping) a line lights its counterpart in the other language
(() => {
  for (const pair of document.querySelectorAll(".pair")) {
    const cols = [...pair.querySelectorAll(".verse")].map((v) => [...v.querySelectorAll(".l")]);
    const show = (i) => {
      if (i < 0) { pair.removeAttribute("data-hl"); }
      else pair.dataset.hl = i;
      for (const c of cols) c.forEach((l, j) => l.classList.toggle("on", j === i));
    };
    for (const c of cols) c.forEach((l, i) => {
      l.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") show(i); });
      l.addEventListener("click", () => show(pair.dataset.hl === String(i) ? -1 : i));
    });
    pair.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") show(-1); });
  }
})();
