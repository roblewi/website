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
 * then deleted, so the hashes can't be reversed into addresses or linked across days. from the
 * request itself: country, region, city, and network (the isp or company that owns the address,
 * cloudflare's asOrganization), plus device and browser from the user agent. rows older than
 * KEEP_DAYS are dropped; the per-day totals in `daily` are kept.
 */
import { DurableObject } from "cloudflare:workers";

const KEEP_DAYS = 400, PER_VISITOR_DAY = 300;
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
    this.sql.exec(`INSERT INTO views VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, '')`,
      v.id, now, today, v.path, visitor, v.ref, v.via, v.tag, v.country, v.region, v.city, v.network, v.kind, v.browser, v.os);
    this.sql.exec(`INSERT INTO daily VALUES (?, ?, 1, ?) ON CONFLICT (day, path) DO UPDATE SET views = views + 1, visitors = visitors + ?`,
      today, v.path, fresh ? 1 : 0, fresh ? 1 : 0);
    // path "*" is the whole site, so a visitor who opens five pages counts once a day there
    this.sql.exec(`INSERT INTO daily VALUES (?, '*', 1, ?) ON CONFLICT (day, path) DO UPDATE SET views = views + 1, visitors = visitors + ?`,
      today, firstToday ? 1 : 0, firstToday ? 1 : 0);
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
      },
      writing: {
        totals: totals(W, like),
        series: series("AND path LIKE ?", like),
        poems: Object.entries(poems).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ k, n })),
        refs: top("ref", W, like),
        visits: q(`SELECT at, path, ref, via, tag, country, region, city, network, device, browser, os, secs, depth, poems,
          (SELECT COUNT(*) FROM views w WHERE w.visitor = v.visitor AND w.day = v.day) AS pages
          FROM views v WHERE at >= ? AND path LIKE ? ORDER BY at DESC LIMIT 200`, since, like),
      },
      site: {
        totals: totals(""),
        series: series(""),
        pages: top("path", ""),
        refs: top("ref", ""),
        tags: top("tag", ""),
        countries: top("country", ""),
        cities: top("city || ', ' || country", "AND city != ''"),
        networks: top("network", ""),
        devices: top("device", ""),
        browsers: top("browser", ""),
        recent: q(`SELECT at, path, ref, via, tag, country, city, network, device, secs FROM views WHERE at >= ? ORDER BY at DESC LIMIT 100`, since),
      },
    };
  }
}
