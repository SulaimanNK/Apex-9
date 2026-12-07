// GET /api/lb?d=<deviceId>  ->  { rows, me, now }
import { getDb, hash, json, maskNick, COOLDOWN_MS } from "./_lib.mjs";

export default async (req) => {
  if (req.method !== "GET") return json({ error: "method" }, 405);
  const db = await getDb();
  const url = new URL(req.url);
  const d = url.searchParams.get("d") || "";
  const { blobs } = await db.list({ prefix: "rows/" });
  const rows = [];
  for (const b of blobs.slice(0, 600)) {
    const r = await db.get(b.key);
    if (r) { if (r.name) r.name = maskNick(r.name); rows.push(r); }
  }
  let me = null;
  if (/^[\w-]{16,64}$/.test(d)) {
    const dev = hash(d, 20);
    const rec = (await db.get("dev/" + dev)) || {};
    me = { id: dev, name: maskNick(rec.name || ""), remainingMs: Math.max(0, (rec.lockUntil || 0) - Date.now()) };
  }
  return json({ rows, me, now: Date.now(), cooldownMs: COOLDOWN_MS });
};
export const config = { path: "/api/lb" };
