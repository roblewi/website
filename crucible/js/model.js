/* Shared puzzle model. Every format parser hands build() a plain description;
   build() finds the words, numbers the grid and attaches clues. */
(function (C) {
  'use strict';

  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(36);
  }

  function build(spec) {
    const { width: W, height: H } = spec;
    const cells = spec.cells.map((c, i) => Object.assign({
      idx: i, r: Math.floor(i / W), c: i % W, entry: '', bars: {},
    }, c));
    const at = (r, c) => (r < 0 || c < 0 || r >= H || c >= W ? null : cells[r * W + c]);
    const open = (x) => x && !x.block && !x.void;
    // A bar sits on the edge between two cells; either side may declare it.
    const barRight = (x) => { const n = at(x.r, x.c + 1); return x.bars.right || (n && n.bars.left); };
    const barBelow = (x) => { const n = at(x.r + 1, x.c); return x.bars.bottom || (n && n.bars.top); };

    const runs = { across: [], down: [] };
    cells.forEach((x) => {
      if (!open(x)) return;
      const L = at(x.r, x.c - 1), U = at(x.r - 1, x.c);
      if (!open(L) || barRight(L)) {
        const run = [x.idx]; let y = x;
        while (!barRight(y) && open(at(y.r, y.c + 1))) { y = at(y.r, y.c + 1); run.push(y.idx); }
        if (run.length > 1) runs.across.push(run);
      }
      if (!open(U) || barBelow(U)) {
        const run = [x.idx]; let y = x;
        while (!barBelow(y) && open(at(y.r + 1, y.c))) { y = at(y.r + 1, y.c); run.push(y.idx); }
        if (run.length > 1) runs.down.push(run);
      }
    });

    // Numbering: keep numbers the file gives, otherwise number in reading order.
    const explicit = cells.some((x) => x.number != null && x.number !== '');
    if (!explicit) {
      const starts = new Set([...runs.across, ...runs.down].map((r) => r[0]));
      let n = 0;
      cells.forEach((x) => { if (starts.has(x.idx)) x.number = String(++n); });
    } else {
      cells.forEach((x) => { if (x.number != null && x.number !== '') x.number = String(x.number); });
    }

    const words = [];
    const mk = (dir, run) => ({ dir, cells: run, num: cells[run[0]].number || '', text: '', enumeration: '' });
    const byStart = { across: {}, down: {} };
    ['across', 'down'].forEach((d) => runs[d].forEach((run) => { byStart[d][cells[run[0]].number] = mk(d, run); }));

    if (spec.clueTexts) {
      // .puz order: walk numbered cells, across clue before down clue.
      let k = 0;
      const ordered = [];
      cells.forEach((x) => {
        ['across', 'down'].forEach((d) => {
          const w = byStart[d][x.number];
          if (w && w.cells[0] === x.idx) { w.text = spec.clueTexts[k++] || ''; ordered.push(w); }
        });
      });
      words.push(...ordered);
    } else {
      ['across', 'down'].forEach((d) => {
        const used = new Set();
        (spec.clues[d] || []).forEach((cl) => {
          let w;
          if (cl.cells && cl.cells.length) {
            const g = Object.values(byStart[d]).find((x) => x.cells[0] === cl.cells[0] && !used.has(x));
            w = g || { dir: d, num: String(cl.num ?? ''), text: '', enumeration: '' };
            w.cells = cl.cells;
          } else {
            w = byStart[d][String(cl.num)];
            if (w && used.has(w)) w = null;
            w = w || { dir: d, cells: [], num: String(cl.num ?? ''), text: '', enumeration: '' };
          }
          used.add(w);
          w.text = cl.text || '';
          w.enumeration = cl.enumeration || '';
          w.label = cl.label;
          words.push(w);
        });
        // Grid words with no clue still need to be reachable.
        Object.values(byStart[d]).forEach((w) => { if (!used.has(w)) words.push(w); });
      });
    }

    const across = words.filter((w) => w.dir === 'across');
    const down = words.filter((w) => w.dir === 'down');
    words.length = 0; words.push(...across, ...down);
    words.forEach((w, i) => {
      w.id = i;
      w.cells.forEach((ci) => { if (cells[ci] && !(w.dir in cells[ci])) cells[ci][w.dir] = i; });
    });

    const sig = W + 'x' + H + '|' + cells.map((x) => (x.block ? '#' : x.solution || '?')).join('') + '|' +
      words.map((w) => w.text).join('\u0001');
    return {
      id: spec.id || hash(sig),
      format: spec.format,
      title: spec.title || 'Untitled', author: spec.author || '', copyright: spec.copyright || '',
      notes: spec.notes || '',
      width: W, height: H, cells, words,
      across: words.filter((w) => w.dir === 'across'),
      down: words.filter((w) => w.dir === 'down'),
      locked: spec.locked || null,
      unlockedWith: spec.unlockedWith ?? null,
      hasSolution: !spec.locked && cells.some((x) => !x.block && x.solution),
      elapsed: spec.elapsed || 0,
    };
  }

  C.model = { build, hash };
})(window.Crucible = window.Crucible || {});
