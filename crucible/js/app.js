/* Crucible: the solving interface. */
(function (C) {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('crucible:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('crucible:' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem('crucible:' + k); } catch (e) { /* private mode */ } },
  };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- state ----------
  let P = null;          // puzzle model
  let S = null;          // solving state for P
  let cellEls = [];
  let tick = null;

  const settings = Object.assign({ autocheck: false, skipFilled: true,
    theme: 'terminal', case: 'upper', font: 'mono', clues: 'normal', timer: true, blink: true }, store.get('settings', {}));
  const saveSettings = () => store.set('settings', settings);
  // Display settings live on <html> so the stylesheet can switch on them, on every view.
  function applyDisplay() {
    const r = document.documentElement.dataset;
    r.theme = settings.theme; r.case = settings.case; r.font = settings.font; r.clues = settings.clues;
    r.timer = settings.timer ? 'on' : 'off'; r.blink = settings.blink ? 'on' : 'off';
  }
  applyDisplay();

  // ---------- loading ----------
  async function openFile(file) {
    try {
      const name = file.name.toLowerCase();
      const buf = await file.arrayBuffer();
      const puzzle = await parseBuffer(buf, name);
      start(puzzle, true);
    } catch (e) {
      toast(e.message || String(e), true);
    }
  }

  async function parseBuffer(buf, name) {
    const head = new Uint8Array(buf.slice(0, 64));
    const asText = () => new TextDecoder().decode(buf);
    if (/\.puz$/.test(name)) return C.puz.parse(buf);
    if (/\.ipuz$/.test(name)) return C.ipuz.parse(asText());
    if (/\.(jpz|xml)$/.test(name)) return C.jpz.parse(buf);
    // Unknown extension: sniff.
    const s = String.fromCharCode(...head);
    if (s.includes('ACROSS&DOWN')) return C.puz.parse(buf);
    if (/^\s*[{\w]/.test(s) && /[{(]/.test(s)) { try { return C.ipuz.parse(asText()); } catch (e) { /* fall through */ } }
    if (/^\s*</.test(s) || (head[0] === 0x50 && head[1] === 0x4b)) return C.jpz.parse(buf);
    throw new Error('Crucible opens .puz, .ipuz and .jpz files. This one is none of those.');
  }

  async function openUrl(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Could not load ' + url + ' (' + res.status + ').');
    return parseBuffer(await res.arrayBuffer(), url.toLowerCase().split('?')[0]);
  }

  function serialize(p) {
    // Keep the parsed model so the puzzle reopens without the file.
    return { v: 1, p };
  }

  // from: the ?p= path this puzzle was opened from, if any. only that puzzle keeps it in the address
  function start(puzzle, remember, from) {
    flush();                                     // the last edits of the puzzle being left go to that puzzle
    P = puzzle;
    const saved = store.get('s:' + P.id, null);
    S = {
      fill: P.cells.map((c) => (c.block ? '' : c.entry || '')),
      marks: P.cells.map((c) => (c.revealed ? 'revealed' : c.wrong ? 'wrong' : c.corrected ? 'corrected' : '')),
      pencil: P.cells.map(() => false),
      elapsed: P.elapsed || 0,
      solved: false, cur: P.cells.findIndex((c) => !c.block), dir: 'across',
      pencilMode: false, paused: false,
    };
    if (saved) Object.assign(S, saved, { paused: false, pencilMode: false });
    if (S.cur < 0) S.cur = 0;
    if (P.cells[S.cur].across == null && P.cells[S.cur].down != null) S.dir = 'down';
    if (remember) {
      if (!store.set('src:' + P.id, serialize(P))) toast('Browser storage is full, so this puzzle will not reopen after you close the tab.');
    }
    touchLibrary();
    render();
    show('solve');
    sizeGrid();
    history.replaceState(null, '', location.pathname + (from ? '?p=' + encodeURIComponent(from) : '') + '#' + P.id);
    startClock();
  }

  // ---------- library ----------
  function touchLibrary(p = P, s = S) {
    const lib = store.get('lib', []).filter((x) => x.id !== p.id);
    lib.unshift({ id: p.id, title: p.title, author: p.author, w: p.width, h: p.height, at: Date.now(),
      pct: progress(p, s), solved: s.solved });
    store.set('lib', lib.slice(0, 60));
  }
  function progress(p = P, s = S) {
    const open = p.cells.filter((c) => !c.block).length;
    const done = s.fill.filter((f, i) => f && !p.cells[i].block).length;
    return open ? Math.round((100 * done) / open) : 0;
  }
  function renderLibrary() {
    const lib = store.get('lib', []);
    const ol = $('#recent');
    ol.innerHTML = '';
    $('#recent-wrap').hidden = !lib.length;
    lib.forEach((x) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.className = 'rec';
      b.innerHTML = '<span class="rec-t"></span><span class="rec-a"></span><span class="rec-p"></span>';
      b.querySelector('.rec-t').textContent = x.title;
      b.querySelector('.rec-a').textContent = [x.author, x.w + '×' + x.h].filter(Boolean).join(', ');
      b.querySelector('.rec-p').textContent = x.solved ? 'solved' : x.pct + '%';
      b.style.setProperty('--pct', x.solved ? 100 : x.pct);
      b.onclick = () => reopen(x.id);
      const del = document.createElement('button');
      del.className = 'rec-x'; del.textContent = 'forget'; del.title = 'Remove from this list';
      del.onclick = () => forget(x.id);
      li.append(b, del);
      ol.append(li);
    });
  }
  function forget(id) {
    if (pending && pending.p.id === id) { clearTimeout(persistT); pending = null; }
    if (P && P.id === id) { P = null; S = null; }   // so neither a late save nor unload writes it back
    store.set('lib', store.get('lib', []).filter((y) => y.id !== id)); store.del('src:' + id); store.del('s:' + id);
    renderLibrary();
  }
  function reopen(id) {
    const src = store.get('src:' + id, null);
    if (!src) { toast('That puzzle is no longer saved here. Open the file again.', true); return; }
    start(src.p, false);
  }

  // ---------- views ----------
  function show(view) {
    $('#home').hidden = view !== 'home';
    $('#solve').hidden = view !== 'solve';
    document.body.dataset.view = view;
    if (view === 'home') { flush(); stopClock(); renderLibrary(); history.replaceState(null, '', location.pathname); }
  }

  // ---------- render ----------
  function render() {
    document.title = P.title + ' · crucible';
    $('#title').textContent = P.title;
    $('#byline').textContent = P.author ? 'by ' + P.author.replace(/^by\s+/i, '') : '';
    $('#copy').textContent = P.copyright;
    $('#notes').hidden = !P.notes;
    $('#notes').innerHTML = P.notes ? safeHtml(P.notes) : '';
    $('#locked-note').hidden = !P.locked;
    $$('.needs-solution').forEach((b) => { b.disabled = !P.hasSolution; });

    const g = $('#grid');
    g.style.setProperty('--w', P.width);
    g.style.setProperty('--h', P.height);
    g.innerHTML = '';
    // one role=row per grid row (display: contents, so the css grid still lays the cells out)
    const rows = [];
    for (let r = 0; r < P.height; r++) { const row = document.createElement('div'); row.setAttribute('role', 'row'); row.className = 'row'; g.append(row); rows.push(row); }
    const rowOf = (c) => rows[Math.min(rows.length - 1, Math.floor(c.idx / P.width))];
    cellEls = P.cells.map((c) => {
      const d = document.createElement('div');
      d.className = 'cell';
      d.setAttribute('role', 'gridcell');
      if (c.block) { d.classList.add(c.void ? 'void' : 'block'); d.setAttribute('aria-label', c.void ? 'empty' : 'black square'); rowOf(c).append(d); return d; }
      d.dataset.i = c.idx;
      if (c.number) { const n = document.createElement('span'); n.className = 'num'; n.textContent = c.number; d.append(n); }
      if (c.circled) d.classList.add('circled');
      if (c.shaded) { d.classList.add('shaded'); if (typeof c.shaded === 'string') d.style.setProperty('--shade', c.shaded); }
      ['top', 'left', 'right', 'bottom'].forEach((s) => { if (c.bars && c.bars[s]) d.classList.add('bar-' + s); });
      const l = document.createElement('span'); l.className = 'let'; d.append(l);
      rowOf(c).append(d);
      return d;
    });

    ['across', 'down'].forEach((dir) => {
      const ol = $('#' + dir);
      ol.innerHTML = '';
      $('#' + dir + '-wrap').hidden = !P[dir].length;
      P[dir].forEach((w) => {
        const li = document.createElement('li');
        li.dataset.w = w.id;
        li.innerHTML = '<span class="cn"></span><span class="ct"></span>';
        li.querySelector('.cn').textContent = w.label || w.num;
        li.querySelector('.ct').innerHTML = safeHtml(w.text) + (w.enumeration && !/\(\s*[\d,\-–\s]+\)\s*$/.test(w.text) ? ' <span class="en">(' + esc(w.enumeration) + ')</span>' : '');
        if (!w.cells.length) li.classList.add('nocells');
        ol.append(li);
      });
    });
    P.cells.forEach((c, i) => { if (!c.block) paintCell(i); });
    $('#app').classList.toggle('solved', S.solved);
    sizeGrid();
    highlight();
    syncToggles();
  }

  function paintCell(i) {
    const d = cellEls[i];
    const v = S.fill[i] || '';
    const l = d.querySelector('.let');
    l.textContent = v;
    d.classList.toggle('filled', !!v);
    const c = P.cells[i], r = Math.floor(i / P.width) + 1, col = (i % P.width) + 1;
    d.setAttribute('aria-label', (c.number ? c.number + ', ' : '') + 'row ' + r + ', column ' + col + ', ' + (v ? v.split('').join(' ') + (S.pencil[i] ? ' (pencil)' : '') : 'blank'));
    d.classList.toggle('long', v.length > 1);
    d.style.setProperty('--len', Math.max(1, v.length));
    d.classList.toggle('pencil', !!(v && S.pencil[i]));
    ['wrong', 'revealed', 'corrected'].forEach((m) => d.classList.toggle(m, S.marks[i] === m));
    if (P.cells[i].given) d.classList.add('given');
  }

  function heat(i) {
    // The thermal skin lets a freshly written letter glow and cool down.
    const d = cellEls[i];
    if (reduceMotion || !d) return;
    d.classList.remove('hot');
    void d.offsetWidth;
    d.classList.add('hot');
  }

  function word(i, dir) {
    const c = P.cells[i];
    const w = c && c[dir || S.dir];
    return w == null ? null : P.words[w];
  }

  function highlight() {
    cellEls.forEach((d) => { d.classList.remove('cur', 'inword', 'crossword'); if (d.dataset.i) d.setAttribute('aria-selected', 'false'); });
    $$('#across li, #down li').forEach((li) => li.classList.remove('on', 'cross'));
    const w = word(S.cur);
    const other = word(S.cur, S.dir === 'across' ? 'down' : 'across');
    if (w) w.cells.forEach((i) => cellEls[i].classList.add('inword'));
    if (cellEls[S.cur]) { cellEls[S.cur].classList.add('cur'); cellEls[S.cur].setAttribute('aria-selected', 'true'); }
    const bar = $('#cluebar');
    if (w) {
      bar.querySelector('.n').textContent = (w.label || w.num) + (w.dir === 'across' ? 'a' : 'd');
      bar.querySelector('.t').innerHTML = safeHtml(w.text) + (w.enumeration && !/\(\s*[\d,\-–\s]+\)\s*$/.test(w.text) ? ' <span class="en">(' + esc(w.enumeration) + ')</span>' : '');
      const li = $('li[data-w="' + w.id + '"]');
      if (li) { li.classList.add('on'); scrollIntoList(li); }
    } else {
      bar.querySelector('.n').textContent = '';
      bar.querySelector('.t').textContent = '';
    }
    if (other) {
      const li = $('li[data-w="' + other.id + '"]');
      if (li) { li.classList.add('cross'); scrollIntoList(li); }
    }
    $$('#across li, #down li').forEach((li) => {
      const ww = P.words[+li.dataset.w];
      li.classList.toggle('done', !!ww.cells.length && ww.cells.every((i) => S.fill[i]));
    });
  }
  function scrollIntoList(li) {
    const box = li.closest('.list-scroll');
    if (!box) return;
    const top = li.offsetTop - box.offsetTop, bottom = top + li.offsetHeight;
    if (top < box.scrollTop || bottom > box.scrollTop + box.clientHeight) box.scrollTop = top - box.clientHeight / 3;
  }

  function sizeGrid() {
    const g = $('#grid');
    if (!P || !g) return;
    const wide = window.innerWidth > 900;
    const maxW = (wide ? Math.min(window.innerWidth * 0.56, 820) : document.documentElement.clientWidth - 34) - P.width - 1;
    const top = g.getBoundingClientRect().top + window.scrollY;
    const maxH = wide ? window.innerHeight - top - 28 : Infinity;
    const s = Math.max(wide ? 20 : 14, Math.min(76, Math.floor(Math.min(maxW / P.width, (Math.max(maxH, 300) - P.height) / P.height))));
    $('#board').style.setProperty('--s', s + 'px');
    $('#board').style.setProperty('--w', P.width);
  }

  // ---------- movement ----------
  const open = (i) => i >= 0 && i < P.cells.length && !P.cells[i].block;
  function select(i, dir) {
    if (!open(i)) return;
    S.cur = i;
    if (dir) S.dir = dir;
    if (P.cells[i][S.dir] == null) S.dir = S.dir === 'across' ? 'down' : 'across';
    highlight();
    persist();
  }
  function step(dr, dc) {
    const c = P.cells[S.cur];
    let r = c.r + dr, col = c.c + dc;
    while (r >= 0 && col >= 0 && r < P.height && col < P.width) {
      const i = r * P.width + col;
      if (open(i)) return select(i);
      r += dr; col += dc;
    }
  }
  function arrow(dir, dr, dc) {
    if (S.dir !== dir && P.cells[S.cur][dir] != null) { S.dir = dir; highlight(); return; }
    step(dr, dc);
  }
  function advance() {
    const w = word(S.cur);
    if (!w) return;
    const k = w.cells.indexOf(S.cur);
    if (settings.skipFilled) {
      for (let j = k + 1; j < w.cells.length; j++) if (!S.fill[w.cells[j]]) return select(w.cells[j]);
      if (w.cells.every((i) => S.fill[i])) { if (k + 1 < w.cells.length) return select(w.cells[k + 1]); return nextWord(1, true); }
      for (let j = 0; j < k; j++) if (!S.fill[w.cells[j]]) return select(w.cells[j]);
    } else if (k + 1 < w.cells.length) return select(w.cells[k + 1]);
  }
  function retreat() {
    const w = word(S.cur);
    if (!w) return;
    const k = w.cells.indexOf(S.cur);
    if (k > 0) select(w.cells[k - 1]);
  }
  function nextWord(delta, toEmpty) {
    const list = P.words.filter((w) => w.cells.length);
    let k = list.indexOf(word(S.cur));
    for (let n = 0; n < list.length; n++) {
      k = (k + delta + list.length) % list.length;
      const w = list[k];
      const empty = w.cells.find((i) => !S.fill[i]);
      if (!toEmpty || empty != null || n === list.length - 1) {
        S.dir = w.dir;
        return select(empty != null ? empty : w.cells[0], w.dir);
      }
    }
  }

  // ---------- editing ----------
  function put(i, val) {
    if (P.cells[i].given) return;
    const was = S.fill[i];
    S.fill[i] = val;
    S.pencil[i] = !!val && S.pencilMode;
    if (S.marks[i] === 'wrong' && val !== was) S.marks[i] = val ? 'corrected' : '';
    if (S.marks[i] === 'revealed' && val !== was) S.marks[i] = '';
    if (val && settings.autocheck && P.hasSolution && !matches(i)) S.marks[i] = 'wrong';
    paintCell(i);
    if (val && val !== was) heat(i);
  }
  function type(ch) {
    if (S.solved || S.paused) return;
    put(S.cur, ch.toUpperCase());
    advance();
    after();
  }
  function backspace() {
    if (S.solved || S.paused) return;
    if (S.fill[S.cur] && !P.cells[S.cur].given) put(S.cur, '');
    else { retreat(); if (!P.cells[S.cur].given) put(S.cur, ''); }
    after();
  }
  function after() {
    highlight();
    persist();
    checkSolved();
  }

  const matches = (i) => {
    const sol = (P.cells[i].solution || '').toUpperCase(), v = (S.fill[i] || '').toUpperCase();
    return !!v && (v === sol || (sol.length > 1 && v === sol[0]));
  };

  function scope(kind) {
    if (kind === 'square') return [S.cur];
    if (kind === 'word') return (word(S.cur) || { cells: [S.cur] }).cells;
    return P.cells.filter((c) => !c.block).map((c) => c.idx);
  }
  function check(kind) {
    if (!P.hasSolution) return;
    let wrong = 0;
    scope(kind).forEach((i) => {
      if (S.fill[i] && !matches(i)) { S.marks[i] = 'wrong'; wrong++; paintCell(i); }
    });
    toast(wrong ? wrong + (wrong === 1 ? ' square is' : ' squares are') + ' wrong.' : 'Nothing wrong ' + (kind === 'puzzle' ? 'in the grid' : 'in this ' + kind) + '.');
    after();
  }
  function reveal(kind) {
    if (!P.hasSolution) return;
    scope(kind).forEach((i) => {
      if (!matches(i)) { S.fill[i] = P.cells[i].solution || ''; S.marks[i] = 'revealed'; S.pencil[i] = false; paintCell(i); heat(i); }
    });
    after();
  }
  function clear(kind) {
    const cells = kind === 'puzzle' ? scope('puzzle') : scope('word');
    cells.forEach((i) => { if (!P.cells[i].given) { S.fill[i] = ''; S.marks[i] = ''; S.pencil[i] = false; paintCell(i); } });
    if (kind === 'puzzle') { S.elapsed = 0; S.solved = false; $('#app').classList.remove('solved'); startClock(); }
    after();
  }

  function checkSolved() {
    if (S.solved) return;
    const open = P.cells.filter((c) => !c.block);
    if (!open.every((c) => S.fill[c.idx])) return;
    let ok;
    if (P.hasSolution) ok = open.every((c) => matches(c.idx));
    else if (P.locked) {
      const sol = P.cells.map((c, i) => (c.block ? '.' : (S.fill[i] || ' ')[0])).join('');
      ok = C.puz.strCksum(C.puz.columnLetters(sol, P.width, P.height)) === P.locked.checksum;
    } else return;
    if (ok) {
      S.solved = true;
      stopClock();
      persist();
      $('#app').classList.add('solved');
      celebrate();
    } else if (!$('#app').classList.contains('full-warned')) {
      $('#app').classList.add('full-warned');
      toast('The grid is full, but something is off.');
    }
  }

  let doneT = null;
  function celebrate() {
    const g = $('#grid');
    const order = P.cells.filter((c) => !c.block).map((c) => c.idx);
    // Flare from the last square typed outward.
    const o = P.cells[S.cur];
    order.forEach((i) => {
      const c = P.cells[i];
      const dist = Math.hypot(c.r - o.r, c.c - o.c);
      cellEls[i].style.setProperty('--delay', (reduceMotion ? 0 : dist * 45) + 'ms');
    });
    g.classList.remove('flare'); void g.offsetWidth; g.classList.add('flare');
    $('#done-time').textContent = fmt(S.elapsed);
    const stats = S.marks.filter((m) => m === 'revealed').length;
    $('#done-extra').textContent = stats ? stats + ' revealed' : 'nothing revealed';
    clearTimeout(doneT);
    doneT = setTimeout(() => { if (S.solved) $('#done').hidden = false; }, reduceMotion ? 0 : 900);
  }

  // ---------- rebus ----------
  function rebusOpen() {
    if (S.solved || P.cells[S.cur].given) return;
    const d = cellEls[S.cur];
    const inp = $('#rebus');
    const r = d.getBoundingClientRect();
    inp.hidden = false;
    inp.style.left = r.left + window.scrollX + 'px';
    inp.style.top = r.top + window.scrollY + 'px';
    inp.style.minWidth = r.width + 'px';
    inp.style.height = r.height + 'px';
    inp.value = S.fill[S.cur] || '';
    inp.focus();
    inp.select();
  }
  function rebusClose(commit) {
    const inp = $('#rebus');
    if (inp.hidden) return;
    inp.hidden = true;
    if (commit) {
      const v = inp.value.replace(/\s+/g, '').toUpperCase().slice(0, 12);
      put(S.cur, v);
      if (v) advance();
      after();
    }
    focusKeys();
  }

  // ---------- timer ----------
  function fmt(s) {
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0');
  }
  function startClock() {
    stopClock();
    $('#timer').textContent = fmt(S.elapsed);
    if (S.solved) return;
    tick = setInterval(() => {
      if (S.paused || document.hidden || S.solved) return;
      S.elapsed++;
      $('#timer').textContent = fmt(S.elapsed);
      if (S.elapsed % 5 === 0) persist();
    }, 1000);
  }
  function stopClock() { if (tick) clearInterval(tick); tick = null; }
  function pause(on) {
    if (S.solved) return;
    S.paused = on;
    $('#app').classList.toggle('paused', on);
    $('#pause').textContent = on ? 'resume' : 'pause';
    $('#pause').setAttribute('aria-pressed', on);
    if (!on) focusKeys();
  }

  // ---------- persistence ----------
  // saves wait 150ms so a burst of typing writes once. the wait remembers which puzzle it is for,
  // and flush() writes it straight away (when switching puzzles, going home, or leaving the page)
  let persistT = null, pending = null;
  function save(p, s) {
    const { fill, marks, pencil, elapsed, solved, cur, dir } = s;
    store.set('s:' + p.id, { fill, marks, pencil, elapsed, solved, cur, dir });
    touchLibrary(p, s);
  }
  function persist() {
    if (!P || !S) return;
    pending = { p: P, s: S };
    clearTimeout(persistT);
    persistT = setTimeout(flush, 150);
  }
  function flush() {
    clearTimeout(persistT); persistT = null;
    if (pending) { const { p, s } = pending; pending = null; save(p, s); }
  }

  // ---------- text ----------
  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  function safeHtml(s) {
    // Clue text may carry a little markup (italics for titles, etc.). Keep only that.
    const t = document.createElement('template');
    t.innerHTML = String(s);
    const ok = new Set(['I', 'B', 'EM', 'STRONG', 'SUP', 'SUB', 'U', 'S', 'SPAN', 'BR', 'SMALL']);
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 1) {
          if (!ok.has(n.tagName)) { n.replaceWith(document.createTextNode(n.textContent)); return; }
          Array.from(n.attributes).forEach((a) => n.removeAttribute(a.name));
          walk(n);
        } else if (n.nodeType !== 3) n.remove();
      });
    };
    walk(t.content);
    const d = document.createElement('div');
    d.append(t.content);
    return d.innerHTML;
  }

  let toastT = null;
  function toast(msg, bad) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.toggle('bad', !!bad);
    t.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(() => { t.hidden = true; }, 3200);
  }

  function syncToggles() {
    $('#pencil').setAttribute('aria-pressed', S ? S.pencilMode : false);
    $('#autocheck').setAttribute('aria-pressed', settings.autocheck);
    $('#skipfilled').setAttribute('aria-pressed', settings.skipFilled);
    $('#autocheck').disabled = P ? !P.hasSolution : false;
    $('#opt-timer').setAttribute('aria-pressed', settings.timer);
    $('#opt-blink').setAttribute('aria-pressed', settings.blink);
    $$('.seg[data-opt]').forEach((seg) => $$('button', seg).forEach((b) => b.setAttribute('aria-pressed', settings[seg.dataset.opt] === b.dataset.v)));
  }

  // ---------- input ----------
  function focusKeys() {
    const kb = $('#kb');
    if (document.activeElement !== kb) kb.focus({ preventScroll: true });
  }

  function onKey(e) {
    if (document.body.dataset.view !== 'solve' || !P) return;
    if (e.target.closest && e.target.closest('input:not(#kb), textarea, select')) return;
    if (!$('#done').hidden) { if (e.key === 'Escape') $('#done').hidden = true; return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (S.paused) { if (k === ' ' || k === 'Enter') { pause(false); e.preventDefault(); } return; }
    let handled = true;
    if (/^[a-zA-Z0-9]$/.test(k)) type(k);
    else if (k === 'Backspace') backspace();
    else if (k === 'Delete') { put(S.cur, ''); after(); }
    else if (k === 'ArrowLeft') arrow('across', 0, -1);
    else if (k === 'ArrowRight') arrow('across', 0, 1);
    else if (k === 'ArrowUp') arrow('down', -1, 0);
    else if (k === 'ArrowDown') arrow('down', 1, 0);
    else if (k === 'Tab') {
      // tab moves word to word while typing in the grid, and leaves it past the last (or first) word,
      // so the keyboard is never trapped; anywhere else on the page tab works as usual
      const inGrid = e.target === $('#kb');
      const list = P.words.filter((w) => w.cells.length), at = list.indexOf(word(S.cur));
      const edge = e.shiftKey ? at <= 0 : at >= list.length - 1;
      if (inGrid && !edge) nextWord(e.shiftKey ? -1 : 1, true); else handled = false;
    }
    else if (k === ' ' || k === 'Enter') select(S.cur, S.dir === 'across' ? 'down' : 'across');
    else if (k === 'Escape' || k === 'Insert') rebusOpen();
    else if (k === '.' ) togglePencil();
    else handled = false;
    if (handled) e.preventDefault();
  }

  function togglePencil() { S.pencilMode = !S.pencilMode; syncToggles(); }

  function bind() {
    document.addEventListener('keydown', onKey);
    // Phones: letters arrive through the hidden input rather than keydown.
    $('#kb').addEventListener('beforeinput', (e) => {
      if (e.inputType && e.inputType.startsWith('delete')) { e.preventDefault(); backspace(); }
    });
    $('#kb').addEventListener('input', (e) => {
      const v = e.target.value;
      e.target.value = '';
      const ch = v.slice(-1);
      if (/^[a-zA-Z0-9]$/.test(ch)) type(ch);
    });
    $('#grid').addEventListener('pointerdown', (e) => {
      const d = e.target.closest('.cell[data-i]');
      if (!d) return;
      e.preventDefault();
      const i = +d.dataset.i;
      if (i === S.cur) select(i, S.dir === 'across' ? 'down' : 'across');
      else select(i);
      focusKeys();
    });
    ['across', 'down'].forEach((dir) => $('#' + dir).addEventListener('click', (e) => {
      const li = e.target.closest('li');
      if (!li) return;
      const w = P.words[+li.dataset.w];
      if (!w.cells.length) return;
      const empty = w.cells.find((i) => !S.fill[i]);
      select(empty != null ? empty : w.cells[0], w.dir);
      focusKeys();
    }));
    $('#rebus').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); rebusClose(true); }
    });
    $('#rebus').addEventListener('blur', () => rebusClose(true));

    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      // Close any open menu on outside click or after an action.
      $$('details.menu[open]').forEach((m) => { if (!m.contains(e.target) || b) m.open = false; });
      if (!b) return;
      const [act, arg] = b.dataset.act.split(':');
      if (act === 'check') check(arg);
      else if (act === 'reveal') reveal(arg);
      else if (act === 'clear') clear(arg);
      else if (act === 'rebus') rebusOpen();
      if (act !== 'rebus') focusKeys();
    });
    $('#pencil').onclick = () => { togglePencil(); focusKeys(); };
    $('#autocheck').onclick = () => {
      settings.autocheck = !settings.autocheck; saveSettings(); syncToggles();
      if (settings.autocheck) check('puzzle');
      focusKeys();
    };
    $('#skipfilled').onclick = () => { settings.skipFilled = !settings.skipFilled; saveSettings(); syncToggles(); focusKeys(); };
    const display = (k, v) => { settings[k] = v; saveSettings(); applyDisplay(); syncToggles(); sizeGrid(); };
    $$('.seg[data-opt]').forEach((seg) => seg.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-v]');
      if (b) display(seg.dataset.opt, b.dataset.v);
    }));
    $('#opt-timer').onclick = () => display('timer', !settings.timer);
    $('#opt-blink').onclick = () => display('blink', !settings.blink);
    $('#pause').onclick = () => pause(!S.paused);
    $('#home-link').onclick = (e) => { e.preventDefault(); if (P) persist(); show('home'); };
    $('#done-close').onclick = () => { $('#done').hidden = true; };
    $$('.open-file').forEach((b) => { b.onclick = () => $('#file').click(); });
    $('#file').onchange = (e) => { const f = e.target.files[0]; if (f) openFile(f); e.target.value = ''; };
    $('#sample').onclick = () => openSample();

    // Drag and drop anywhere.
    let depth = 0;
    window.addEventListener('dragenter', (e) => { if (hasFiles(e)) { depth++; document.body.classList.add('dragging'); } });
    window.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) document.body.classList.remove('dragging'); });
    window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
    window.addEventListener('drop', (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault(); depth = 0; document.body.classList.remove('dragging');
      const f = e.dataTransfer.files[0];
      if (f) openFile(f);
    });
    window.addEventListener('resize', sizeGrid);
    // keep an open menu on screen: nudge it sideways if it would hang off either edge
    $$('details.menu').forEach((m) => m.addEventListener('toggle', () => {
      const pop = $('.pop', m); if (!pop) return;
      pop.style.translate = '';
      if (!m.open) return;
      const r = pop.getBoundingClientRect(), W = document.documentElement.clientWidth, pad = 8;
      const dx = r.left < pad ? pad - r.left : r.right > W - pad ? W - pad - r.right : 0;
      if (dx) pop.style.translate = dx + 'px 0';
    }));
    window.addEventListener('pagehide', () => { flush(); if (P && S && document.body.dataset.view === 'solve') save(P, S); });
    window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id && (!P || id !== P.id)) reopen(id); });
  }
  const hasFiles = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');

  function openSample() {
    try { start(C.ipuz.parse(C.SAMPLE), true); } catch (e) { toast(e.message, true); }
  }

  async function boot() {
    bind();
    const params = new URLSearchParams(location.search);
    const url = params.get('p');
    const id = location.hash.slice(1);
    if (url) {
      try { start(await openUrl(url), true, url); return; } catch (e) { toast(e.message, true); }
    }
    if (id && store.get('src:' + id, null)) { reopen(id); return; }
    show('home');
  }

  C.app = { boot, openFile };
  document.addEventListener('DOMContentLoaded', boot);
})(window.Crucible = window.Crucible || {});
