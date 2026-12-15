/* .ipuz reader (http://ipuz.org/crossword). Tolerant of the common variants. */
(function (C) {
  'use strict';

  function parse(text) {
    text = text.replace(/^﻿/, '').trim();
    // Some sites serve JSONP: ipuz({...})
    const m = text.match(/^[\w$.]+\(([\s\S]*)\)\s*;?$/);
    if (m) text = m[1];
    let j;
    try { j = JSON.parse(text); } catch (e) { throw new Error('This .ipuz file is not valid JSON.'); }
    const kinds = [].concat(j.kind || []);
    if (kinds.length && !kinds.some((k) => /crossword/i.test(k))) {
      throw new Error('This .ipuz file holds a ' + kinds.join(', ').replace(/^.*\//, '') + ', not a crossword.');
    }
    const W = j.dimensions && +j.dimensions.width, H = j.dimensions && +j.dimensions.height;
    if (!W || !H) throw new Error('This .ipuz file has no grid size.');
    const BLOCK = j.block ?? '#';
    const EMPTY = j.empty ?? 0;
    const grid = j.puzzle || [];
    const sol = j.solution || [];
    const saved = j.saved || [];

    const val = (v) => (v && typeof v === 'object' ? v.value ?? v.cell ?? null : v);
    const cells = [];
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const raw = grid[r] ? grid[r][c] : null;
      const cell = {};
      const label = val(raw);
      const style = raw && typeof raw === 'object' ? raw.style || {} : {};
      if (raw === null || raw === undefined) { cell.block = true; cell.void = true; }
      else if (String(label) === String(BLOCK)) cell.block = true;
      else if (label !== EMPTY && label !== String(EMPTY) && label !== '' && label != null) cell.number = String(label);
      const s = sol[r] ? val(sol[r][c]) : null;
      if (!cell.block && s != null && String(s) === String(BLOCK)) cell.block = true;
      if (!cell.block) {
        cell.solution = s == null || s === EMPTY || s === '' ? null : String(s).toUpperCase();
        if (raw && typeof raw === 'object' && raw.value) { cell.entry = String(raw.value).toUpperCase(); cell.given = true; }
        const sv = saved[r] ? val(saved[r][c]) : null;
        if (!cell.entry && sv && sv !== EMPTY && String(sv) !== String(BLOCK)) cell.entry = String(sv).toUpperCase();
        if (/circle/i.test(style.shapebg || '')) cell.circled = true;
        if (style.highlight || style.color) cell.shaded = style.color ? '#' + String(style.color).replace('#', '') : true;
        if (style.barred) {
          const b = String(style.barred).toUpperCase();
          cell.bars = { top: b.includes('T'), left: b.includes('L'), right: b.includes('R'), bottom: b.includes('B') };
        }
        if (style.border && typeof style.border === 'object') {
          /* not widely used; ignored */
        }
      }
      cells.push(cell);
    }

    const clues = { across: [], down: [] };
    Object.keys(j.clues || {}).forEach((key) => {
      const dir = /^across/i.test(key) ? 'across' : /^down/i.test(key) ? 'down' : null;
      if (!dir) return;
      [].concat(j.clues[key]).forEach((cl) => {
        let num, txt, en, cellList;
        if (Array.isArray(cl)) { [num, txt] = cl; }
        else if (typeof cl === 'string') { const mm = cl.match(/^\s*(\S+)\s+(.*)$/); num = mm ? mm[1] : ''; txt = mm ? mm[2] : cl; }
        else if (cl && typeof cl === 'object') {
          num = cl.number ?? cl.numbers?.join(', ') ?? cl.label ?? '';
          txt = cl.clue ?? '';
          en = cl.enumeration;
          if (Array.isArray(cl.cells) && cl.cells.length) {
            const zeroBased = cl.cells.some((p) => p[0] === 0 || p[1] === 0);
            const off = zeroBased ? 0 : 1;
            cellList = cl.cells.map(([x, y]) => (y - off) * W + (x - off));
          }
        }
        clues[dir].push({ num: String(num ?? ''), text: String(txt ?? ''), enumeration: en ? String(en) : '', cells: cellList, label: cl.label });
      });
    });

    const s = (v) => (v == null ? '' : typeof v === 'string' ? v : String(v));
    return C.model.build({
      format: 'ipuz',
      title: s(j.title).replace(/<[^>]+>/g, ''), author: s(j.author), copyright: s(j.copyright),
      notes: s(j.intro || j.notes || j.explanation),
      width: W, height: H, cells, clues,
    });
  }

  C.ipuz = { parse };
})(window.Crucible = window.Crucible || {});
