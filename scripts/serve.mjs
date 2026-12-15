// Minimal static server that behaves like GitHub Pages: clean URLs (/about serves about.html),
// and missing paths get 404.html with a 404 status. node scripts/serve.mjs [port]
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript",
  ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml",
  ".pdf": "application/pdf", ".woff2": "font/woff2", ".xml": "application/xml", ".txt": "text/plain",
};
const isFile = (f) => stat(f).then((s) => s.isFile(), () => false);

async function resolve(path) {
  const file = normalize(join(root, path));
  if (!file.startsWith(root)) return null;
  if (path.endsWith("/")) return (await isFile(join(file, "index.html"))) ? join(file, "index.html") : null;
  if (await isFile(file)) return file;
  if (!extname(path) && (await isFile(file + ".html"))) return file + ".html";
  return null;
}

export function serve(port = 0) {
  const server = http.createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = await resolve(path);
    if (file) {
      res.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream" }).end(await readFile(file));
    } else {
      res.writeHead(404, { "Content-Type": types[".html"] }).end(await readFile(join(root, "404.html")));
    }
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => ok(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await serve(Number(process.argv[2] || 8080));
  console.log(`http://127.0.0.1:${server.address().port}/`);
}
