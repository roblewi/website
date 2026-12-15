// Counts only. Temporary daily hashes never share a row with pages or other dimensions.
import { DurableObject } from "cloudflare:workers";
const pages = new Set(["/", "/about", "/contact", "/projects", "/writing", "/achievements", "/crucible"]);
const sources = new Set(["linkedin", "github", "google", "bing", "duckduckgo", "x"]);
const DAY = 86400000;
const BOTS = /bot|crawl|spider|slurp|scrap|headless|phantom|puppeteer|playwright|lighthouse|preview|facebookexternalhit|embedly|curl|wget|python|go-http|java\//i;

const day = (t) => new Date(t).toISOString().slice(0, 10);
export const isBot = (ua) => !ua || BOTS.test(ua);

async function hash(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].slice(0, 10).map((x) => x.toString(16).padStart(2, "0")).join("");
}

export class Stats extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.storage = ctx.storage;
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS daily (day TEXT, path TEXT, views INTEGER, visitors INTEGER, PRIMARY KEY(day,path))");
    this.sql.exec("CREATE TABLE IF NOT EXISTS breakdown (day TEXT, kind TEXT, label TEXT, n INTEGER, PRIMARY KEY(day,kind,label))");
    this.sql.exec("CREATE TABLE IF NOT EXISTS salt (day TEXT PRIMARY KEY, s TEXT)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS seen_today (token TEXT PRIMARY KEY, n INTEGER)");
    this.legacy = this.sql.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='views'").toArray().length > 0;
    if (this.legacy) ctx.blockConcurrencyWhile(async () => {
      if (await this.storage.getAlarm() === null) await this.storage.setAlarm(Date.now() + 1000);
    });
  }
  expire(now) {
    this.sql.exec("DELETE FROM seen_today");
    this.sql.exec("DELETE FROM salt");
    // Continue the old expiry policy for existing records. No new visit rows are written.
    if (this.legacy) this.sql.exec("DELETE FROM views WHERE at < ?", now - 400 * DAY);
  }
  async alarm() {
    const now = Date.now();
    if (!this.sql.exec("SELECT 1 FROM salt WHERE day = ?", day(now)).toArray().length) this.expire(now);
    if (this.legacy && this.sql.exec("SELECT 1 FROM views LIMIT 1").toArray().length)
      await this.storage.setAlarm((Math.floor(now / DAY) + 1) * DAY);
  }
  async view(page, source, country, ip, ua) {
    if (!pages.has(page)) return;
    const now = Date.now(), today = day(now);
    let salt = this.sql.exec("SELECT s FROM salt WHERE day = ?", today).toArray()[0]?.s;
    if (!salt) {
      this.expire(now);
      salt = crypto.randomUUID();
      this.sql.exec("INSERT INTO salt VALUES (?,?)", today, salt);
      await this.storage.setAlarm((Math.floor(now / DAY) + 1) * DAY);
    }
    const token = await hash(salt + "|" + ip + "|" + ua);
    if (day(Date.now()) !== today) return;
    this.storage.transactionSync(() => {
      const count = this.sql.exec("SELECT n FROM seen_today WHERE token=?", token).toArray()[0]?.n || 0;
      if (count >= 300) return;
      this.sql.exec("INSERT OR REPLACE INTO seen_today VALUES (?,?)", token, count + 1);
      const bump = (path, fresh) => this.sql.exec(
        "INSERT INTO daily(day,path,views,visitors) VALUES (?,?,1,?) ON CONFLICT(day,path) DO UPDATE SET views=views+1, visitors=visitors+excluded.visitors",
        today, path, fresh);
      bump("*", count === 0 ? 1 : 0);
      bump(page, 0);
      const split = (kind, label) => this.sql.exec(
        "INSERT INTO breakdown VALUES (?,?,?,1) ON CONFLICT(day,kind,label) DO UPDATE SET n=n+1", today, kind, label);
      if (sources.has(source)) split("source", source);
      if (typeof country === "string" && /^[A-Z]{2}$/.test(country)) split("country", country);
    });
  }
  report(days) {
    const since = day(Date.now() - (days - 1) * DAY);
    const q = (sql, ...args) => this.sql.exec(sql, ...args).toArray();
    const totals = (start) => q("SELECT COALESCE(SUM(views),0) AS views, COALESCE(SUM(visitors),0) AS visitors FROM daily WHERE path='*' AND day>=?",start)[0];
    const top = kind => q("SELECT label AS k,SUM(n) AS views FROM breakdown WHERE day>=? AND kind=? GROUP BY label ORDER BY views DESC LIMIT 25",since,kind);
    return {
      allTime: {site: totals(""), since: q("SELECT MIN(day) AS d FROM daily")[0].d},
      site: {
        totals: totals(since),
        series: q("SELECT day,views,visitors FROM daily WHERE day>=? AND path='*' ORDER BY day",since),
        pages: q("SELECT path AS k,SUM(views) AS views FROM daily WHERE day>=? AND path!='*' GROUP BY path ORDER BY views DESC",since).filter(row => pages.has(row.k) || row.k === "/crucible/"),
        refs: top("source"), countries: top("country")
      }
    };
  }
}
