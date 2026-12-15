/* .jpz (Crossword Compiler) reader. Handles plain XML and the zipped variant. */
(function (C) {
  'use strict';

  async function unzipFirst(buf) {
    const b = new Uint8Array(buf), dv = new DataView(buf);
    let p = 0;
    while (p + 30 < b.length && dv.getUint32(p, true) === 0x04034b50) {
      const method = dv.getUint16(p + 8, true);
      let size = dv.getUint32(p + 18, true);
      const nameLen = dv.getUint16(p + 26, true), extra = dv.getUint16(p + 28, true);
      const start = p + 30 + nameLen + extra;
      if (size === 0) { // sizes stored in the central directory instead
        const cd = findCentral(b, dv, p);
        if (cd != null) size = cd;
      }
      const data = b.slice(start, start + size);
      if (method === 0) return new TextDecoder().decode(data);
      if (method === 8) {
        const ds = new DecompressionStream('deflate-raw');
        const out = await new Response(new Blob([data]).stream().pipeThrough(ds)).arrayBuffer();
        return new TextDecoder().decode(out);
      }
      throw new Error('This .jpz is compressed in a way Crucible cannot read.');
    }
    throw new Error('This .jpz archive is empty.');
  }
  function findCentral(b, dv, localOffset) {
    for (let i = b.length - 46; i >= 0; i--) {
      if (dv.getUint32(i, true) === 0x02014b50 && dv.getUint32(i + 42, true) === localOffset) return dv.getUint32(i + 20, true);
    }
    return null;
  }

  function range(s) {
    const [a, z] = String(s).split('-').map(Number);
    const out = [];
    for (let i = a; i <= (z || a); i++) out.push(i);
    return out;
  }

  async function parse(buffer) {
    const b = new Uint8Array(buffer);
    const text = b[0] === 0x50 && b[1] === 0x4b ? await unzipFirst(buffer) : new TextDecoder().decode(b);
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('This .jpz file is not valid XML.');
    const q = (sel, root) => (root || doc).getElementsByTagName(sel);
    const grid = q('grid')[0];
    if (!grid) throw new Error('This .jpz file has no crossword grid.');
    const W = +grid.getAttribute('width'), H = +grid.getAttribute('height');
    const cells = Array.from({ length: W * H }, () => ({ block: true, void: true }));
    Array.from(q('cell', grid)).forEach((el) => {
      const x = +el.getAttribute('x') - 1, y = +el.getAttribute('y') - 1;
      const type = el.getAttribute('type');
      const cell = {};
      if (type === 'block') cell.block = true;
      else if (type === 'void') { cell.block = true; cell.void = true; }
      else {
        cell.solution = (el.getAttribute('solution') || '').toUpperCase() || null;
        const n = el.getAttribute('number'); if (n) cell.number = n;
        if (el.getAttribute('background-shape') === 'circle') cell.circled = true;
        const bg = el.getAttribute('background-color'); if (bg) cell.shaded = bg;
        const given = el.getAttribute('solve-state');
        if (given) cell.entry = given.toUpperCase();
        if (type === 'clue') { cell.block = true; }
        cell.bars = { top: el.getAttribute('top-bar') === 'true', left: el.getAttribute('left-bar') === 'true',
          right: el.getAttribute('right-bar') === 'true', bottom: el.getAttribute('bottom-bar') === 'true' };
      }
      cells[y * W + x] = cell;
    });

    const words = {};
    Array.from(q('word')).forEach((w) => {
      let list = [];
      if (w.getAttribute('x')) {
        const xs = range(w.getAttribute('x')), ys = range(w.getAttribute('y'));
        xs.forEach((x) => ys.forEach((y) => list.push((y - 1) * W + (x - 1))));
      }
      Array.from(q('cells', w)).forEach((c) => {
        range(c.getAttribute('x')).forEach((x) => range(c.getAttribute('y')).forEach((y) => list.push((y - 1) * W + (x - 1))));
      });
      words[w.getAttribute('id')] = list;
    });

    const clues = { across: [], down: [] };
    Array.from(q('clues')).forEach((block, i) => {
      const t = (q('title', block)[0] || {}).textContent || '';
      const dir = /down/i.test(t) ? 'down' : /across/i.test(t) ? 'across' : i === 0 ? 'across' : 'down';
      Array.from(q('clue', block)).forEach((cl) => {
        clues[dir].push({
          num: cl.getAttribute('number') || '',
          text: cl.textContent.trim(),
          enumeration: cl.getAttribute('format') || '',
          cells: words[cl.getAttribute('word')],
        });
      });
    });

    const meta = (tag) => { const e = q(tag)[0]; return e ? e.textContent.trim() : ''; };
    return C.model.build({
      format: 'jpz', title: meta('title'), author: meta('creator'), copyright: meta('copyright'),
      notes: meta('instructions') || meta('description'),
      width: W, height: H, cells, clues,
    });
  }

  C.jpz = { parse };
})(window.Crucible = window.Crucible || {});
