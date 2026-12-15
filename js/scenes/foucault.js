/*
 * foucault: a foucault pendulum seen from above. a 67 m wire and a brass bob, as in the panthéon in
 * 1851, swinging over sand. nothing pushes the swing sideways, yet the line it draws turns, clockwise
 * in the north and counterclockwise in the south, at 360°·sin φ per sidereal day: the floor is
 * turning under it. the motion is the exact solution of the small-swing equations in the earth's
 * rotating frame, coriolis term included,
 *     ẍ = −ω₀²x + 2Ω sin φ ẏ,   ÿ = −ω₀²y − 2Ω sin φ ẋ   (x east, y north, Ω = 2π / sidereal day),
 * which is u = e^{−iΩ sin φ t}(a e^{iωt} + b e^{−iωt}) for u = x + iy, ω = √(ω₀² + Ω² sin²φ).
 *
 * latitude: a first guess from the visitor's time zone (the zone's own city, no prompt), "here" asks
 * the browser for the real thing, and the slider or the globe in the right gutter sets it by hand.
 * a ring of pegs stands where the bob reaches the end of its swing; half a turn knocks them all
 * down. click or tap to rake the sand and let the bob go again toward that point. bottom right:
 * time, from real time to four hours a second.
 */
(function () {
  "use strict";
  if (!window.RLScenes) return;
  const NAME = "foucault", BG = "#090b10", ACC = "#9aa8ff";
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace', SERIF = 'Georgia, "Times New Roman", serif';
  const G = 9.80665, LEN = 67, W0 = Math.sqrt(G / LEN), OMEGA = 2 * Math.PI / 86164.0905;   // sidereal day
  const PERIOD = 2 * Math.PI / W0;
  const AMP = 0.8, BOB = 0.05, PEGR = 0.86, NPEG = 72;            // in floor radii
  const SPEEDS = [[1, "real time"], [60, "1 min/s"], [600, "10 min/s"], [3600, "1 h/s"], [14400, "4 h/s"]];
  const LAYERS = 6, FADE = [1, 0.66, 0.44, 0.28, 0.16, 0.07], SPAN = 15 * Math.PI / 180;
  const later = (fn, ms) => (window.RLLater || setTimeout)(fn, ms);
  const root = document.documentElement, exploring = () => root.classList.contains("exploring");

  // latitude of each time zone's own city (scripts/build-tzlat.cjs, from the tz database)
  const TZ = /*tz*/{"Africa":"Abidjan:5.3,Accra:5.6,Addis_Ababa:9,Algiers:36.8,Asmara:15.3,Asmera:15.3,Bamako:12.7,Bangui:4.4,Banjul:13.5,Bissau:11.9,Blantyre:-15.8,Brazzaville:-4.3,Bujumbura:-3.4,Cairo:30.1,Casablanca:33.7,Ceuta:35.9,Conakry:9.5,Dakar:14.7,Dar_es_Salaam:-6.8,Djibouti:11.6,Douala:4.1,El_Aaiun:27.2,Freetown:8.5,Gaborone:-24.6,Harare:-17.8,Johannesburg:-26.2,Juba:4.9,Kampala:0.3,Khartoum:15.6,Kigali:-1.9,Kinshasa:-4.3,Lagos:6.5,Libreville:0.4,Lome:6.1,Luanda:-8.8,Lubumbashi:-11.7,Lusaka:-15.4,Malabo:3.8,Maputo:-26,Maseru:-29.5,Mbabane:-26.3,Mogadishu:2.1,Monrovia:6.3,Nairobi:-1.3,Ndjamena:12.1,Niamey:13.5,Nouakchott:18.1,Ouagadougou:12.4,Porto-Novo:6.5,Sao_Tome:0.3,Timbuktu:12.7,Tripoli:32.9,Tunis:36.8,Windhoek:-22.6","America":"Adak:51.9,Anchorage:61.2,Anguilla:18.2,Antigua:17.1,Araguaina:-7.2,Argentina/Buenos_Aires:-34.6,Argentina/Catamarca:-28.5,Argentina/ComodRivadavia:-28.5,Argentina/Cordoba:-31.4,Argentina/Jujuy:-24.2,Argentina/La_Rioja:-29.4,Argentina/Mendoza:-32.9,Argentina/Rio_Gallegos:-51.6,Argentina/Salta:-24.8,Argentina/San_Juan:-31.5,Argentina/San_Luis:-33.3,Argentina/Tucuman:-26.8,Argentina/Ushuaia:-54.8,Aruba:12.5,Asuncion:-25.3,Atikokan:48.8,Atka:51.9,Bahia:-13,Bahia_Banderas:20.8,Barbados:13.1,Belem:-1.4,Belize:17.5,Blanc-Sablon:51.4,Boa_Vista:2.8,Bogota:4.6,Boise:43.6,Buenos_Aires:-34.6,Cambridge_Bay:69.1,Campo_Grande:-20.4,Cancun:21.1,Caracas:10.5,Catamarca:-28.5,Cayenne:4.9,Cayman:19.3,Chicago:41.9,Chihuahua:28.6,Ciudad_Juarez:31.7,Coral_Harbour:48.8,Cordoba:-31.4,Costa_Rica:9.9,Coyhaique:-45.6,Creston:49.1,Cuiaba:-15.6,Curacao:12.2,Danmarkshavn:76.8,Dawson:64.1,Dawson_Creek:55.8,Denver:39.7,Detroit:42.3,Dominica:15.3,Edmonton:53.6,Eirunepe:-6.7,El_Salvador:13.7,Ensenada:32.5,Fort_Nelson:58.8,Fort_Wayne:39.8,Fortaleza:-3.7,Glace_Bay:46.2,Godthab:64.2,Goose_Bay:53.3,Grand_Turk:21.5,Grenada:12.1,Guadeloupe:16.2,Guatemala:14.6,Guayaquil:-2.2,Guyana:6.8,Halifax:44.7,Havana:23.1,Hermosillo:29.1,Indiana/Indianapolis:39.8,Indiana/Knox:41.3,Indiana/Marengo:38.4,Indiana/Petersburg:38.5,Indiana/Tell_City:38,Indiana/Vevay:38.7,Indiana/Vincennes:38.7,Indiana/Winamac:41.1,Indianapolis:39.8,Inuvik:68.3,Iqaluit:63.7,Jamaica:18,Jujuy:-24.2,Juneau:58.3,Kentucky/Louisville:38.3,Kentucky/Monticello:36.8,Knox_IN:41.3,Kralendijk:12.2,La_Paz:-16.5,Lima:-12,Los_Angeles:34.1,Louisville:38.3,Lower_Princes:18.1,Maceio:-9.7,Managua:12.2,Manaus:-3.1,Marigot:18.1,Martinique:14.6,Matamoros:25.8,Mazatlan:23.2,Mendoza:-32.9,Menominee:45.1,Merida:21,Metlakatla:55.1,Mexico_City:19.4,Miquelon:47.1,Moncton:46.1,Monterrey:25.7,Montevideo:-34.9,Montreal:43.7,Montserrat:16.7,Nassau:25.1,New_York:40.7,Nipigon:43.7,Nome:64.5,Noronha:-3.8,North_Dakota/Beulah:47.3,North_Dakota/Center:47.1,North_Dakota/New_Salem:46.8,Nuuk:64.2,Ojinaga:29.6,Panama:9,Pangnirtung:63.7,Paramaribo:5.8,Phoenix:33.4,Port-au-Prince:18.5,Port_of_Spain:10.7,Porto_Acre:-10,Porto_Velho:-8.8,Puerto_Rico:18.5,Punta_Arenas:-53.1,Rainy_River:49.9,Rankin_Inlet:62.8,Recife:-8,Regina:50.4,Resolute:74.7,Rio_Branco:-10,Rosario:-31.4,Santa_Isabel:32.5,Santarem:-2.4,Santiago:-33.4,Santo_Domingo:18.5,Sao_Paulo:-23.5,Scoresbysund:70.5,Shiprock:39.7,Sitka:57.2,St_Barthelemy:17.9,St_Johns:47.6,St_Kitts:17.3,St_Lucia:14,St_Thomas:18.4,St_Vincent:13.2,Swift_Current:50.3,Tegucigalpa:14.1,Thule:76.6,Thunder_Bay:43.7,Tijuana:32.5,Toronto:43.7,Tortola:18.5,Vancouver:49.3,Virgin:18.4,Whitehorse:60.7,Winnipeg:49.9,Yakutat:59.5,Yellowknife:53.6","Antarctica":"Casey:-66.3,Davis:-68.6,DumontDUrville:-66.7,Macquarie:-54.5,Mawson:-67.6,McMurdo:-77.8,Palmer:-64.8,Rothera:-67.6,South_Pole:-77.8,Syowa:-69,Troll:-72,Vostok:-78.4","Arctic":"Longyearbyen:78","Asia":"Aden:12.8,Almaty:43.3,Amman:32,Anadyr:64.8,Aqtau:44.5,Aqtobe:50.3,Ashgabat:38,Ashkhabad:38,Atyrau:47.1,Baghdad:33.4,Bahrain:26.4,Baku:40.4,Bangkok:13.8,Barnaul:53.4,Beirut:33.9,Bishkek:42.9,Brunei:4.9,Calcutta:22.5,Chita:52.1,Choibalsan:47.9,Chongqing:31.2,Chungking:31.2,Colombo:6.9,Dacca:23.7,Damascus:33.5,Dhaka:23.7,Dili:-8.5,Dubai:25.3,Dushanbe:38.6,Famagusta:35.1,Gaza:31.5,Harbin:31.2,Hebron:31.5,Ho_Chi_Minh:10.8,Hong_Kong:22.3,Hovd:48,Irkutsk:52.3,Istanbul:41,Jakarta:-6.2,Jayapura:-2.5,Jerusalem:31.8,Kabul:34.5,Kamchatka:53,Karachi:24.9,Kashgar:43.8,Kathmandu:27.7,Katmandu:27.7,Khandyga:62.7,Kolkata:22.5,Krasnoyarsk:56,Kuala_Lumpur:3.2,Kuching:1.6,Kuwait:29.3,Macao:22.2,Macau:22.2,Magadan:59.6,Makassar:-5.1,Manila:14.6,Muscat:23.6,Nicosia:35.2,Novokuznetsk:53.8,Novosibirsk:55,Omsk:55,Oral:51.2,Phnom_Penh:11.6,Pontianak:0,Pyongyang:39,Qatar:25.3,Qostanay:53.2,Qyzylorda:44.8,Rangoon:16.8,Riyadh:24.6,Saigon:10.8,Sakhalin:47,Samarkand:39.7,Seoul:37.6,Shanghai:31.2,Singapore:1.3,Srednekolymsk:67.5,Taipei:25.1,Tashkent:41.3,Tbilisi:41.7,Tehran:35.7,Tel_Aviv:31.8,Thimbu:27.5,Thimphu:27.5,Tokyo:35.7,Tomsk:56.5,Ujung_Pandang:-5.1,Ulaanbaatar:47.9,Ulan_Bator:47.9,Urumqi:43.8,Ust-Nera:64.6,Vientiane:18,Vladivostok:43.2,Yakutsk:62,Yangon:16.8,Yekaterinburg:56.9,Yerevan:40.2","Atlantic":"Azores:37.7,Bermuda:32.3,Canary:28.1,Cape_Verde:14.9,Faeroe:62,Faroe:62,Jan_Mayen:59.9,Madeira:32.6,Reykjavik:64.2,South_Georgia:-54.3,St_Helena:-15.9,Stanley:-51.7","Australia":"ACT:-33.9,Adelaide:-34.9,Brisbane:-27.5,Broken_Hill:-31.9,Canberra:-33.9,Currie:-42.9,Darwin:-12.5,Eucla:-31.7,Hobart:-42.9,LHI:-31.5,Lindeman:-20.3,Lord_Howe:-31.5,Melbourne:-37.8,NSW:-33.9,North:-12.5,Perth:-31.9,Queensland:-27.5,South:-34.9,Sydney:-33.9,Tasmania:-42.9,Victoria:-37.8,West:-31.9,Yancowinna:-31.9","Brazil":"Acre:-10,DeNoronha:-3.8,East:-23.5,West:-3.1","Canada":"Atlantic:44.7,Central:49.9,Eastern:43.7,Mountain:53.6,Newfoundland:47.6,Pacific:49.3,Saskatchewan:50.4,Yukon:60.7","Chile":"Continental:-33.4,EasterIsland:-27.1","":"Cuba:23.1,Egypt:30.1,Eire:53.3,GB:51.5,GB-Eire:51.5,Hongkong:22.3,Iceland:64.2,Iran:35.7,Israel:31.8,Jamaica:18,Japan:35.7,Kwajalein:9.1,Libya:32.9,NZ:-36.9,NZ-CHAT:-43.9,Navajo:39.7,PRC:31.2,Poland:52.3,Portugal:38.7,ROC:25.1,ROK:37.6,Singapore:1.3,Turkey:41,W-SU:55.8","Europe":"Amsterdam:52.4,Andorra:42.5,Astrakhan:46.4,Athens:38,Belfast:51.5,Belgrade:44.8,Berlin:52.5,Bratislava:48.2,Brussels:50.8,Bucharest:44.4,Budapest:47.5,Busingen:47.7,Chisinau:47,Copenhagen:55.7,Dublin:53.3,Gibraltar:36.1,Guernsey:49.5,Helsinki:60.2,Isle_of_Man:54.2,Istanbul:41,Jersey:49.2,Kaliningrad:54.7,Kiev:50.4,Kirov:58.6,Kyiv:50.4,Lisbon:38.7,Ljubljana:46.1,London:51.5,Luxembourg:49.6,Madrid:40.4,Malta:35.9,Mariehamn:60.1,Minsk:53.9,Monaco:43.7,Moscow:55.8,Nicosia:35.2,Oslo:59.9,Paris:48.9,Podgorica:42.4,Prague:50.1,Riga:57,Rome:41.9,Samara:53.2,San_Marino:43.9,Sarajevo:43.9,Saratov:51.6,Simferopol:45,Skopje:42,Sofia:42.7,Stockholm:59.3,Tallinn:59.4,Tirane:41.3,Tiraspol:47,Ulyanovsk:54.3,Uzhgorod:50.4,Vaduz:47.2,Vatican:41.9,Vienna:48.2,Vilnius:54.7,Volgograd:48.7,Warsaw:52.3,Zagreb:45.8,Zaporozhye:50.4,Zurich:47.4","Indian":"Antananarivo:-18.9,Chagos:-7.3,Christmas:-10.4,Cocos:-12.2,Comoro:-11.7,Kerguelen:-49.4,Mahe:-4.7,Maldives:4.2,Mauritius:-20.2,Mayotte:-12.8,Reunion:-20.9","Mexico":"BajaNorte:32.5,BajaSur:23.2,General:19.4","Pacific":"Apia:-13.8,Auckland:-36.9,Bougainville:-6.2,Chatham:-43.9,Chuuk:7.4,Easter:-27.1,Efate:-17.7,Enderbury:-2.8,Fakaofo:-9.4,Fiji:-18.1,Funafuti:-8.5,Galapagos:-0.9,Gambier:-23.1,Guadalcanal:-9.5,Guam:13.5,Honolulu:21.3,Johnston:21.3,Kanton:-2.8,Kiritimati:1.9,Kosrae:5.3,Kwajalein:9.1,Majuro:7.2,Marquesas:-9,Midway:28.2,Nauru:-0.5,Niue:-19,Norfolk:-29,Noumea:-22.3,Pago_Pago:-14.3,Palau:7.3,Pitcairn:-25.1,Pohnpei:7,Ponape:7,Port_Moresby:-9.5,Rarotonga:-21.2,Saipan:15.2,Samoa:-14.3,Tahiti:-17.5,Tarawa:1.4,Tongatapu:-21.1,Truk:7.4,Wake:19.3,Wallis:-13.3,Yap:7.4","US":"Alaska:61.2,Aleutian:51.9,Arizona:33.4,Central:41.9,East-Indiana:39.8,Eastern:40.7,Hawaii:21.3,Indiana-Starke:41.3,Michigan:42.3,Mountain:39.7,Pacific:34.1,Samoa:-14.3"}/*/tz*/;
  function guess() {
    let z = ""; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
    const i = z.indexOf("/"), reg = i < 0 ? "" : z.slice(0, i), rest = i < 0 ? z : z.slice(i + 1);
    const m = TZ[reg] && ("," + TZ[reg] + ",").match(new RegExp("," + rest.replace(/[^\w/+-]/g, "") + ":(-?[\\d.]+),"));
    if (m) return { lat: +m[1], src: "tz", place: rest.split("/").pop().replace(/_/g, " ").toLowerCase() };
    return { lat: 48.8462, src: "paris", place: "the panthéon, paris" };
  }
  function saved() { try { const s = JSON.parse(localStorage.getItem("foucault-lat") || "null"); if (s && s.src === "geo") localStorage.removeItem("foucault-lat"); else if (s && isFinite(s.lat)) return s; } catch (e) {} return null; }
  const keep = (s) => { try { localStorage.setItem("foucault-lat", JSON.stringify(s)); } catch (e) {} };

  // ---------- the physics: one exact solution, re-based whenever the latitude changes ----------
  // state at sim time t0: u0 = x + iy, v0 = u'. then u(t0 + τ) = e^{−iWτ}(A e^{iωτ} + B e^{−iωτ})
  const P = {
    t0: 0, ux: AMP, uy: 0, vx: 0, vy: 0, W: 0, w: W0, A: [AMP, 0], B: [0, 0],
    base(t, ux, uy, vx, vy, W) {
      const w = Math.sqrt(W0 * W0 + W * W);
      // A + B = u0;  A − B = (v0 + iW u0) / (iω)  →  (v0 + iW u0)·(−i)/ω
      const px = vx - W * uy, py = vy + W * ux;          // v0 + iW u0
      const dx = py / w, dy = -px / w;                    // times −i/ω
      Object.assign(this, { t0: t, ux, uy, vx, vy, W, w, A: [(ux + dx) / 2, (uy + dy) / 2], B: [(ux - dx) / 2, (uy - dy) / 2] });
    },
    at(t, out) {                                          // position and velocity at time t
      const T = t - this.t0, W = this.W, w = this.w, [ax, ay] = this.A, [bx, by] = this.B;
      const c1 = Math.cos(w * T), s1 = Math.sin(w * T);
      const pX = ax * c1 - ay * s1, pY = ax * s1 + ay * c1, mX = bx * c1 + by * s1, mY = -bx * s1 + by * c1;   // A e^{iωT}, B e^{−iωT}
      const ex = pX + mX, ey = pY + mY, qx = pX - mX, qy = pY - mY;
      const cr = Math.cos(W * T), sr = -Math.sin(W * T);  // e^{−iWT}
      out.x = ex * cr - ey * sr; out.y = ex * sr + ey * cr;
      const dx = W * ey - w * qy, dy = -W * ex + w * qx;  // −iW·e + iω·q
      out.vx = dx * cr - dy * sr; out.vy = dx * sr + dy * cr;
      return out;
    },
  };

  const scene = {
    accent: ACC, bg: BG, speed: 2, sim: 0, plane: 0, plane0: 0, earth: 0,
    knocks: 0, downs: 0, lastPeg: -1, vfrac: 0, rate: 60, P,
    setup(x, w, h) {
      this.x = x; this.w = w; this.h = h; this.prev = null;
      if (!this.ready) this.init();
      this.lay(); this.layers();
    },
    resize(x, w, h) { this.setup(x, w, h); },
    init() {
      this.ready = true;
      const s = saved(), g = s || guess();
      this.lat = g.lat; this.src = g.src; this.place = g.place;
      this.pegs = new Float32Array(NPEG);                // 0 standing, else the time it fell (s, real)
      this.release(Math.PI / 2 - 0.35);
    },
    // let the bob go from rest at the end of a swing pointing at angle a (radians, east = 0, north = π/2)
    release(a) {
      P.base(this.sim, AMP * Math.cos(a), AMP * Math.sin(a), 0, 0, OMEGA * Math.sin(this.lat * Math.PI / 180));
      this.plane = this.plane0 = a; this.earth = 0; this.span0 = 0; this.swing0 = this.sim;
      this.pegs && this.pegs.fill(0); this.allAt = 0; this.cur = 0; this.trail = [];
      if (this.L) this.L.forEach((c) => c.getContext("2d").clearRect(0, 0, c.width, c.height));
      this.last = null;
    },
    setLat(lat, src, place) {
      this.lat = Math.max(-90, Math.min(90, lat)); this.src = src; this.place = place;
      const o = P.at(this.sim, {});
      P.base(this.sim, o.x, o.y, o.vx, o.vy, OMEGA * Math.sin(this.lat * Math.PI / 180));
      if (src !== "geo") keep({ lat: Math.round(this.lat * 10) / 10, src, place });
      if (window.RLSyncFoucault) RLSyncFoucault();
    },
    lay() {
      const { w, h } = this, ex = exploring(), Gw = Math.max(0, (w - 992) / 2 + 14), wide = w >= 700 && Gw >= 170;
      const top = Math.max(84, h * 0.11), bot = h - Math.max(96, h * 0.13);
      this.mode = ex ? "explore" : wide ? "wide" : "narrow";
      if (ex && w < 700) {                                // a phone, page put away: floor above, globe and numbers below
        this.R = Math.max(50, Math.min(w * 0.42, (bot - top) * 0.3)); this.cx = w / 2; this.cy = top + this.R * 1.12;
        const fr = Math.min(w * 0.14, (bot - this.cy - this.R) * 0.25), fy = this.cy + this.R * 1.2 + fr * 1.4;
        this.fig = { x: fr * 1.3 + 10, y: fy, r: fr, tx: fr * 2.6 + 30, tw: w - fr * 2.6 - 40, ty: fy - fr * 1.1, small: true };
      } else if (ex) {
        const side = Math.min(w * 0.3, 420);
        this.R = Math.max(60, Math.min((bot - top) * 0.45, (w - side) * 0.4)); this.cx = (w - side) / 2; this.cy = (top + bot) / 2;
        this.fig = { x: w - side / 2, y: top + Math.min(side * 0.36, h * 0.17), r: Math.min(side * 0.27, h * 0.13), tx: w - side + 12, tw: side - 24 }; this.fig.ty = this.fig.y + this.fig.r * 1.15 + 40;
      } else if (wide) {
        this.R = Math.max(50, Math.min(Gw / 2 - 26, (bot - top) * 0.36)); this.cx = Gw / 2 - 2; this.cy = top + (bot - top) * 0.42;
        this.fig = { x: w - Gw / 2 + 14, y: top + Math.min(Gw * 0.34, h * 0.16), r: Math.min(Gw * 0.25, h * 0.12), tx: w - Gw + 34, tw: Gw - 46 }; this.fig.ty = this.fig.y + this.fig.r * 1.15 + 40;
      } else {
        this.R = Math.max(50, Math.min(w * 0.42, (bot - top) * 0.36)); this.cx = w / 2; this.cy = top + (bot - top) * 0.44;
        this.fig = null;
      }
    },
    layers() {                                            // the sand, in a few layers that fade as they age
      const r = Math.min(window.devicePixelRatio || 1, 2) * (window.RLK || 1), n = Math.max(8, Math.ceil(2 * this.R * r));
      const old = this.L;
      if (old && old[0].width === n) return;
      this.L = Array.from({ length: LAYERS }, (_, i) => {
        const c = document.createElement("canvas"); c.width = c.height = n;
        if (old) c.getContext("2d").drawImage(old[i], 0, 0, n, n);
        return c;
      });
      this.Ls = n / 2;                                    // floor radius in layer pixels
    },
    // where a floor point lands on screen (x east, y north)
    sx(X) { return this.cx + X * this.R; }, sy(Y) { return this.cy - Y * this.R; },
    advance(t1) {
      const t0 = this.sim, dt = t1 - t0; if (!(dt > 0)) return;
      const W = P.W, o = {}, step = PERIOD / 40, n = Math.min(1600, Math.ceil(dt / step));
      const L = this.L[this.cur].getContext("2d"), k = this.Ls;
      L.lineWidth = Math.max(0.6, k / 260); L.lineCap = "round"; L.strokeStyle = "rgba(214,220,236,0.075)";
      L.beginPath();
      const s0 = this.last || P.at(t0, {}); L.moveTo(k + s0.x * k, k - s0.y * k);
      const now = performance.now() / 1000, keepTrail = Math.min(PERIOD * 0.55, this.rate * 0.2);   // a fifth of a second of blur, at most half a swing
      for (let i = 1; i <= n; i++) {
        const t = t0 + dt * i / n; P.at(t, o);
        L.lineTo(k + o.x * k, k - o.y * k);
        this.trail.push(t, o.x, o.y);
        // pegs: the bob nicks one when it comes within reach at the end of a swing
        const r = Math.hypot(o.x, o.y);
        if (r > PEGR - BOB - 0.02) {
          const a = Math.atan2(o.y, o.x), j0 = Math.round(a / (2 * Math.PI) * NPEG);
          for (let j = j0 - 1; j <= j0 + 1; j++) {
            const jj = (j + NPEG) % NPEG; if (this.pegs[jj]) continue;
            const pa = jj / NPEG * 2 * Math.PI, d = Math.hypot(o.x - PEGR * Math.cos(pa), o.y - PEGR * Math.sin(pa));
            if (d < BOB + 0.014) { this.pegs[jj] = now; this.knocks++; this.lastPeg = jj; }
          }
        }
      }
      L.stroke();
      this.last = { x: o.x, y: o.y };
      while (this.trail.length > 3 && this.trail[0] < t1 - keepTrail) this.trail.splice(0, 3);
      if (this.trail.length > 3 * 400) this.trail.splice(0, this.trail.length - 3 * 400);
      this.sim = t1;
      this.plane -= W * dt; this.earth += OMEGA * dt;
      const o2 = P.at(t1, {}); this.vfrac = Math.min(1, Math.hypot(o2.vx, o2.vy) / (AMP * W0));
      // a fresh layer every 15° of turn (or 60 swings, for the equator, where it never turns)
      if (Math.abs(this.plane - this.span0) > SPAN || t1 - this.swing0 > 600 * PERIOD) {
        this.span0 = this.plane; this.swing0 = t1; this.cur = (this.cur + 1) % LAYERS;
        const c = this.L[this.cur]; c.getContext("2d").clearRect(0, 0, c.width, c.height);
      }
      if (!this.allAt && this.pegs.every((v) => v)) {
        this.allAt = now; this.downs++;
        if (window.RLAch) RLAch.unlock("pegs");
      }
      if (this.allAt && now - this.allAt > 3) { this.pegs.fill(0); this.allAt = 0; this.stood = now; }
    },
    draw() {
      const { x, w, h, R, cx, cy } = this, now = performance.now() / 1000;
      x.fillStyle = BG; x.fillRect(0, 0, w, h);
      // the floor: a disc of dark stone with a compass ring
      x.fillStyle = "#0e121a"; x.beginPath(); x.arc(cx, cy, R * 1.04, 0, 7); x.fill();
      x.strokeStyle = "rgba(200,210,235,0.16)"; x.lineWidth = 1; x.beginPath(); x.arc(cx, cy, R * 1.04, 0, 7); x.stroke();
      x.strokeStyle = "rgba(200,210,235,0.12)"; x.beginPath();
      for (let d = 0; d < 360; d += 10) {
        const a = d * Math.PI / 180, r0 = R * (d % 90 ? 0.985 : 0.955);
        x.moveTo(cx + Math.cos(a) * r0, cy - Math.sin(a) * r0); x.lineTo(cx + Math.cos(a) * R * 1.04, cy - Math.sin(a) * R * 1.04);
      }
      x.stroke();
      const fs = Math.max(9, Math.min(12, R * 0.07));
      x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(200,210,235,0.38)"; x.textAlign = "center"; x.textBaseline = "middle";
      [["n", 90], ["e", 0], ["s", 270], ["w", 180]].forEach(([l, d]) => { const a = d * Math.PI / 180; x.fillText(l, cx + Math.cos(a) * (R * 1.04 + fs), cy - Math.sin(a) * (R * 1.04 + fs)); });
      x.textBaseline = "alphabetic";
      // the sand
      x.save(); x.beginPath(); x.arc(cx, cy, R * 1.03, 0, 7); x.clip();
      for (let i = LAYERS - 1; i >= 0; i--) {
        const L = this.L[(this.cur - i + LAYERS) % LAYERS]; x.globalAlpha = FADE[i];
        x.drawImage(L, cx - R, cy - R, 2 * R, 2 * R);
      }
      x.globalAlpha = 1; x.restore();
      // where it was let go, and where its plane is now
      const ln = (a, al, dash) => {
        x.strokeStyle = `rgba(154,168,255,${al})`; x.setLineDash(dash); x.beginPath();
        x.moveTo(cx - Math.cos(a) * R * 0.98, cy + Math.sin(a) * R * 0.98); x.lineTo(cx + Math.cos(a) * R * 0.98, cy - Math.sin(a) * R * 0.98); x.stroke();
      };
      x.lineWidth = 1; ln(this.plane0, 0.22, [2, 4]); ln(this.plane, 0.5, [6, 5]); x.setLineDash([]);
      const turned = this.plane - this.plane0, part = Math.abs(turned) % (2 * Math.PI);
      if (part > 0.004) {                                // the turn so far (past any whole turns), as an arc at the rim
        x.strokeStyle = "rgba(154,168,255,0.7)"; x.lineWidth = 1.5; x.beginPath();
        const a0 = -this.plane0, rr = R * 0.93;
        turned > 0 ? x.arc(cx, cy, rr, a0 - part, a0) : x.arc(cx, cy, rr, a0, a0 + part);
        x.stroke();
      }
      // pegs: little uprights that tip over outward when the bob nicks them
      const pr = Math.max(1.4, R * 0.012);
      for (let j = 0; j < NPEG; j++) {
        const a = j / NPEG * 2 * Math.PI, px = cx + Math.cos(a) * PEGR * R, py = cy - Math.sin(a) * PEGR * R, down = this.pegs[j];
        if (!down) {
          const up = this.stood ? Math.min(1, (now - this.stood) / 0.6 + 0.2) : 1;
          x.fillStyle = `rgba(232,224,204,${0.75 * up})`; x.beginPath(); x.arc(px, py, pr, 0, 7); x.fill();
        } else {
          const f = Math.min(1, (now - down) / 0.25), len = R * 0.05 * f;
          x.strokeStyle = "rgba(232,224,204,0.5)"; x.lineWidth = pr * 1.3; x.lineCap = "round"; x.beginPath();
          x.moveTo(px, py); x.lineTo(px + Math.cos(a) * len, py - Math.sin(a) * len); x.stroke();
        }
      }
      // the bob, a blur of its last half swing behind it, and its wire seen end-on from the pivot
      const tr = this.trail, n = tr.length / 3;
      if (n > 1) {
        x.lineCap = "round"; x.lineWidth = Math.max(1.5, R * BOB * 0.9);
        for (let i = 1; i < n; i++) {
          const f = i / n; x.strokeStyle = `rgba(222,200,150,${0.22 * f * f})`;
          x.beginPath(); x.moveTo(this.sx(tr[3 * i - 2]), this.sy(tr[3 * i - 1])); x.lineTo(this.sx(tr[3 * i + 1]), this.sy(tr[3 * i + 2])); x.stroke();
        }
      }
      const o = P.at(this.sim, {}), bx = this.sx(o.x), by = this.sy(o.y), br = Math.max(4, R * BOB);
      x.strokeStyle = "rgba(230,232,240,0.28)"; x.lineWidth = 1; x.beginPath(); x.moveTo(cx, cy); x.lineTo(bx, by); x.stroke();
      x.fillStyle = "rgba(230,232,240,0.5)"; x.beginPath(); x.arc(cx, cy, 1.6, 0, 7); x.fill();
      const gr = x.createRadialGradient(bx - br * 0.35, by - br * 0.35, br * 0.1, bx, by, br);
      gr.addColorStop(0, "#fff2cc"); gr.addColorStop(0.45, "#d9b46a"); gr.addColorStop(1, "#6e5527");
      x.fillStyle = gr; x.beginPath(); x.arc(bx, by, br, 0, 7); x.fill();
      this.drawFig(); this.drawText();
    },
    // the right gutter: the earth cut through its axis, your latitude on it, and Ω split into the
    // part along your vertical (which turns the floor under the pendulum) and the part that doesn't
    drawFig() {
      const F = this.fig; if (!F) return;
      const { x } = this, phi = this.lat * Math.PI / 180, r = F.r;
      x.strokeStyle = "rgba(200,210,235,0.22)"; x.lineWidth = 1;
      x.beginPath(); x.arc(F.x, F.y, r, 0, 7); x.stroke();
      x.setLineDash([2, 4]); x.beginPath(); x.moveTo(F.x - r, F.y); x.lineTo(F.x + r, F.y); x.stroke(); x.setLineDash([]);
      x.strokeStyle = "rgba(200,210,235,0.4)"; x.beginPath(); x.moveTo(F.x, F.y + r * 1.15); x.lineTo(F.x, F.y - r * 1.25); x.stroke();
      arrow(x, F.x, F.y - r * 1.25, -Math.PI / 2, 5);
      const px = F.x + r * Math.cos(phi), py = F.y - r * Math.sin(phi), L = r * 0.62, s = Math.sin(phi);
      x.strokeStyle = "rgba(200,210,235,0.35)"; x.setLineDash([3, 3]);                // Ω, carried to where you stand
      x.beginPath(); x.moveTo(px, py); x.lineTo(px, py - L); x.stroke(); x.setLineDash([]);
      arrow(x, px, py - L, -Math.PI / 2, 4);
      // its part along your vertical: Ω sin φ, out of the ground in the north, into it in the south
      const vx = Math.cos(phi), vy = -Math.sin(phi), ex = px + vx * L * s, ey = py + vy * L * s;
      x.strokeStyle = ACC; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py); x.lineTo(ex, ey); x.stroke();
      if (Math.abs(s) > 0.05) { x.fillStyle = ACC; arrow(x, ex, ey, Math.atan2(ey - py, ex - px), 5, ACC); }
      x.strokeStyle = "rgba(200,210,235,0.18)"; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py - L); x.lineTo(ex, ey); x.stroke();
      x.fillStyle = "#e8e0cc"; x.beginPath(); x.arc(px, py, 4, 0, 7); x.fill();
      x.strokeStyle = ACC; x.beginPath(); x.arc(px, py, 7, 0, 7); x.stroke();
      const fs = Math.max(10, Math.min(12, r * 0.15));
      x.font = `italic ${fs + 1}px ${SERIF}`; x.fillStyle = "rgba(200,210,235,0.6)"; x.textAlign = "left";
      x.textAlign = "right"; x.fillText("Ω", F.x - 6, F.y - r * 1.15); x.textAlign = "left";
      if (Math.abs(s) > 0.05) {                          // the label beside the arrow, on its outer side, kept inside the gutter
        x.fillStyle = ACC; const right = ex + 6 + x.measureText("Ω sin φ").width < (F.small ? F.tx - 8 : this.w - 4) && ex >= px;
        x.textAlign = right ? "left" : "right"; x.fillText("Ω sin φ", ex + (right ? 6 : -6), ey + (s > 0 ? -4 : 14)); x.textAlign = "left";
      }
      x.font = `${fs}px ${MONO}`; x.fillStyle = "rgba(200,210,235,0.35)"; x.textAlign = "center";
      if (!F.small) x.fillText("drag your latitude", F.x, F.y + r * 1.15 + fs * 1.6);
    },
    figHit(X, Y) { const F = this.fig; return F && Math.hypot(X - F.x, Y - F.y) < F.r * 1.35; },
    drawText() {
      const { x, w, h } = this, F = this.fig, s = Math.sin(this.lat * Math.PI / 180), rate = 360 * s / (86164.0905 / 3600);
      const ls = Math.max(10.5, Math.min(12.5, h * 0.015)), dir = Math.abs(s) < 1e-4 ? "not at all" : s > 0 ? "clockwise" : "counterclockwise";
      const latS = `${Math.abs(this.lat).toFixed(1)}° ${this.lat >= 0 ? "n" : "s"}`;
      const turn = Math.abs(s) < 1e-4 ? "never" : dur(86164.0905 / Math.abs(s));
      const from = this.src === "geo" ? "where you are" : this.src === "tz" ? `${this.place} (your time zone)` : this.src === "paris" ? "the panthéon, paris" : "set by hand";
      const earthDeg = this.earth * 180 / Math.PI, planeDeg = Math.abs(this.plane - this.plane0) * 180 / Math.PI;
      if (F) {
        const lines = [
          [latS, 0.85], [from, 0.45], ["", 0],
          [Math.abs(s) < 1e-4 ? "the plane stays put" : `turns ${Math.abs(rate).toFixed(1)}°/h`, 0.85], [Math.abs(s) < 1e-4 ? "" : dir, 0.85],
          [`full turn: ${turn}`, 0.6], ["", 0],
          [`earth turned ${earthDeg.toFixed(1)}°`, 0.5], [`the plane ${planeDeg.toFixed(1)}°`, 0.5],
          [earthDeg > 0.05 ? `ratio ${(planeDeg / earthDeg).toFixed(3)} = |sin φ|` : "ratio = |sin φ|", 0.5], ["", 0],
          [`wire ${LEN} m, swing ${PERIOD.toFixed(1)} s`, 0.4],
          ["ẍ = −ω₀²x + 2Ω sin φ ẏ", 0.4], ["ÿ = −ω₀²y − 2Ω sin φ ẋ", 0.4],
        ];
        x.textAlign = "left"; let y = F.ty;
        for (const [t, a] of lines) {
          if (y > h - 110) break;
          if (t) { x.font = `${t === latS ? Math.round(ls * 1.25) : ls}px ${MONO}`; x.fillStyle = t === latS ? ACC : `rgba(220,224,236,${a})`; x.fillText(fit(x, t, F.tw), F.tx, y); }
          y += t ? ls * 1.55 : ls * 0.7;
        }
      }
      const lx = Math.max(14, w * 0.02), narrow = !F, lift = w < 700 ? 52 : 0;
      x.save(); x.translate(0, -lift);
      x.fillStyle = "rgba(9,11,16,0.86)"; x.fillRect(lx - 10, h - ls * (narrow ? 5.7 : 4.3), Math.min(w - 2 * lx + 20, ls * (narrow ? 30 : 22)), ls * (narrow ? 5.7 : 4.3));
      x.textAlign = "left"; x.font = `italic ${Math.round(ls * 1.6)}px ${SERIF}`; x.fillStyle = "rgba(240,238,232,0.9)";
      x.fillText("foucault pendulum", lx, h - ls * (narrow ? 3.6 : 2.2));
      x.font = `${ls}px ${MONO}`; x.fillStyle = "rgba(240,238,232,0.55)";
      x.fillText(`t = ${dur(this.sim, true)} · ${SPEEDS[this.speed][1]}`, lx, h - ls * (narrow ? 2.2 : 0.8));
      if (narrow) x.fillText(fit(x, `${latS} · ${Math.abs(rate).toFixed(1)}°/h ${Math.abs(s) < 1e-4 ? "" : s > 0 ? "cw" : "ccw"} · turn ${turn}`, w - 2 * lx), lx, h - ls * 0.8);
      x.restore();
    },
    frame(now) {
      const dt = this.prev === null ? 0 : Math.min(0.1, now - this.prev); this.prev = now;
      this.rate = SPEEDS[this.speed][0];
      this.advance(this.sim + dt * this.rate);
      this.draw();
    },
    still() {                                            // no motion: three hours of sand at your latitude, drawn at once
      if (!this.L) return;
      if (this.sim < 3 * 3600) { const r = this.rate; this.rate = 3600; for (let i = 0; i < 90; i++) this.advance(this.sim + 120); this.rate = r; }
      this.trail = []; this.draw();
      later(() => { if (root.classList.contains("still") && root.dataset.bg === NAME) this.draw(); }, 300);
    },
  };
  function dur(s, short) {
    const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = Math.floor(s % 60);
    if (short) return hh ? `${hh} h ${String(mm).padStart(2, "0")} m` : mm ? `${mm} m ${String(ss).padStart(2, "0")} s` : `${ss} s`;
    return hh >= 48 ? `${(s / 86400).toFixed(1)} days` : `${hh} h ${mm} m`;
  }
  function fit(x, t, wmax) { if (x.measureText(t).width <= wmax) return t; while (t.length > 4 && x.measureText(t + "…").width > wmax) t = t.slice(0, -1); return t + "…"; }
  function arrow(x, X, Y, a, s, col) {
    x.fillStyle = col || "rgba(200,210,235,0.4)"; x.beginPath();
    x.moveTo(X + Math.cos(a) * s, Y + Math.sin(a) * s);
    x.lineTo(X + Math.cos(a + 2.5) * s, Y + Math.sin(a + 2.5) * s); x.lineTo(X + Math.cos(a - 2.5) * s, Y + Math.sin(a - 2.5) * s); x.fill();
  }

  // ---------- pointer: drag the latitude on the globe, or click anywhere else to rake and let go ----------
  const X = (e) => (window.RLX ? RLX(e) : e.clientX), Y = (e) => (window.RLY ? RLY(e) : e.clientY);
  let drag = null;
  const latAt = (e) => { const F = scene.fig; return Math.atan2(F.y - Y(e), Math.abs(X(e) - F.x) + 1e-6) * 180 / Math.PI; };
  window.addEventListener("pointerdown", (e) => {
    if (root.dataset.bg !== NAME || root.classList.contains("still") || e.target.closest("a,button,input,textarea,select,label,.scene-ctl,.panel,header,#picker,.toast")) return;
    if (scene.figHit(X(e), Y(e))) { drag = e.pointerId; scene.setLat(latAt(e), "hand", ""); return; }
    const a = Math.atan2(scene.cy - Y(e), X(e) - scene.cx);
    scene.release(a);
  });
  window.addEventListener("pointermove", (e) => { if (drag === e.pointerId && root.dataset.bg === NAME) scene.setLat(latAt(e), "hand", ""); }, { passive: true });
  ["pointerup", "pointercancel"].forEach((t) => window.addEventListener(t, (e) => { if (drag === e.pointerId) drag = null; }));

  // ---------- controls, bottom right: time, latitude, and "here" ----------
  const ctl = document.createElement("div");
  ctl.id = "foucault-ctl"; ctl.className = "scene-ctl"; ctl.hidden = true;
  ctl.innerHTML = '<button type="button" data-k="time"></button>' +
    '<label title="latitude: the equator never turns the plane, the poles turn it once a day"><span class="fc-lat">lat</span> <input type="range" min="-90" max="90" step="0.5" aria-label="latitude"> <output></output></label>' +
    (navigator.geolocation ? '<button type="button" data-k="here" title="use your latitude for this session only">here</button>' : "");
  const small = matchMedia("(max-width: 700px)");
  const tb = ctl.querySelector('[data-k="time"]'), rng = ctl.querySelector("input"), out = ctl.querySelector("output"), here = ctl.querySelector('[data-k="here"]');
  function sync() {
    tb.textContent = (small.matches ? "" : "time: ") + SPEEDS[scene.speed][1]; tb.title = "how fast time runs: the swing takes 16 s, a full turn of the plane takes hours";
    if (scene.ready) { rng.value = scene.lat; out.textContent = `${Math.abs(scene.lat).toFixed(1)}°${scene.lat >= 0 ? "n" : "s"}`; }
  }
  window.RLSyncFoucault = sync;
  tb.addEventListener("click", (e) => { scene.speed = (scene.speed + (e.shiftKey ? SPEEDS.length - 1 : 1)) % SPEEDS.length; sync(); });
  rng.addEventListener("input", () => scene.setLat(+rng.value, "hand", ""));
  if (here) here.addEventListener("click", () => {
    here.textContent = "…";
    navigator.geolocation.getCurrentPosition(
      (p) => { here.textContent = "here"; scene.setLat(p.coords.latitude, "geo", ""); },
      () => { here.textContent = "no luck"; later(() => { here.textContent = "here"; }, 2500); },
      { enableHighAccuracy: false, maximumAge: 3600e3, timeout: 15000 });
  });
  ctl.style.whiteSpace = "nowrap";
  const narrowCtl = () => { ctl.querySelector(".fc-lat").hidden = small.matches; sync(); };
  small.addEventListener ? small.addEventListener("change", narrowCtl) : 0; narrowCtl();
  function show() {
    const on = root.dataset.bg === NAME && !root.classList.contains("still");
    ctl.hidden = !on; if (on) sync();
  }
  const mount = () => { document.body.appendChild(ctl); show(); new MutationObserver(show).observe(root, { attributes: true, attributeFilter: ["data-bg", "class"] }); };
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
  window.RLScenes[NAME] = scene;
})();
