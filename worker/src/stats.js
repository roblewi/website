/*
 * visit counts for roblewi.com, kept without cookies or ip addresses.
 *
 *   POST /v   {t:"v", id, p, r, via, tag}   a page view (sent by js/stats.js with sendBeacon)
 *   POST /v   {t:"e", id, s, d, poems}      the same view ending: seconds visible, how far down
 *                                          the page (%), and which poems stayed on screen
 *   GET  /stats          the stats page (asks for ADMIN_KEY)
 *   GET  /admin/stats?days=30   the numbers behind it (Authorization: Bearer <ADMIN_KEY>)
 *
 * a "visitor" is a hash of (address, browser, today's random salt). the salt lives one day and is
 * then deleted, so the hashes can't be reversed into addresses or linked across days. a "person"
 * is counted from `back`: js/stats.js keeps the date of the browser's last visit in localStorage
 * (no id) and sends how many days ago that was (-1 for a first visit, stored as NEW). a visitor's
 * day counts as a new person in a date range when their previous visit falls before the range,
 * so people in a range = visitor-days whose largest `back` reaches past the range's first day. from the
 * request itself: country, region, city, and network (the isp or company that owns the address,
 * cloudflare's asOrganization), plus device and browser from the user agent. rows older than
 * KEEP_DAYS are dropped; the per-day totals in `daily` are kept.
 */
import { DurableObject } from "cloudflare:workers";

const KEEP_DAYS = 400, PER_VISITOR_DAY = 300, NEW = 100000;
const BOTS = /bot|crawl|spider|slurp|scrap|headless|phantom|puppeteer|playwright|lighthouse|preview|facebookexternalhit|embedly|curl|wget|python|go-http|java\//i;

const day = (t) => new Date(t).toISOString().slice(0, 10);
const clip = (s, n) => (typeof s === "string" ? s.slice(0, n) : "");

export function cleanPath(p) {
  if (typeof p !== "string" || !p) return null;
  p = p.split(/[?#]/)[0].toLowerCase().replace(/\/index\.html$/, "/").replace(/\.html$/, "").replace(/\/+$/, "") || "/";
  return /^\/[a-z0-9._\/-]{0,80}$/.test(p) ? p : null;
}
export function cleanTag(s) {
  return typeof s === "string" ? s.toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 40) : "";
}
export function cleanRef(s) {
  if (typeof s !== "string" || !s) return "";
  let h = s.toLowerCase().replace(/^www\./, "").replace(/[^a-z0-9.-]/g, "").slice(0, 60);
  if (/(^|\.)(linkedin\.com|lnkd\.in)$/.test(h)) return "linkedin";
  if (/(^|\.)google\.[a-z.]+$/.test(h)) return "google";
  if (/(^|\.)(t\.co|x\.com|twitter\.com)$/.test(h)) return "x";
  if (/(^|\.)github\.(com|io)$/.test(h)) return "github";
  if (/(^|\.)(bing\.com|duckduckgo\.com|search\.yahoo\.com|yandex\.[a-z]+|kagi\.com|ecosia\.org)$/.test(h)) return h.split(".").slice(-2)[0];
  if (/(^|\.)(mail\.google\.com|outlook\.(live|office)\.com|mail\.yahoo\.com)$/.test(h)) return "email";
  return h;
}
export function device(ua) {
  ua = ua || "";
  const kind = /iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua) ? "tablet" : /Mobi|iPhone|Android/i.test(ua) ? "phone" : "desktop";
  const browser = /Edg\//.test(ua) ? "edge" : /OPR\/|Opera/.test(ua) ? "opera" : /Firefox\/|FxiOS/.test(ua) ? "firefox" : /SamsungBrowser/.test(ua) ? "samsung" : /Chrome\/|CriOS/.test(ua) ? "chrome" : /Safari\//.test(ua) ? "safari" : "other";
  const os = /iPhone|iPad|iPod/.test(ua) ? "ios" : /Android/.test(ua) ? "android" : /Windows/.test(ua) ? "windows" : /Mac OS X|Macintosh/.test(ua) ? "mac" : /CrOS/.test(ua) ? "chromeos" : /Linux/.test(ua) ? "linux" : "other";
  return { kind, browser, os };
}
// days since the browser's last visit: -1 (first visit) becomes NEW, junk becomes null (unknown)
export function cleanBack(b) {
  if (b === -1) return NEW;
  return Number.isInteger(b) && b >= 0 && b <= 3650 ? b : null;
}
export const isBot = (ua) => !ua || BOTS.test(ua);

async function hash(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].slice(0, 10).map((x) => x.toString(16).padStart(2, "0")).join("");
}

export class Stats extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS salt (day TEXT PRIMARY KEY, s TEXT)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS views (id TEXT PRIMARY KEY, at INTEGER, day TEXT, path TEXT, visitor TEXT,
      ref TEXT, via TEXT, tag TEXT, country TEXT, region TEXT, city TEXT, network TEXT, device TEXT, browser TEXT, os TEXT,
      secs INTEGER, depth INTEGER, poems TEXT)`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS views_at ON views (at)`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS views_visitor ON views (visitor, day, path)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS daily (day TEXT, path TEXT, views INTEGER, visitors INTEGER, PRIMARY KEY (day, path))`);
    // added later: days since the browser's last visit (NEW for a first visit), and first visits per day
    const cols = (t) => this.sql.exec(`PRAGMA table_info(${t})`).toArray().map((c) => c.name);
    if (!cols("views").includes("back")) this.sql.exec(`ALTER TABLE views ADD COLUMN back INTEGER`);
    if (!cols("daily").includes("fresh")) this.sql.exec(`ALTER TABLE daily ADD COLUMN fresh INTEGER NOT NULL DEFAULT 0`);
  }
  saltFor(today) {
    const r = this.sql.exec(`SELECT s FROM salt WHERE day = ?`, today).toArray()[0];
    if (r) return r.s;
    const s = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("");
    this.sql.exec(`DELETE FROM salt`);
    this.sql.exec(`INSERT INTO salt VALUES (?, ?)`, today, s);
    this.sql.exec(`DELETE FROM views WHERE at < ?`, Date.now() - KEEP_DAYS * 864e5);
    return s;
  }
  async view(v, ip, ua) {
    const now = Date.now(), today = day(now);
    const visitor = await hash(this.saltFor(today) + "|" + ip + "|" + ua);
    if (this.sql.exec(`SELECT COUNT(*) AS c FROM views WHERE visitor = ? AND day = ?`, visitor, today).one().c >= PER_VISITOR_DAY) return false;
    if (this.sql.exec(`SELECT 1 FROM views WHERE id = ?`, v.id).toArray().length) return false;
    const firstToday = !this.sql.exec(`SELECT 1 FROM views WHERE visitor = ? AND day = ? LIMIT 1`, visitor, today).toArray().length;
    const fresh = !this.sql.exec(`SELECT 1 FROM views WHERE visitor = ? AND day = ? AND path = ? LIMIT 1`, visitor, today, v.path).toArray().length;
    // a first visit to the site, counted once even if the browser opens several pages at once
    const isNew = v.back === NEW && !this.sql.exec(`SELECT 1 FROM views WHERE visitor = ? AND day = ? AND back = ? LIMIT 1`, visitor, today, NEW).toArray().length ? 1 : 0;
    this.sql.exec(`INSERT INTO views (id, at, day, path, visitor, ref, via, tag, country, region, city, network, device, browser, os, secs, depth, poems, back)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, '', ?)`,
      v.id, now, today, v.path, visitor, v.ref, v.via, v.tag, v.country, v.region, v.city, v.network, v.kind, v.browser, v.os, v.back ?? null);
    this.sql.exec(`INSERT INTO daily (day, path, views, visitors) VALUES (?, ?, 1, ?) ON CONFLICT (day, path) DO UPDATE SET views = views + 1, visitors = visitors + ?`,
      today, v.path, fresh ? 1 : 0, fresh ? 1 : 0);
    // path "*" is the whole site, so a visitor who opens five pages counts once a day there
    this.sql.exec(`INSERT INTO daily (day, path, views, visitors, fresh) VALUES (?, '*', 1, ?, ?) ON CONFLICT (day, path) DO UPDATE SET views = views + 1, visitors = visitors + ?, fresh = fresh + ?`,
      today, firstToday ? 1 : 0, isNew, firstToday ? 1 : 0, isNew);
    return true;
  }
  end(id, secs, depth, poems) {
    // only the view's own id can close it, and only within a day of opening
    this.sql.exec(`UPDATE views SET secs = MAX(COALESCE(secs, 0), ?), depth = MAX(COALESCE(depth, 0), ?), poems = CASE WHEN ? != '' THEN ? ELSE poems END
      WHERE id = ? AND at > ?`, secs, depth, poems, poems, id, Date.now() - 864e5);
  }
  report(days, focus) {
    const since = Date.now() - days * 864e5, sinceDay = day(since + 864e5);
    const q = (s, ...a) => this.sql.exec(s, ...a).toArray();
    const like = focus + "%";
    const totals = (where, ...a) => q(`SELECT COUNT(*) AS views, COUNT(DISTINCT visitor || day) AS visitors FROM views WHERE at >= ? ${where}`, since, ...a)[0];
    const top = (col, where, ...a) => q(`SELECT ${col} AS k, COUNT(*) AS views, COUNT(DISTINCT visitor || day) AS visitors FROM views
      WHERE at >= ? AND ${col} != '' ${where} GROUP BY ${col} ORDER BY visitors DESC, views DESC LIMIT 25`, since, ...a);
    const series = (where, ...a) => q(`SELECT day, COUNT(*) AS views, COUNT(DISTINCT visitor) AS visitors FROM views WHERE day >= ? ${where} GROUP BY day ORDER BY day`, sinceDay, ...a);
    // one row per visitor-day that reported `back`, with the largest gap that day (the first page
    // of the day carries the gap since the last visit; later pages that day say 0)
    const vd = `SELECT day, MAX(back) AS b FROM views WHERE day >= ? AND back IS NOT NULL GROUP BY visitor, day`;
    const people = q(`SELECT COUNT(*) AS people, COALESCE(SUM(b >= ?), 0) AS new FROM (${vd})
      WHERE b >= ? OR b > julianday(day) - julianday(?)`, NEW, sinceDay, NEW, sinceDay)[0];
    people.returning = people.people - people.new;
    const freshByDay = Object.fromEntries(q(`SELECT day, SUM(b >= ?) AS n FROM (${vd}) GROUP BY day`, NEW, sinceDay).map((r) => [r.day, r.n]));
    const poems = {};
    for (const r of q(`SELECT poems FROM views WHERE at >= ? AND poems != ''`, since))
      for (const p of r.poems.split(",")) poems[p] = (poems[p] || 0) + 1;
    const W = "AND path LIKE ?";
    return {
      days, focus, now: Date.now(),
      allTime: {
        site: q(`SELECT COALESCE(SUM(views), 0) AS views, COALESCE(SUM(visitors), 0) AS visitors FROM daily WHERE path = '*'`)[0],
        focus: q(`SELECT COALESCE(SUM(views), 0) AS views, COALESCE(SUM(visitors), 0) AS visitors FROM daily WHERE path LIKE ?`, like)[0],
        since: (q(`SELECT MIN(day) AS d FROM daily`)[0] || {}).d || null,
        people: q(`SELECT COALESCE(SUM(fresh), 0) AS n FROM daily WHERE path = '*'`)[0].n,
        peopleSince: (q(`SELECT MIN(day) AS d FROM views WHERE back IS NOT NULL`)[0] || {}).d || null,
      },
      writing: {
        totals: totals(W, like),
        series: series("AND path LIKE ?", like),
        poems: Object.entries(poems).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ k, n })),
        refs: top("ref", W, like),
        visits: q(`SELECT at, path, ref, via, tag, country, region, city, network, device, browser, os, secs, depth, poems,
          (SELECT COUNT(*) FROM views w WHERE w.visitor = v.visitor AND w.day = v.day) AS pages,
          (SELECT MAX(back) FROM views w WHERE w.visitor = v.visitor AND w.day = v.day) AS back
          FROM views v WHERE at >= ? AND path LIKE ? ORDER BY at DESC LIMIT 200`, since, like),
      },
      site: {
        totals: totals(""),
        people,
        series: series("").map((r) => ({ ...r, fresh: freshByDay[r.day] || 0 })),
        pages: top("path", ""),
        refs: top("ref", ""),
        tags: top("tag", ""),
        countries: top("country", ""),
        cities: top("city || ', ' || CASE WHEN country = 'US' AND region != '' THEN region ELSE country END", "AND city != ''"),
        networks: top("network", ""),
        devices: top("device", ""),
        browsers: top("browser", ""),
        recent: q(`SELECT at, path, ref, via, tag, country, city, network, device, secs FROM views WHERE at >= ? ORDER BY at DESC LIMIT 100`, since),
      },
    };
  }
}
