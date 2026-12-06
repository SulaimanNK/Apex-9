// POST /api/start { d, nick, day }  -> starts a ranked run and locks the daily slate for 6 hours
import { getDb, hash, json, clientIp, cleanNick, validDay, bump, COOLDOWN_MS } from "./_lib.mjs";

export default async (req, context) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b; try { b = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  const d = String(b.d || "");
  if (!/^[\w-]{16,64}$/.test(d)) return json({ error: "bad_device" }, 400);
  if (!validDay(b.day)) return json({ error: "bad_day" }, 400);
  const nick = cleanNick(b.nick);
  if (!nick) return json({ error: "bad_nick" }, 400);

  const db = await getDb();
  const dev = hash(d, 20);
  const rec = (await db.get("dev/" + dev)) || {};
  const now = Date.now();
  if ((rec.lockUntil || 0) > now) return json({ error: "locked", remainingMs: rec.lockUntil - now }, 429);

  const lower = nick.toLowerCase();
  const owner = await db.get("nick/" + lower);
  if (owner && owner.dev !== dev) return json({ error: "nick_taken" }, 409);

  const ip = hash(clientIp(req, context), 12);
  const win = Math.floor(now / COOLDOWN_MS);
  if (!(await bump(db, `rl/start/${ip}/${win}`, parseInt(process.env.STARTS_PER_IP_WINDOW || "8", 10), COOLDOWN_MS * 2))) {
    return json({ error: "ip_limit" }, 429);
  }

  if (rec.name && rec.name.toLowerCase() !== lower) await db.delete("nick/" + rec.name.toLowerCase());
  await db.setJSON("nick/" + lower, { dev });
  const next = { name: nick, lockUntil: now + COOLDOWN_MS, pending: { startedAt: now } };
  await db.setJSON("dev/" + dev, next);

  // make sure the player's row shows the current nickname
  const row = await db.get("rows/" + dev);
  if (row && row.name !== nick) { row.name = nick; await db.setJSON("rows/" + dev, row); }
  return json({ ok: true, id: dev, remainingMs: COOLDOWN_MS });
};
export const config = { path: "/api/start" };
