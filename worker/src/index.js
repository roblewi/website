/*
 * home-cities: the cities visitors have added to the home background on roblewi.com.
 *
 *   GET  /cities            every city added so far, newest first:
 *                           [{ id, name, cc, admin, lat, lon, n, at, by: [names, newest first] }]
 *   POST /cities {id, by}   add one. id must be a geonames id from ../cities.txt (places of
 *                           10,000+ people): name and coordinates come from that list, not from
 *                           the request. by is an optional name, up to 24 letters, digits,
 *                           spaces, and ' - . (no links, a small word filter)
 *   GET  /admin             a small page to review and delete entries (asks for ADMIN_KEY)
 *   GET  /admin/adds        every submission with its name, country, and time   } Authorization:
 *   DELETE /adds/<n>        remove one submission                                } Bearer <ADMIN_KEY>
 *   DELETE /cities/<id>     remove a city and everything added with it           }
 *   POST /counts, GET /stats, GET /admin/stats   cookieless visit counts for the site: see stats.js
 *   GET  /palettes          thermal palettes visitors have published, newest first (60):
 *                           [{ n, name, by, c: [5 hex], at }]
 *   POST /palettes {name, by, c}   publish one. name (required) and by go through the same filter
 *                           as city names; c is five 6-digit hex colors, cold to hot
 *   DELETE /palettes/<n>    remove one (Authorization: Bearer <ADMIN_KEY>)
 *   POST /suggestions {text, by, page}   a suggestion from the box on /contact. private: only the
 *                           admin page shows them. text up to 280 characters, by as for cities,
 *                           page is the path it was sent from
 *   GET  /admin/suggestions every suggestion, newest first      } Authorization:
 *   DELETE /suggestions/<n> remove one                          } Bearer <ADMIN_KEY>
 *
 * limits: 3 adds an hour and 6 a day from one address (kept only as a salted daily hash), and 150
 * new cities a day overall. everything lives in one durable object with sqlite storage.
 */
import { DurableObject } from "cloudflare:workers";
import GAZ from "../cities.txt";
import ADMIN from "./admin.html";
import STATS from "./stats.html";
import { Stats, isBot } from "./stats.js";
export { Stats };

const ORIGINS = [/^https:\/\/(www\.)?roblewi\.com$/, /^https:\/\/roblewi\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];
const PER_HOUR = 3, PER_DAY = 6, NEW_PER_DAY = 150, SHOW_NAMES = 6, PAL_PER_DAY = 40, PAL_SHOW = 60, SUG_PER_DAY = 200, SUG_LEN = 280;
const HEX5 = /^[0-9a-f]{6}$/;

function lookup(id) {
  const i = GAZ.indexOf("\n" + id + "\t");
  if (i < 0) return null;
  const f = GAZ.slice(i + 1, GAZ.indexOf("\n", i + 1)).split("\t");
  return { id, lat: +f[1], lon: +f[2], name: f[3], cc: f[4], admin: f[5] || "" };
}

// the name field: plain words only. returns "" (no name), a cleaned name, or null (refused)
const BAD = ["fuck", "shit", "cunt", "nigg", "faggot", "retard", "rapist", "hitler", "kike", "chink", "tranny", "whore", "slut", "bitch", "porn", "penis", "vagina", "pussy", "asshole", "wank", "twat", "dildo", "boob"];
const BAD_WORDS = new Set(["fag", "fags", "sex", "cum", "cock", "dick", "anal", "rape", "nazi", "kys", "spic", "tits", "ass", "jizz", "nsfw"]);
export function cleanName(s) {
  if (s == null) return "";
  if (typeof s !== "string") return null;
  s = s.normalize("NFC").replace(/\s+/g, " ").trim();
  if (!s) return "";
  if (s.length > 24 || !/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} '’.-]*$/u.test(s)) return null;
  const low = s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[0@]/g, "o").replace(/[1!|]/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/[5$]/g, "s").replace(/7/g, "t");
  const flat = low.replace(/[^a-z]/g, ""), words = low.split(/[^a-z]+/).filter(Boolean);
  if (/www|http|\.(com|org|net|io|ru)\b/.test(low) || BAD.some((w) => flat.includes(w) || flat.replace(/(.)\1+/g, "$1").includes(w)) || words.some((w) => BAD_WORDS.has(w))) return null;
  return s;
}

export class Book extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS cities (id INTEGER PRIMARY KEY, name TEXT, cc TEXT, admin TEXT, lat REAL, lon REAL, n INTEGER, first INTEGER, last INTEGER)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS hits (who TEXT, at INTEGER)`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS hits_who ON hits (who, at)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS adds (n INTEGER PRIMARY KEY AUTOINCREMENT, city INTEGER, by TEXT, country TEXT, at INTEGER)`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS adds_city ON adds (city, at)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS palettes (n INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, by TEXT, c TEXT, country TEXT, at INTEGER)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS suggestions (n INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT, by TEXT, page TEXT, country TEXT, at INTEGER)`);
  }
  suggestions() {
    return this.sql.exec(`SELECT n, text, by, page, country, at FROM suggestions ORDER BY at DESC`).toArray();
  }
  addSuggestion(who, text, by, page, country) {
    const now = Date.now(), H = 36e5;
    this.sql.exec(`DELETE FROM hits WHERE at < ?`, now - 24 * H);
    const count = (since) => this.sql.exec(`SELECT COUNT(*) AS c FROM hits WHERE who = ? AND at > ?`, who, since).one().c;
    if (count(now - H) >= PER_HOUR || count(now - 24 * H) >= PER_DAY) return { status: 429, body: { error: "that's plenty for now. try again later." } };
    if (this.sql.exec(`SELECT COUNT(*) AS c FROM suggestions WHERE at > ?`, now - 24 * H).one().c >= SUG_PER_DAY) return { status: 429, body: { error: "the box is full for today. try tomorrow." } };
    this.sql.exec(`INSERT INTO hits VALUES (?, ?)`, who, now);
    this.sql.exec(`INSERT INTO suggestions (text, by, page, country, at) VALUES (?, ?, ?, ?, ?)`, text, by, page, country, now);
    return { status: 200, body: { ok: true } };
  }
  removeSuggestion(n) {
    this.sql.exec(`DELETE FROM suggestions WHERE n = ?`, n);
    return { status: 200, body: { ok: true } };
  }
  palettes() {
    return this.sql.exec(`SELECT n, name, by, c, at FROM palettes ORDER BY at DESC LIMIT ?`, PAL_SHOW).toArray().map((p) => ({ ...p, c: p.c.split("-") }));
  }
  addPalette(who, name, by, c, country) {
    const now = Date.now(), H = 36e5;
    this.sql.exec(`DELETE FROM hits WHERE at < ?`, now - 24 * H);
    const count = (since) => this.sql.exec(`SELECT COUNT(*) AS c FROM hits WHERE who = ? AND at > ?`, who, since).one().c;
    if (count(now - H) >= PER_HOUR || count(now - 24 * H) >= PER_DAY) return { status: 429, body: { error: "that's plenty for now. try again later." } };
    if (this.sql.exec(`SELECT COUNT(*) AS c FROM palettes WHERE at > ?`, now - 24 * H).one().c >= PAL_PER_DAY) return { status: 429, body: { error: "enough palettes for today. try tomorrow." } };
    const same = this.sql.exec(`SELECT n FROM palettes WHERE c = ?`, c).toArray()[0];
    if (same) return { status: 409, body: { error: "that one's already up." } };
    this.sql.exec(`INSERT INTO hits VALUES (?, ?)`, who, now);
    this.sql.exec(`INSERT INTO palettes (name, by, c, country, at) VALUES (?, ?, ?, ?, ?)`, name, by, c, country, now);
    return { status: 200, body: { name, by, c: c.split("-"), at: now } };
  }
  removePalette(n) {
    this.sql.exec(`DELETE FROM palettes WHERE n = ?`, n);
    return { status: 200, body: { ok: true } };
  }
  list() {
    const C = this.sql.exec(`SELECT id, name, cc, admin, lat, lon, n, last AS at FROM cities ORDER BY last DESC`).toArray();
    const by = {};
    for (const a of this.sql.exec(`SELECT city, by FROM adds WHERE by != '' ORDER BY at DESC`)) {
      const L = by[a.city] || (by[a.city] = []);
      if (L.length < SHOW_NAMES && !L.includes(a.by)) L.push(a.by);
    }
    return C.map((c) => ({ ...c, by: by[c.id] || [] }));
  }
  add(id, who, name, country) {
    const now = Date.now(), H = 36e5;
    this.sql.exec(`DELETE FROM hits WHERE at < ?`, now - 24 * H);
    const count = (since) => this.sql.exec(`SELECT COUNT(*) AS c FROM hits WHERE who = ? AND at > ?`, who, since).one().c;
    if (count(now - H) >= PER_HOUR || count(now - 24 * H) >= PER_DAY) return { status: 429, body: { error: "that's plenty for now. try again later." } };
    const c = lookup(id);
    if (!c) return { status: 400, body: { error: "not a city i know." } };
    const had = this.sql.exec(`SELECT n FROM cities WHERE id = ?`, id).toArray()[0];
    if (!had) {
      const fresh = this.sql.exec(`SELECT COUNT(*) AS c FROM cities WHERE first > ?`, now - 24 * H).one().c;
      if (fresh >= NEW_PER_DAY) return { status: 429, body: { error: "the map is full for today. try tomorrow." } };
      this.sql.exec(`INSERT INTO cities VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`, id, c.name, c.cc, c.admin, c.lat, c.lon, now, now);
    } else this.sql.exec(`UPDATE cities SET n = n + 1, last = ? WHERE id = ?`, now, id);
    this.sql.exec(`INSERT INTO hits VALUES (?, ?)`, who, now);
    this.sql.exec(`INSERT INTO adds (city, by, country, at) VALUES (?, ?, ?, ?)`, id, name, country, now);
    const by = this.sql.exec(`SELECT DISTINCT by FROM adds WHERE city = ? AND by != '' ORDER BY at DESC LIMIT ?`, id, SHOW_NAMES).toArray().map((r) => r.by);
    return { status: 200, body: { ...c, n: had ? had.n + 1 : 1, at: now, by } };
  }
  adds() {
    return this.sql.exec(`SELECT a.n, a.city, c.name AS place, c.cc, a.by, a.country, a.at FROM adds a LEFT JOIN cities c ON c.id = a.city ORDER BY a.at DESC`).toArray();
  }
  removeAdd(n) {
    const a = this.sql.exec(`SELECT city FROM adds WHERE n = ?`, n).toArray()[0];
    if (!a) return { status: 404, body: { error: "no such entry." } };
    this.sql.exec(`DELETE FROM adds WHERE n = ?`, n);
    this.sql.exec(`UPDATE cities SET n = n - 1 WHERE id = ?`, a.city);
    this.sql.exec(`DELETE FROM cities WHERE id = ? AND n <= 0`, a.city);
    return { status: 200, body: { ok: true } };
  }
  removeCity(id) {
    this.sql.exec(`DELETE FROM adds WHERE city = ?`, id);
    this.sql.exec(`DELETE FROM cities WHERE id = ?`, id);
    return { status: 200, body: { ok: true } };
  }
}


async function hash(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get("Origin") || "";
    const cors = ORIGINS.some((r) => r.test(origin))
      ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" } : {};
    const json = (status, body, extra = {}) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...cors, ...extra } });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Max-Age": "86400" } });
    const book = env.BOOK.get(env.BOOK.idFromName("home"));
    const admin = () => !!env.ADMIN_KEY && req.headers.get("Authorization") === "Bearer " + env.ADMIN_KEY;
    const p = url.pathname.replace(/\/+$/, "") || "/";

    // Old cached pages may still post events. Do not parse or save them.
    if (p === "/v") return new Response(null, { status: 204, headers: cors });
    if (p === "/counts" && req.method === "POST") {
      const ok = new Response(null, { status: 204, headers: cors });
      const ua = req.headers.get("User-Agent") || "";
      if (!cors["Access-Control-Allow-Origin"] || isBot(ua) ||
          req.headers.get("DNT") === "1" || req.headers.get("Sec-GPC") === "1") return ok;
      let b;
      try { b = JSON.parse((await req.text()).slice(0, 200)); } catch { return ok; }
      if (!b || typeof b.page !== "string") return ok;
      await env.STATS.get(env.STATS.idFromName("site")).view(
        b.page, b.source, req.cf?.country, req.headers.get("CF-Connecting-IP") || "?", ua);
      return ok;
    }
    if (p === "/stats" && req.method === "GET")
      return new Response(STATS, { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex", "Content-Security-Policy": "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'" } });
    if (p === "/admin/stats" && req.method === "GET") {
      if (!admin()) return json(403, { error: "no." });
      const days = Math.max(1, Math.min(400, Math.floor(+url.searchParams.get("days")) || 30));
      return json(200, await env.STATS.get(env.STATS.idFromName("site")).report(days), { "Cache-Control": "no-store" });
    }
    if (p === "/admin" && req.method === "GET")
      return new Response(ADMIN, { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex", "Content-Security-Policy": "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'" } });
    if (p === "/admin/adds" && req.method === "GET") return admin() ? json(200, await book.adds(), { "Cache-Control": "no-store" }) : json(403, { error: "no." });
    if (p === "/cities" && req.method === "GET") return json(200, await book.list(), { "Cache-Control": "public, max-age=30" });
    if (p === "/cities" && req.method === "POST") {
      if (!cors["Access-Control-Allow-Origin"]) return json(403, { error: "add a city from roblewi.com." });
      let body;
      try { body = await req.json(); } catch (e) { return json(400, { error: "bad request." }); }
      const id = body && body.id;
      if (!Number.isInteger(id) || id <= 0 || id > 1e9) return json(400, { error: "not a city i know." });
      const name = cleanName(body.by);
      if (name === null) return json(400, { error: "that name won't fit. letters and spaces, up to 24." });
      const ip = req.headers.get("CF-Connecting-IP") || "?";
      const who = await hash(ip + "|" + new Date().toISOString().slice(0, 10) + "|home-cities");
      const r = await book.add(id, who, name, (req.cf && req.cf.country) || "");
      return json(r.status, r.body);
    }
    if (p === "/palettes" && req.method === "GET") return json(200, await book.palettes(), { "Cache-Control": "public, max-age=60" });
    if (p === "/palettes" && req.method === "POST") {
      if (!cors["Access-Control-Allow-Origin"]) return json(403, { error: "publish a palette from roblewi.com." });
      let body;
      try { body = JSON.parse((await req.text()).slice(0, 400)); } catch (e) { return json(400, { error: "bad request." }); }
      const c = body && Array.isArray(body.c) && body.c.length === 5 && body.c.every((h) => typeof h === "string" && HEX5.test(h.toLowerCase())) ? body.c.map((h) => h.toLowerCase()).join("-") : null;
      if (!c) return json(400, { error: "five colors, please." });
      const name = cleanName(body.name), by = cleanName(body.by);
      if (!name || by === null) return json(400, { error: "that name won't fit. letters and spaces, up to 24." });
      const ip = req.headers.get("CF-Connecting-IP") || "?";
      const who = "p:" + await hash(ip + "|" + new Date().toISOString().slice(0, 10) + "|palettes");
      const r = await book.addPalette(who, name.toLowerCase(), by.toLowerCase(), c, (req.cf && req.cf.country) || "");
      return json(r.status, r.body);
    }
    if (p === "/suggestions" && req.method === "POST") {
      if (!cors["Access-Control-Allow-Origin"]) return json(403, { error: "send it from roblewi.com." });
      let body;
      try { body = JSON.parse((await req.text()).slice(0, 2000)); } catch (e) { return json(400, { error: "bad request." }); }
      const text = body && typeof body.text === "string" ? body.text.normalize("NFC").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim() : "";
      if (!text) return json(400, { error: "write something first." });
      if ([...text].length > SUG_LEN) return json(400, { error: `${SUG_LEN} characters at most.` });
      const by = cleanName(body.by);
      if (by === null) return json(400, { error: "that name won't fit. letters and spaces, up to 24." });
      const page = typeof body.page === "string" && /^\/[\w\-\/.#?=&]{0,80}$/.test(body.page) ? body.page : "";
      const ip = req.headers.get("CF-Connecting-IP") || "?";
      const who = "s:" + await hash(ip + "|" + new Date().toISOString().slice(0, 10) + "|suggestions");
      const r = await book.addSuggestion(who, text, by, page, (req.cf && req.cf.country) || "");
      return json(r.status, r.body);
    }
    if (p === "/admin/suggestions" && req.method === "GET") return admin() ? json(200, await book.suggestions(), { "Cache-Control": "no-store" }) : json(403, { error: "no." });
    let m;
    if (req.method === "DELETE" && (m = p.match(/^\/suggestions\/(\d+)$/))) return admin() ? json(...Object.values(await book.removeSuggestion(+m[1]))) : json(403, { error: "no." });
    if (req.method === "DELETE" && (m = p.match(/^\/palettes\/(\d+)$/))) return admin() ? json(...Object.values(await book.removePalette(+m[1]))) : json(403, { error: "no." });
    if (req.method === "DELETE" && (m = p.match(/^\/adds\/(\d+)$/))) return admin() ? json(...Object.values(await book.removeAdd(+m[1]))) : json(403, { error: "no." });
    if (req.method === "DELETE" && (m = p.match(/^\/cities\/(\d+)$/))) return admin() ? json(...Object.values(await book.removeCity(+m[1]))) : json(403, { error: "no." });
    return json(404, { error: "nothing here." });
  },
};
