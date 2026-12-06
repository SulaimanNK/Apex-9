// Optional local test server: node dev.mjs  (uses an in-memory database and a fake judge; no keys needed)
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
process.env.APEX_TEST = "1";
process.env.ANTHROPIC_API_KEY ||= "test-key";
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  if (String(url).startsWith("https://api.anthropic.com/")) {
    const p = JSON.parse(opts.body).messages[0].content;
    const m = /PLAYER ANSWER: "(.*)"/.exec(p);
    const ans = (m && m[1]) || "";
    const text = /obscure/i.test(ans) ? '{"valid":true,"tier":5,"note":"fake mythic"}' : /^zz/i.test(ans) ? '{"valid":false,"tier":1,"note":"fake invalid"}' : '{"valid":true,"tier":3,"note":"fake judge"}';
    return new Response(JSON.stringify({ content: [{ type: "text", text }] }), { status: 200 });
  }
  return realFetch(url, opts);
};
const here = path.dirname(fileURLToPath(import.meta.url));
const routes = {};
for (const n of ["judge", "lb", "start", "submit", "health"]) routes["/api/" + (n === "judge" ? "judge" : n)] = (await import(`./netlify/functions/${n}.mjs`)).default;
http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://localhost:8888");
  const fn = routes[u.pathname];
  if (fn) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = new Request(u, { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks) });
    const out = await fn(r, { ip: req.socket.remoteAddress });
    res.writeHead(out.status, Object.fromEntries(out.headers)); res.end(Buffer.from(await out.arrayBuffer())); return;
  }
  try { const f = await readFile(path.join(here, "public", u.pathname === "/" ? "index.html" : u.pathname)); res.writeHead(200, { "content-type": u.pathname.endsWith(".html") || u.pathname === "/" ? "text/html" : "application/octet-stream" }); res.end(f); }
  catch { res.writeHead(404); res.end("not found"); }
}).listen(8888, () => console.log("http://localhost:8888"));
