/*
 * verse: public-domain poems in the languages i've studied, written out a letter at a time, each
 * line followed by a plain english gloss (literal, written for this page; the pushkin is my own verse translation, credited in its byline). when a poem is
 * done it rests, fades, and the next one begins. click or tap to finish the current line.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "verse", BG = "#07060a";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const POEMS = [
    { by: "russian · александр блок, 1912", lines: [
      ["Ночь, улица, фонарь, аптека,", "night, street, streetlamp, pharmacy,"],
      ["Бессмысленный и тусклый свет.", "a senseless, dim light."],
      ["Живи ещё хоть четверть века —", "live another quarter-century, even:"],
      ["Всё будет так. Исхода нет.", "all will be the same. there is no way out."],
      ["Умрёшь — начнёшь опять сначала", "you'll die, and start again from the start,"],
      ["И повторится всё, как встарь:", "and it will all repeat, as of old:"],
      ["Ночь, ледяная рябь канала,", "night, the icy ripple of the canal,"],
      ["Аптека, улица, фонарь.", "pharmacy, street, streetlamp."]] },
    { by: "russian · фёдор тютчев, 1866", lines: [
      ["Умом Россию не понять,", "russia can't be grasped by the mind,"],
      ["Аршином общим не измерить:", "nor measured with a common yardstick:"],
      ["У ней особенная стать —", "she has a bearing all her own;"],
      ["В Россию можно только верить.", "in russia one can only believe."]] },
    { by: "russian · александр пушкин, 1829 · translated by robert lewison", lines: [
      ["Я вас любил: любовь ещё, быть может,", "i loved you; even now i may confess"],
      ["В душе моей угасла не совсем;", "some embers of my love their fire retain;"],
      ["Но пусть она вас больше не тревожит;", "but do not let it cause you more distress,"],
      ["Я не хочу печалить вас ничем.", "i do not want to sadden you again."],
      ["Я вас любил безмолвно, безнадежно,", "hopeless and tonguetied, yet i loved you dearly"],
      ["То робостью, то ревностью томим;", "with pangs the jealous and timid know;"],
      ["Я вас любил так искренно, так нежно,", "so tenderly i loved you, so sincerely"],
      ["Как дай вам бог любимой быть другим.", "i pray god grant another love you so"]] },
    { by: "russian · михаил лермонтов, 1841", lines: [
      ["Выхожу один я на дорогу;", "i go out alone onto the road;"],
      ["Сквозь туман кремнистый путь блестит;", "through the mist the flinty path gleams;"],
      ["Ночь тиха. Пустыня внемлет богу,", "the night is still. the wilderness listens to god,"],
      ["И звезда с звездою говорит.", "and star speaks with star."]] },
    { by: "german · johann wolfgang von goethe, «wandrers nachtlied ii», 1780", lines: [
      ["Über allen Gipfeln", "over all the peaks"],
      ["Ist Ruh,", "is rest,"],
      ["In allen Wipfeln", "in all the treetops"],
      ["Spürest du", "you feel"],
      ["Kaum einen Hauch;", "hardly a breath;"],
      ["Die Vögelein schweigen im Walde.", "the little birds are silent in the wood."],
      ["Warte nur, balde", "only wait: soon"],
      ["Ruhest du auch.", "you too will rest."]] },
    { by: "spanish · gustavo adolfo bécquer, rima xxi, 1871", lines: [
      ["¿Qué es poesía?, dices mientras clavas", "\"what is poetry?\" you say, as you fix"],
      ["en mi pupila tu pupila azul.", "your blue eye on mine."],
      ["¿Qué es poesía? ¿Y tú me lo preguntas?", "what is poetry? and you ask me?"],
      ["Poesía... eres tú.", "poetry... is you."]] },
    { by: "japanese · matsuo bashō, 1686", lines: [
      ["古池や", "an old pond"],
      ["蛙飛び込む", "a frog jumps in"],
      ["水の音", "the sound of water"]] },
    { by: "italian · giacomo leopardi, «l'infinito», 1819 (the opening and the close)", lines: [
      ["Sempre caro mi fu quest'ermo colle,", "always dear to me was this lonely hill,"],
      ["E questa siepe, che da tanta parte", "and this hedge, which from so much"],
      ["Dell'ultimo orizzonte il guardo esclude.", "of the farthest horizon shuts out the gaze."],
      ["E il naufragar m'è dolce in questo mare.", "and to founder is sweet to me in this sea."]] },
    { by: "chinese · 李白 li bai, «静夜思», c. 726", lines: [
      ["床前明月光，", "before my bed, bright moonlight;"],
      ["疑是地上霜。", "i take it for frost on the ground."],
      ["举头望明月，", "i raise my head to the bright moon,"],
      ["低头思故乡。", "lower it, and think of home."]] },
    { by: "romanian · mihai eminescu, 1883", lines: [
      ["Somnoroase păsărele", "sleepy little birds"],
      ["Pe la cuiburi se adună,", "are gathering at their nests,"],
      ["Se ascund în rămurele —", "hiding in the little branches:"],
      ["Noapte bună!", "good night!"]] },
    { by: "hindi · कबीर kabir, 15th century", lines: [
      ["बुरा जो देखन मैं चला, बुरा न मिलिया कोय।", "i went looking for the wicked, and found no one wicked;"],
      ["जो दिल खोजा आपना, मुझसे बुरा न कोय॥", "when i searched my own heart, there was no one worse than me."]] },
    { by: "spanish · antonio machado, «proverbios y cantares» xxix, 1912", lines: [
      ["Caminante, son tus huellas", "walker, your footprints"],
      ["el camino y nada más;", "are the road, and nothing more;"],
      ["caminante, no hay camino,", "walker, there is no road:"],
      ["se hace camino al andar.", "the road is made by walking."]] },
    { by: "swedish · karin boye, «ja visst gör det ont», 1935 (the opening)", lines: [
      ["Ja visst gör det ont när knoppar brister.", "yes, of course it hurts when buds burst."],
      ["Varför skulle annars våren tveka?", "why else would the spring hesitate?"]] },
    { by: "russian · фёдор тютчев, «silentium!», 1830", lines: [
      ["Молчи, скрывайся и таи", "be silent, hide away, and keep"],
      ["И чувства и мечты свои —", "your feelings and your dreams to yourself;"],
      ["Пускай в душевной глубине", "let them, in the depths of the soul,"],
      ["Встают и заходят оне", "rise and set"],
      ["Безмолвно, как звезды в ночи, —", "soundlessly, like stars at night;"],
      ["Любуйся ими — и молчи.", "admire them, and be silent."]] },
    { by: "russian · александр пушкин, «зимнее утро», 1829 (the opening)", lines: [
      ["Мороз и солнце; день чудесный!", "frost and sun; a wonderful day!"],
      ["Ещё ты дремлешь, друг прелестный —", "you are still dozing, my lovely friend;"],
      ["Пора, красавица, проснись:", "it's time, my beauty, wake up:"],
      ["Открой сомкнуты негой взоры", "open your eyes, closed in bliss,"],
      ["Навстречу северной Авроры,", "to meet the northern aurora,"],
      ["Звездою севера явись!", "and appear as the star of the north!"]] },
    { by: "russian · сергей есенин, 1921 (the opening)", lines: [
      ["Не жалею, не зову, не плачу,", "i don't regret, don't call, don't weep;"],
      ["Всё пройдёт, как с белых яблонь дым.", "it will all pass, like smoke from white apple trees."],
      ["Увяданья золотом охваченный,", "seized by the gold of withering,"],
      ["Я не буду больше молодым.", "i will not be young anymore."]] },
    { by: "russian · осип мандельштам, 1915 (the opening)", lines: [
      ["Бессонница. Гомер. Тугие паруса.", "insomnia. homer. taut sails."],
      ["Я список кораблей прочёл до середины:", "i have read the catalog of ships halfway through:"],
      ["Сей длинный выводок, сей поезд журавлиный,", "this long brood, this train of cranes"],
      ["Что над Элладою когда-то поднялся.", "that once rose over hellas."]] },
    { by: "german · rainer maria rilke, «herbsttag», 1902 (the opening)", lines: [
      ["Herr: es ist Zeit. Der Sommer war sehr groß.", "lord: it is time. the summer was immense."],
      ["Leg deinen Schatten auf die Sonnenuhren,", "lay your shadow on the sundials,"],
      ["und auf den Fluren laß die Winde los.", "and on the meadows let the winds loose."]] },
    { by: "german · heinrich heine, 1827", lines: [
      ["Ein Fichtenbaum steht einsam", "a spruce stands lonely"],
      ["Im Norden auf kahler Höh'.", "in the north on a bare height."],
      ["Ihn schläfert; mit weißer Decke", "it drowses; with a white blanket"],
      ["Umhüllen ihn Eis und Schnee.", "ice and snow wrap it round."],
      ["Er träumt von einer Palme,", "it dreams of a palm"],
      ["Die, fern im Morgenland,", "that, far off in the east,"],
      ["Einsam und schweigend trauert", "grieves, lonely and silent,"],
      ["Auf brennender Felsenwand.", "on a burning wall of rock."]] },
    { by: "french · paul verlaine, 1874 (the opening)", lines: [
      ["Il pleure dans mon cœur", "it weeps in my heart"],
      ["Comme il pleut sur la ville ;", "the way it rains on the town;"],
      ["Quelle est cette langueur", "what is this languor"],
      ["Qui pénètre mon cœur ?", "that seeps into my heart?"]] },
    { by: "french · guillaume apollinaire, «le pont mirabeau», 1912 (the opening)", lines: [
      ["Sous le pont Mirabeau coule la Seine", "under the mirabeau bridge flows the seine"],
      ["Et nos amours", "and our loves"],
      ["Faut-il qu'il m'en souvienne", "must i remember them"],
      ["La joie venait toujours après la peine", "joy always came after the pain"],
      ["Vienne la nuit sonne l'heure", "let night come, let the hour strike"],
      ["Les jours s'en vont je demeure", "the days go by, i remain"]] },
    { by: "spanish · gustavo adolfo bécquer, rima liii, 1871 (the opening)", lines: [
      ["Volverán las oscuras golondrinas", "the dark swallows will return"],
      ["en tu balcón sus nidos a colgar,", "to hang their nests on your balcony,"],
      ["y otra vez con el ala a sus cristales", "and once more, with their wings, at its windows"],
      ["jugando llamarán.", "they will knock, playing."]] },
    { by: "latin · catullus, 85, c. 60 bc", lines: [
      ["Odi et amo. Quare id faciam, fortasse requiris.", "i hate and i love. why do i do it, perhaps you ask."],
      ["Nescio, sed fieri sentio et excrucior.", "i don't know, but i feel it happen, and i am in torment."]] },
    { by: "japanese · 正岡子規 masaoka shiki, 1895", lines: [
      ["柿くへば", "i bite a persimmon"],
      ["鐘が鳴るなり", "and a bell rings out:"],
      ["法隆寺", "hōryū-ji"]] },
    { by: "japanese · 与謝蕪村 yosa buson, 1774", lines: [
      ["菜の花や", "rapeseed flowers;"],
      ["月は東に", "the moon in the east,"],
      ["日は西に", "the sun in the west"]] },
    { by: "chinese · 孟浩然 meng haoran, «春晓», c. 730", lines: [
      ["春眠不觉晓，", "spring sleep, unaware of the dawn;"],
      ["处处闻啼鸟。", "everywhere i hear birds singing."],
      ["夜来风雨声，", "in the night, the sound of wind and rain:"],
      ["花落知多少。", "how many flowers have fallen?"]] },
    { by: "chinese · 王之涣 wang zhihuan, «登鹳雀楼», c. 720", lines: [
      ["白日依山尽，", "the white sun sinks behind the mountains,"],
      ["黄河入海流。", "the yellow river flows into the sea."],
      ["欲穷千里目，", "to see a thousand li farther,"],
      ["更上一层楼。", "climb one more floor of the tower."]] },
  ];
  const CH = 0.075, LINE_GAP = 0.5, GLOSS = 0.9, REST = 7, FADE = 2;

  const INK = [127, 182, 255];   // fountain-pen blue
  const scene = {
    accent: "#7fb6ff", bg: "#070a12",
    // a new window size: the same poem at the same line, its type refitted
    resize(x, w, h) {
      if (!this.starts) return this.setup(x, w, h);
      this.x = x; this.w = w; this.h = h; this.wide = w / h > 1.1; this.fit();
    },
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h; this.wide = w / h > 1.1;
      this.order = RLShuffle(POEMS.map((_, i) => i)); this.q = -1;
      this.p = 0;
      this.next(null);
    },
    next(t) {
      this.q = (this.q + 1) % POEMS.length; this.p = this.order[this.q]; this.t0 = t; this.skip = 0;
      // characters in cjk scripts carry a whole word each, so they are written more slowly
      this.ch = /[\u3000-\u9fff]/.test(POEMS[this.p].lines[0][0]) ? CH * 4.5 : CH;
      this.fit();
      const P = POEMS[this.p];
      // schedule: when each line starts
      this.starts = []; let s = 1;
      for (const l of P.lines) { this.starts.push(s); s += l[0].length * this.ch + LINE_GAP; }
      this.end = s + GLOSS;
    },
    fit() {
      const P = POEMS[this.p], x = this.x, n = P.lines.length;
      // size the russian so the longest line fits the width and the whole poem fits the height
      x.font = `italic 100px ${SERIF}`;
      const longest = Math.max(...P.lines.map((l) => x.measureText(l[0]).width));
      // the poem and its attribution share the space below the header, which would otherwise hide the byline
      const hd = document.querySelector("header");
      this.hb = hd ? Math.max(0, hd.getBoundingClientRect().bottom / (window.RLK || 1)) : 0;
      this.fs = Math.min(this.w * 0.9 / longest * 100, (this.h - this.hb) * 0.78 / (n * 1.95 + 0.9), this.wide ? (document.documentElement.classList.contains("exploring") ? 96 : 58) : 30);
    },
    draw(e, alpha) {
      const { x, w, h, fs } = this, P = POEMS[this.p];
      x.fillStyle = "#070a12"; x.fillRect(0, 0, w, h);
      x.font = `100px ${MONO}`;
      const gw = Math.max(...P.lines.map((l) => x.measureText(l[1]).width)) / 100;
      const lh = fs * 1.95, gs = Math.min(Math.max(11, fs * 0.3), (w * 0.9) / Math.max(1, gw)), hb = this.hb || 0;
      // centered below the header, with room above the first line for the byline
      const top = Math.max(hb + fs * 1.2 + gs * 1.4, hb + (h - hb - lh * P.lines.length + fs * 1.2) / 2 + fs * 0.6);
      const lx = this.wide ? w * 0.05 : w * 0.05;
      // faint ruled lines, like a notebook
      x.fillStyle = "rgba(127,182,255,0.08)";
      for (let y = top + fs * 0.25; y < h; y += lh) x.fillRect(0, y, w, 1);
      x.textAlign = "left"; x.textBaseline = "alphabetic";
      x.font = `${gs}px ${MONO}`; x.fillStyle = `rgba(${INK},${(0.85 * alpha).toFixed(3)})`;
      x.fillText(P.by, lx, top - fs * 1.2);
      P.lines.forEach(([ru, en], k) => {
        const st = this.starts[k], y = top + k * lh;
        if (e < st) return;
        const n = Math.min(ru.length, (e - st) / this.ch), full = Math.floor(n);
        x.font = `italic ${fs}px ${SERIF}`;
        x.fillStyle = `rgba(242,239,230,${(0.82 * alpha).toFixed(3)})`;
        x.fillText(ru.slice(0, full), lx, y);
        if (full < ru.length) {          // the letter being written: lavender, fading up
          const px = lx + x.measureText(ru.slice(0, full)).width, f = n - full;
          x.fillStyle = `rgba(${INK},${(f * alpha).toFixed(3)})`;
          x.fillText(ru[full], px, y);
          x.fillStyle = `rgba(${INK},${(0.9 * alpha).toFixed(3)})`;
          x.beginPath(); x.arc(px + x.measureText(ru[full]).width * f, y + fs * 0.12, Math.max(1.5, fs * 0.04), 0, 7); x.fill();
        }
        const ge = e - (st + ru.length * this.ch);
        if (ge > 0) {
          x.font = `${gs}px ${MONO}`;
          x.fillStyle = `rgba(185,179,166,${(Math.min(1, ge / GLOSS) * 0.6 * alpha).toFixed(3)})`;
          x.fillText(en, lx + fs * 0.1, y + gs * 1.7);
        }
      });
    },
    frame(t) {
      if (this.t0 === null || t < this.t0) this.t0 = t;
      if (this.hurry) {                 // jump to the end of the line being written
        const e = t - this.t0, P = POEMS[this.p];
        const k = this.starts.findIndex((s, i) => e >= s && e < s + P.lines[i][0].length * this.ch);
        if (k >= 0) this.t0 -= this.starts[k] + P.lines[k][0].length * this.ch - e;
        this.hurry = false;
      }
      const e = t - this.t0;
      if (e > this.end + REST + FADE) { this.next(t); this.draw(0, 1); return; }
      this.draw(e, e > this.end + REST ? 1 - (e - this.end - REST) / FADE : 1);
    },
    still() { this.draw(this.end + 1, 1); },
    text(i) { return POEMS[this.p].lines[i][0]; },   // for the sound: the line being written
  };

  window.addEventListener("pointerdown", (e) => {
    const r = document.documentElement;
    if (r.dataset.bg !== NAME || r.classList.contains("still") || e.target.closest("a,button,input,textarea,select,label,.panel,header")) return;
    scene.hurry = true;
  });
  window.RLScenes[NAME] = scene;
})();
