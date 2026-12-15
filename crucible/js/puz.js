/* .puz (Across Lite) reader.
   Layout follows the community spec: https://code.google.com/archive/p/puz/wikis/FileFormat.wiki
   Returns the shared puzzle model built by Crucible.model.build(). */
(function (C) {
  'use strict';

  function cksum(bytes, start, len, sum) {
    sum = sum || 0;
    for (let i = start; i < start + len; i++) {
      sum = (sum & 1 ? (sum >> 1) | 0x8000 : sum >> 1);
      sum = (sum + bytes[i]) & 0xffff;
    }
    return sum;
  }

  /* Column-major letters (no blocks) — the order the scrambler works in. */
  function columnLetters(sol, w, h) {
    let s = '';
    for (let c = 0; c < w; c++) for (let r = 0; r < h; r++) {
      const ch = sol[r * w + c];
      if (ch !== '.' && ch !== ':') s += ch;
    }
    return s;
  }

  function digits(key) { return String(key).padStart(4, '0').split('').map(Number); }
  function shift(s, d, sign) {
    let o = '';
    for (let i = 0; i < s.length; i++) {
      const v = s.charCodeAt(i) - 65 + sign * d[i % 4];
      o += String.fromCharCode(65 + ((v % 26) + 26) % 26);
    }
    return o;
  }
  function unshuffle(s) {
    let a = '', b = '';
    for (let i = 0; i < s.length; i++) { if (i % 2) a += s[i]; else b += s[i]; }
    return a + b; // odd positions first, then even
  }
  function shuffle(s) {
    const mid = s.length >> 1;
    let o = '';
    for (let i = 0; i < mid; i++) o += s[mid + i] + s[i];
    if (s.length % 2) o += s[s.length - 1];
    return o;
  }
  function unscrambleString(s, key) {
    const d = digits(key), l = s.length;
    for (let i = 3; i >= 0; i--) {
      const k = d[i];
      s = unshuffle(s);
      s = s.slice(l - k) + s.slice(0, l - k);
      s = shift(s, d, -1);
    }
    return s;
  }
  function scrambleString(s, key) {
    const d = digits(key);
    for (const k of d) { s = shift(s, d, 1); s = s.slice(k) + s.slice(0, k); s = shuffle(s); }
    return s;
  }
  function restoreColumns(sol, w, h, letters) {
    const out = sol.split('');
    let j = 0;
    for (let c = 0; c < w; c++) for (let r = 0; r < h; r++) {
      const i = r * w + c;
      if (out[i] !== '.' && out[i] !== ':') out[i] = letters[j++];
    }
    return out.join('');
  }
  function strCksum(s) {
    const b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 0xff;
    return cksum(b, 0, b.length);
  }

  /* Locked puzzles hide the answer behind a 4-digit key. There are only 10,000
     keys and the file stores a checksum of the real answer, so try them all. */
  function unlock(sol, w, h, target) {
    const letters = columnLetters(sol, w, h);
    if (!/^[A-Z]*$/.test(letters)) return null;
    for (let key = 0; key <= 9999; key++) {
      const plain = unscrambleString(letters, key);
      if (strCksum(plain) === target) return { key, solution: restoreColumns(sol, w, h, plain) };
    }
    return null;
  }

  function parse(buffer) {
    const b = new Uint8Array(buffer);
    const magic = [65, 67, 82, 79, 83, 83, 38, 68, 79, 87, 78, 0]; // ACROSS&DOWN\0
    let base = -1;
    outer: for (let i = 2; i + magic.length <= b.length; i++) {
      for (let j = 0; j < magic.length; j++) if (b[i + j] !== magic[j]) continue outer;
      base = i - 2; break;
    }
    if (base < 0) throw new Error('This is not a .puz file: the ACROSS&DOWN marker is missing.');
    const dv = new DataView(buffer, base);
    const version = String.fromCharCode(...b.slice(base + 0x18, base + 0x1b)).replace(/\0/g, '');
    const utf8 = parseFloat(version) >= 2;
    const w = b[base + 0x2c], h = b[base + 0x2d];
    const nClues = dv.getUint16(0x2e, true);
    const puzzleType = dv.getUint16(0x30, true);
    const scrambledTag = dv.getUint16(0x32, true);
    const scrambledCk = dv.getUint16(0x1e, true);
    const n = w * h;
    if (!w || !h) throw new Error('This .puz file says its grid is empty.');
    let p = base + 0x34;
    const latin = (arr) => String.fromCharCode(...arr);
    let solution = latin(b.slice(p, p + n)); p += n;
    const fill = latin(b.slice(p, p + n)); p += n;
    if (p > b.length) throw new Error('This .puz file is cut short.');

    const dec = utf8 ? new TextDecoder('utf-8') : null;
    function str() {
      let e = p;
      while (e < b.length && b[e] !== 0) e++;
      const raw = b.slice(p, e);
      p = e + 1;
      return dec ? dec.decode(raw) : latin(raw);
    }
    const title = str(), author = str(), copyright = str();
    const clueTexts = [];
    for (let i = 0; i < nClues; i++) clueTexts.push(str());
    const notes = p < b.length ? str() : '';

    // Extensions: 4-char code, uint16 length, uint16 checksum, data, NUL.
    const ext = {};
    while (p + 8 <= b.length) {
      const code = latin(b.slice(p, p + 4));
      if (!/^[A-Z]{4}$/.test(code)) break;
      const len = b[p + 4] | (b[p + 5] << 8);
      ext[code] = b.slice(p + 8, p + 8 + len);
      p += 8 + len + 1;
    }

    let rebusTable = null, rebusAnswers = {};
    if (ext.GRBS && ext.RTBL) {
      rebusTable = ext.GRBS;
      const txt = dec ? dec.decode(ext.RTBL) : latin(ext.RTBL);
      txt.split(';').forEach((pair) => {
        const k = pair.indexOf(':');
        if (k > 0) rebusAnswers[parseInt(pair.slice(0, k).trim(), 10)] = pair.slice(k + 1);
      });
    }
    // User's own rebus entries, saved by Across Lite.
    let userRebus = null;
    if (ext.RUSR) {
      userRebus = [];
      let s = 0;
      for (let i = 0; i < n; i++) {
        let e = s;
        while (e < ext.RUSR.length && ext.RUSR[e] !== 0) e++;
        userRebus.push(latin(ext.RUSR.slice(s, e)));
        s = e + 1;
      }
    }

    let locked = scrambledTag & 0x0004 ? { checksum: scrambledCk } : null;
    let unlockedWith = null;
    if (locked) {
      const res = unlock(solution, w, h, scrambledCk);
      if (res) { solution = res.solution; unlockedWith = res.key; locked = null; }
    }

    const cells = [];
    for (let i = 0; i < n; i++) {
      const ch = solution[i];
      const block = ch === '.' || ch === ':';
      const cell = { block };
      if (!block) {
        let ans = ch;
        if (rebusTable && rebusTable[i]) ans = rebusAnswers[rebusTable[i] - 1] || ch;
        cell.solution = locked ? null : ans;
        const f = fill[i];
        let entry = f === '-' || f === '.' || f === ':' ? '' : f;
        if (userRebus && userRebus[i]) entry = userRebus[i];
        cell.entry = entry;
        if (ext.GEXT) {
          const g = ext.GEXT[i];
          if (g & 0x80) cell.circled = true;
          if (g & 0x40) cell.revealed = true;
          if (g & 0x20) cell.wrong = true;
          if (g & 0x10) cell.corrected = true;
        }
      }
      cells.push(cell);
    }

    let timer = 0;
    if (ext.LTIM) timer = parseInt(latin(ext.LTIM).split(',')[0], 10) || 0;

    return C.model.build({
      format: 'puz',
      title, author, copyright, notes,
      width: w, height: h, cells,
      diagramless: puzzleType === 0x0401,
      clueTexts,            // .puz lists clues by number, across before down
      locked,
      unlockedWith,
      elapsed: timer,
    });
  }

  C.puz = { parse, cksum, unscrambleString, scrambleString, columnLetters, strCksum };
})(window.Crucible = window.Crucible || {});
