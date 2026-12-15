/*
 * numerals: the time right now, written ten ways down the sides of the page. babylonian (base 60,
 * which is why an hour has sixty minutes), maya (base 20, with a shell for zero), roman (no zero at
 * all; bede wrote nulla), old cyrillic (letters under a titlo), binary, and the digits of hindi,
 * thai, arabic, chinese and japanese. the corner button switches to the seconds counted aloud in
 * the eight languages i've studied, with a latin spelling under the ones in other scripts.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "numerals", BG = "#050b09";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const INK = "223,243,234", HOT = "#5fd3a5";
  const pad = (n) => String(n).padStart(2, "0");
  const digits = (set) => (n) => pad(n).replace(/\d/g, (d) => set[d]);

  // ---- writing a number 0..59 ----
  const ROMAN = (n) => {
    if (!n) return "N";
    const T = [[50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
    let s = ""; for (const [v, r] of T) while (n >= v) { s += r; n -= v; } return s;
  };
  const CYR_U = ["", "а", "в", "г", "д", "є", "ѕ", "з", "и", "ѳ"], CYR_T = ["", "і", "к", "л", "м", "н"];
  const CYR = (n) => { if (!n) return ""; const t = (n / 10) | 0, u = n % 10; return t === 1 ? (u ? CYR_U[u] + "і" : "і") : CYR_T[t] + CYR_U[u]; };
  const HAN = "〇一二三四五六七八九";
  const hanzi = (n, zero) => { if (!n) return zero; const t = (n / 10) | 0, u = n % 10; return (t > 1 ? HAN[t] : "") + (t ? "十" : "") + (u ? HAN[u] : ""); };
  const CHINESE = (h, m, s) => `${hanzi(h, "零")}点${m ? (m < 10 ? "零" : "") + hanzi(m) + "分" : "零分"}${hanzi(s, "零")}秒`;
  const JAPANESE = (h, m, s) => `${hanzi(h, "零")}時${hanzi(m, "零")}分${hanzi(s, "零")}秒`;

  // ---- saying a number 0..59 ----
  const RU_U = ["ноль", "один", "два", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять", "десять", "одиннадцать", "двенадцать", "тринадцать", "четырнадцать", "пятнадцать", "шестнадцать", "семнадцать", "восемнадцать", "девятнадцать"];
  const RU_T = ["", "", "двадцать", "тридцать", "сорок", "пятьдесят"];
  const DE_U = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf", "dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn", "achtzehn", "neunzehn"];
  const DE_T = ["", "", "zwanzig", "dreißig", "vierzig", "fünfzig"];
  const ES_U = ["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte", "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve"];
  const ES_T = ["", "", "", "treinta", "cuarenta", "cincuenta"];
  const LV_U = ["nulle", "viens", "divi", "trīs", "četri", "pieci", "seši", "septiņi", "astoņi", "deviņi"];
  const LV_S = ["", "vien", "div", "trīs", "četr", "piec", "seš", "septiņ", "astoņ", "deviņ"];
  const HI = "शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ".split(" ");
  const TH_U = ["ศูนย์", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
  const JA_U = ["ゼロ", "いち", "に", "さん", "よん", "ご", "ろく", "なな", "はち", "きゅう"];
  // ---- and spelling it in latin letters: scientific transliteration for russian, iast for hindi
  // (with the silent final a dropped, as hindi speaks it), paiboon for thai, pinyin for chinese,
  // hepburn for japanese. the last three carry their tones or long vowels.
  const RU_LAT = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "ž", з: "z", и: "i", й: "j", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "x", ц: "c", ч: "č", ш: "š", щ: "šč", ы: "y", ь: "ʹ", э: "è", ю: "ju", я: "ja" };
  const HI_LAT = "śūnya ek do tīn cār pām̐c chah sāt āṭh nau das gyārah bārah terah caudah paṃdrah solah satrah aṭhārah unnīs bīs ikkīs bāīs teīs caubīs paccīs chabbīs sattāīs aṭṭhāīs untīs tīs iktīs battīs taiṃtīs cauṃtīs paiṃtīs chattīs saiṃtīs aṛtīs untālīs cālīs iktālīs bayālīs taiṃtālīs cavālīs paiṃtālīs chiyālīs saiṃtālīs aṛtālīs uncās pacās ikyāvan bāvan tirpan cauvan pacpan chappan sattāvan aṭṭhāvan unsaṭh".split(" ");
  const TH_LAT = ["sǔun", "nʉ̀ng", "sɔ̌ɔng", "sǎam", "sìi", "hâa", "hòk", "jèt", "bpɛ̀ɛt", "gâao"];
  const PY = ["líng", "yī", "èr", "sān", "sì", "wǔ", "liù", "qī", "bā", "jiǔ"];
  const JA_LAT = ["zero", "ichi", "ni", "san", "yon", "go", "roku", "nana", "hachi", "kyū"];
  const ROM = {
    russian: (w) => w.replace(/[а-я]/g, (c) => RU_LAT[c]),
    hindi: (w, n) => HI_LAT[n],
    thai: (w, n) => { if (n < 10) return TH_LAT[n]; const t = (n / 10) | 0, u = n % 10; return [t === 1 ? "" : t === 2 ? "yîi" : TH_LAT[t], "sìp", u === 1 ? "èt" : u ? TH_LAT[u] : ""].filter(Boolean).join("-"); },
    chinese: (w, n) => { if (n < 10) return PY[n]; const t = (n / 10) | 0, u = n % 10; return ((t > 1 ? PY[t] : "") + "shí" + (u ? (u === 2 ? "’" : "") + PY[u] : "")); },
    japanese: (w, n) => { if (n < 10) return JA_LAT[n]; const t = (n / 10) | 0, u = n % 10; return (t > 1 ? JA_LAT[t] : "") + "jū" + (u ? JA_LAT[u] : ""); },
  };
  const SAY = [
    ["russian", (n) => n < 20 ? RU_U[n] : RU_T[(n / 10) | 0] + (n % 10 ? " " + RU_U[n % 10] : "")],
    ["german", (n) => n < 20 ? DE_U[n] : (n % 10 ? (n % 10 === 1 ? "ein" : DE_U[n % 10]) + "und" : "") + DE_T[(n / 10) | 0]],
    ["spanish", (n) => n < 30 ? ES_U[n] : ES_T[(n / 10) | 0] + (n % 10 ? " y " + ES_U[n % 10] : "")],
    ["latvian", (n) => n < 10 ? LV_U[n] : n === 10 ? "desmit" : n < 20 ? LV_S[n % 10] + "padsmit" : LV_S[(n / 10) | 0] + "desmit" + (n % 10 ? " " + LV_U[n % 10] : "")],
    ["hindi", (n) => HI[n]],
    ["thai", (n) => { if (n < 10) return TH_U[n]; const t = (n / 10) | 0, u = n % 10; return (t === 1 ? "" : t === 2 ? "ยี่" : TH_U[t]) + "สิบ" + (u === 1 ? "เอ็ด" : u ? TH_U[u] : ""); }],
    ["chinese", (n) => hanzi(n, "零")],
    ["japanese", (n) => { if (n < 10) return JA_U[n]; const t = (n / 10) | 0, u = n % 10; return (t > 1 ? JA_U[t] : "") + "じゅう" + (u ? JA_U[u] : ""); }],
  ];

  const scene = {
    accent: HOT, bg: BG, mode: 0,
    setup(x, w, h) { this.x = x; this.w = w; this.h = h; this.sec = -1; this.changed = 0; },
    // ---- the drawn systems ----
    mayaDigit(cx, top, d, u) {             // one base-20 digit: dots over bars, or the shell
      const x = this.x;
      if (!d) {
        x.lineWidth = Math.max(1, u * 0.16);
        x.beginPath(); x.ellipse(cx, top + u * 0.55, u * 1.35, u * 0.55, 0, 0, 7); x.stroke();
        x.beginPath(); x.moveTo(cx - u * 0.9, top + u * 0.45); x.quadraticCurveTo(cx, top + u * 0.95, cx + u * 0.9, top + u * 0.45); x.stroke();
        x.beginPath(); x.moveTo(cx - u * 0.3, top + u * 0.15); x.lineTo(cx - u * 0.15, top + u * 0.62); x.moveTo(cx + u * 0.3, top + u * 0.15); x.lineTo(cx + u * 0.15, top + u * 0.62); x.stroke();
        return u * 1.1;
      }
      const bars = (d / 5) | 0, dots = d % 5; let y = top;
      if (dots) { for (let i = 0; i < dots; i++) { x.beginPath(); x.arc(cx + (i - (dots - 1) / 2) * u * 0.62, y + u * 0.25, u * 0.22, 0, 7); x.fill(); } y += u * 0.62; }
      for (let i = 0; i < bars; i++) { x.fillRect(cx - u * 1.35, y, u * 2.7, u * 0.36); y += u * 0.56; }
      return y - top;
    },
    maya(x0, top, v, u) {                  // v < 60: two base-20 places, the twenties on top
      const hi = (v / 20) | 0, lo = v % 20, cx = x0 + u * 1.35;
      const hh = hi ? this.mayaHeight(hi, u) + u * 0.45 : 0, lh = this.mayaHeight(lo, u), H = u * 2.6;
      let y = top + H - hh - lh;
      if (hi) { this.mayaDigit(cx, y, hi, u); y += hh; }
      this.mayaDigit(cx, y, lo, u);
      return u * 2.7;
    },
    mayaHeight(d, u) { return d ? (d % 5 ? u * 0.62 : 0) + ((d / 5) | 0) * u * 0.56 : u * 1.1; },
    babylon(x0, top, v, u) {               // one base-60 digit: corner wedges for tens, upright wedges for ones
      const x = this.x, t = (v / 10) | 0, o = v % 10;
      const ROWS = [[], [1], [2], [3], [2, 2], [3, 2], [3, 3], [4, 3], [4, 4], [3, 3, 3]];
      const TROWS = [[], [1], [2], [3], [2, 2], [3, 2]];
      let cx = x0;
      if (!v) {                            // the late placeholder: two slanted wedges
        x.save(); x.globalAlpha *= 0.55;
        for (const dy of [0, u * 0.7]) { x.save(); x.translate(x0 + u * 0.5, top + u * 0.5 + dy); x.rotate(-0.7); this.wedge(0, -u * 0.35, u * 0.6); x.restore(); }
        x.restore(); return u * 1.2;
      }
      if (t) {
        const R = TROWS[t], cols = Math.max(...R), rh = u * 0.85, y0 = top + (u * 2.3 - R.length * rh) / 2;
        R.forEach((n, r) => { for (let i = 0; i < n; i++) this.corner(cx + u * 0.5 + i * u * 0.62, y0 + rh * (r + 0.5), u * 0.9); });
        cx += cols * u * 0.62 + u * 0.45;
      }
      if (o) {
        const R = ROWS[o], cols = Math.max(...R), rh = u * 2.3 / Math.max(2, R.length);
        R.forEach((n, r) => { for (let i = 0; i < n; i++) this.wedge(cx + u * 0.3 + i * u * 0.5, top + r * rh, R.length > 1 ? rh * 0.95 : u * 1.6); });
        cx += cols * u * 0.5 + u * 0.1;
      }
      return cx - x0;
    },
    wedge(cx, top, len) {                  // an upright wedge: a triangular head and a tail
      const x = this.x, hw = len * 0.22;
      x.beginPath(); x.moveTo(cx - hw, top); x.lineTo(cx + hw, top); x.lineTo(cx + len * 0.04, top + len * 0.42);
      x.lineTo(cx + len * 0.035, top + len); x.lineTo(cx - len * 0.035, top + len); x.lineTo(cx - len * 0.04, top + len * 0.42); x.closePath(); x.fill();
    },
    corner(cx, cy, s) {                    // a corner wedge, the sign for ten
      const x = this.x;
      x.beginPath(); x.moveTo(cx + s * 0.3, cy - s * 0.4); x.lineTo(cx - s * 0.32, cy); x.lineTo(cx + s * 0.3, cy + s * 0.4); x.lineTo(cx + s * 0.05, cy); x.closePath(); x.fill();
    },
    // ---- layout ----
    fit(str, font, size, maxW) {
      const x = this.x; x.font = `${size}px ${font}`;
      const m = x.measureText(str).width; if (m > maxW) { size = Math.max(9, size * maxW / m); x.font = `${size}px ${font}`; }
      return size;
    },
    label(txt, x0, y, fs) { const x = this.x; x.font = `${Math.round(fs * 0.48)}px ${MONO}`; x.fillStyle = `rgba(${INK},0.42)`; x.textAlign = "left"; x.fillText(txt, x0, y); },
    tiles(now) {
      const d = new Date(), H = d.getHours(), M = d.getMinutes(), S = d.getSeconds();
      const fade = Math.min(1, (now - this.changed) / 0.35);
      if (this.mode === 0) return [
        ["babylonian · base 60", 2.9, (x0, y, fs, gw) => { const u = Math.min(fs * 0.55, gw / 15); let cx = x0; [H, M, S].forEach((v) => { cx += this.babylon(cx, y + fs * 0.2, v, u) + u * 0.9; }); }],
        ["maya · base 20", 2.9, (x0, y, fs, gw) => { const u = Math.min(fs * 0.5, gw / 11); [H, M, S].forEach((v, i) => this.maya(x0 + i * u * 3.6, y + fs * 0.2, v, u)); }],
        ["roman · no zero", 1.7, (x0, y, fs, gw) => this.text([H, M, S].map(ROMAN).join(" : "), x0, y, fs, gw, SERIF)],
        ["old cyrillic · letters", 1.7, (x0, y, fs, gw) => this.cyril([H, M, S], x0, y, fs, gw)],
        ["binary · base 2", 2.0, (x0, y, fs) => this.bits([H, M, S], x0, y, fs)],
        ["hindi · देवनागरी", 1.7, (x0, y, fs, gw) => this.text([H, M, S].map(digits("०१२३४५६७८९")).join(":"), x0, y, fs, gw)],
        ["thai · ไทย", 1.7, (x0, y, fs, gw) => this.text([H, M, S].map(digits("๐๑๒๓๔๕๖๗๘๙")).join(":"), x0, y, fs, gw)],
        ["arabic · عربي", 1.7, (x0, y, fs, gw) => this.text([H, M, S].map(digits("٠١٢٣٤٥٦٧٨٩")).join(":"), x0, y, fs, gw)],
        ["chinese · 中文", 1.7, (x0, y, fs, gw) => this.text(CHINESE(H, M, S), x0, y, fs * 0.8, gw)],
        ["japanese · 日本語", 1.7, (x0, y, fs, gw) => this.text(JAPANESE(H, M, S), x0, y, fs * 0.8, gw)],
      ];
      return SAY.map(([lang, say]) => { const rom = ROM[lang]; return [lang, rom ? 2.25 : 1.7, (x0, y, fs, gw) => {
        const one = (n, a, dy) => {
          this.x.globalAlpha = a; const w = say(n); this.text(w, x0, y + dy, fs, gw);
          if (rom) this.roman(rom(w, n), x0, y + dy, fs, gw);
        };
        if (fade < 1 && this.prevSec >= 0) one(this.prevSec, 1 - fade, -fs * 0.3 * fade);
        one(S, fade, fs * 0.3 * (1 - fade)); this.x.globalAlpha = 1;
      }]; });
    },
    roman(str, x0, y, fs, gw) {            // the latin spelling, small and quiet under the word
      const x = this.x, a = x.globalAlpha; let size = fs * 0.52;
      x.font = `italic ${size}px ${SERIF}`; const m = x.measureText(str).width;
      if (m > gw) { size = Math.max(8, size * gw / m); x.font = `italic ${size}px ${SERIF}`; }
      x.fillStyle = `rgba(${INK},0.5)`; x.textAlign = "left"; x.fillText(str, x0, y + fs * 1.72);
      x.globalAlpha = a;
    },
    text(str, x0, y, fs, gw, font) {
      const x = this.x, f = font || SERIF, size = this.fit(str, f, fs, gw);
      x.fillStyle = `rgb(${INK})`; x.textAlign = "left"; x.fillText(str, x0, y + fs * 1.05);
      return size;
    },
    cyril(vals, x0, y, fs, gw) {           // letters as numbers, each under a titlo; there is no zero
      const x = this.x, parts = vals.map(CYR), size = this.fit(parts.map((p) => p || "–").join(" : "), SERIF, fs, gw);
      let cx = x0; const base = y + fs * 1.05;
      parts.forEach((p, i) => {
        x.fillStyle = `rgba(${INK},${p ? 1 : 0.4})`; const s = p || "–", wd = x.measureText(s).width;
        x.fillText(s, cx, base);
        if (p) {
          const ty = base - size * 0.92; x.strokeStyle = `rgb(${INK})`; x.lineWidth = Math.max(1, size * 0.06);
          x.beginPath(); x.moveTo(cx + wd * 0.08, ty + size * 0.08); x.lineTo(cx + wd * 0.22, ty - size * 0.06); x.lineTo(cx + wd * 0.78, ty + size * 0.06); x.lineTo(cx + wd * 0.92, ty - size * 0.08); x.stroke();
        }
        cx += wd; if (i < 2) { x.fillStyle = `rgba(${INK},0.5)`; x.fillText(" : ", cx, base); cx += x.measureText(" : ").width; }
      });
    },
    bits(vals, x0, y, fs) {
      const x = this.x, r = fs * 0.15, sp = fs * 0.44;
      vals.forEach((v, row) => {
        for (let b = 0; b < 6; b++) {
          const on = (v >> (5 - b)) & 1, cx = x0 + r + b * sp, cy = y + fs * 0.25 + row * fs * 0.55;
          x.beginPath(); x.arc(cx, cy, r, 0, 7);
          if (on) { x.fillStyle = HOT; x.fill(); } else { x.strokeStyle = `rgba(${INK},0.3)`; x.lineWidth = 1; x.stroke(); }
        }
        x.fillStyle = `rgba(${INK},0.4)`; x.font = `${Math.round(fs * 0.42)}px ${MONO}`; x.fillText(["h", "m", "s"][row], x0 + 6 * sp + r, y + fs * 0.25 + row * fs * 0.55 + fs * 0.15);
      });
    },
    draw(now) {
      const { x, w, h } = this, d = new Date(), S = d.getSeconds();
      if (S !== this.sec) { this.prevSec = this.sec; this.sec = S; this.changed = now; }
      x.fillStyle = BG; x.fillRect(0, 0, w, h);
      const G = Math.max(0, (w - 992) / 2 + 14), tall = w < 700 || G < 150, gw = tall ? w - 28 : G - 32;
      const T = this.tiles(now), cols = tall ? [T] : [T.slice(0, Math.ceil(T.length / 2)), T.slice(Math.ceil(T.length / 2))];
      const top = tall ? 80 : Math.max(84, h * 0.11);
      const need = Math.max(...cols.map((c) => c.reduce((a, t) => a + t[1] + 0.75, 0))) + 3.4;
      const fs = Math.max(14, Math.min(30, gw / 7, (h - top - 40) / need));
      // the reference, top left: the time as we write it
      const hdr = this.mode === 0 ? `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(S)}` : String(S);
      x.fillStyle = HOT; x.textAlign = "left"; x.font = `italic ${Math.round(fs * 1.7)}px ${SERIF}`;
      const lx = tall ? 14 : Math.min(24, G * 0.08), rx = w - G + 30;
      x.fillText(hdr, lx, top + fs * 1.5);
      this.label(this.mode === 0 ? "the time, ten ways" : "the second, aloud", lx, top + fs * 2.4, fs);
      cols.forEach((col, ci) => {
        const x0 = ci ? rx : lx; let y = ci ? top : top + fs * 3.4;
        const used = col.reduce((a, t) => a + t[1] + 0.75, 0) * fs, gap = Math.max(0, Math.min(fs * 1.4, (h - 70 - y - used) / col.length));
        for (const [name, hgt, paint] of col) {
          this.label(name, x0, y, fs); y += fs * 0.45;
          x.fillStyle = `rgb(${INK})`; x.strokeStyle = `rgb(${INK})`;
          paint(x0, y, fs, tall || ci ? gw : G - lx - 14); y += fs * (hgt + 0.3) + gap;
        }
      });
    },
    frame(t) { this.draw(t); },
    still() { this.changed = -9; this.draw(0); RLLater(() => this.draw(0), 300); },
    action: {
      label: () => (scene.mode ? "numerals: spoken" : "numerals: written"),
      title: "write the time in ten number systems, or count the seconds aloud in eight languages",
      run: () => { scene.mode = 1 - scene.mode; scene.prevSec = -1; if (scene.mode && window.RLAch) RLAch.unlock("aloud"); },
    },
  };
  window.RLScenes[NAME] = scene;
})();
