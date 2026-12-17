(() => {
  const game = document.querySelector("#lost");
  const board = game.querySelector("#tiles");
  const clue = game.querySelector("#clue");
  const hint = clue.textContent;
  const width = 6, height = 5;
  const cells = Array.from({ length: width * height }, () =>
    board.appendChild(document.createElement("span")));
  const start = { PAGE: 13, IS: 14, NOT: 15, FOUND: 16, cursor: 19 };
  const history = [start];
  const steps = { left: -1, right: 1, up: -width, down: width };
  const keys = { arrowleft: "left", arrowright: "right", arrowup: "up",
    arrowdown: "down", a: "left", d: "right", w: "up", s: "down", z: "undo", r: "reset" };
  let won = false;

  function inside(pos, delta) {
    const next = pos + delta;
    return next >= 0 && next < cells.length &&
      (Math.abs(delta) === width || Math.floor(pos / width) === Math.floor(next / width));
  }

  function draw() {
    const state = history.at(-1);
    const count = history.length - 1;
    won = [1, width].some(d => inside(state.PAGE, d) && inside(state.IS, d) &&
      state.PAGE + d === state.IS && state.IS + d === state.FOUND);
    for (const cell of cells) {
      cell.textContent = "";
      cell.className = "";
    }
    for (const [name, pos] of Object.entries(state)) {
      const cell = cells[pos];
      cell.textContent = name === "cursor" ? ">_" : name;
      cell.className = name === "cursor" ? "cursor" :
        name === "NOT" ? "word neg" : won ? "word solved" : "word";
    }
    game.querySelector("#moves").textContent = count + (count === 1 ? " move" : " moves");
    game.querySelector("#code").textContent = won ? "200 / ok" : "404 / not found";
    for (const btn of game.querySelectorAll("button")) {
      btn.disabled = btn.dataset.step in steps ? won : !count;
    }
    if (won) {
      const link = document.createElement("a");
      link.href = "/";
      link.textContent = "go home →";
      clue.replaceChildren("ok fine. you found it. ", link);
      link.focus({ preventScroll: true });
    } else if (clue.textContent !== hint) clue.textContent = hint;
  }

  function play(action) {
    if (action === "reset") history.length = 1;
    else if (action === "undo") {
      if (history.length > 1) history.pop();
    } else {
      if (won) return;
      const state = { ...history.at(-1) };
      const d = steps[action];
      // Only commit a push if the entire row of pieces fits.
      function push(piece) {
        const pos = state[piece];
        if (!inside(pos, d)) return false;
        const ahead = Object.keys(state).find(k => state[k] === pos + d);
        if (ahead && !push(ahead)) return false;
        state[piece] += d;
        return true;
      }
      if (!push("cursor")) return;
      history.push(state);
    }
    draw();
  }

  game.addEventListener("click", e => {
    if (e.target.dataset.step) play(e.target.dataset.step);
  });
  document.addEventListener("keydown", e => {
    const action = keys[e.key.toLowerCase()];
    if (!action || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented ||
        (e.target !== document.body && !game.contains(e.target)) ||
        !game.getClientRects().length || board.getBoundingClientRect().bottom < 0) return;
    e.preventDefault();
    play(action);
  });
  let origin;
  board.addEventListener("pointerdown", e => {
    board.setPointerCapture(e.pointerId);
    origin = e;
  });
  board.addEventListener("pointerup", e => {
    if (origin?.pointerId !== e.pointerId) return;
    const x = e.clientX - origin.clientX, y = e.clientY - origin.clientY;
    origin = null;
    if (Math.max(Math.abs(x), Math.abs(y)) < 14) return;
    play(Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : (y > 0 ? "down" : "up"));
  });
  draw();
  game.hidden = false;
})();
