// POST /api/submit { d, day, detail:[6 tier keys], dist }  -> posts the finished daily run to the board
import { getDb, hash, json, validDay, TIER_PTS, TIER_DIST, COOLDOWN_MS } from "./_lib.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let b; try { b = await req.json(); } catch { return json({ error: "bad_json" }, 400); }
  const d = String(b.d || "");
  if (!/^[\w-]{16,64}$/.test(d)) return json({ error: "bad_device" }, 400);
  if (!validDay(b.day)) return json({ error: "bad_day" }, 400);
  const detail = Array.isArray(b.detail) ? b.detail : [];
  if (detail.length !== 6 || !detail.every((k) => Object.prototype.hasOwnProperty.call(TIER_PTS, k))) return json({ error: "bad_detail" }, 400);

  const db = await getDb();
  const dev = hash(d, 20);
  const rec = await db.get("dev/" + dev);
  const now = Date.now();
  if (!rec || !rec.pending) return json({ error: "no_run" }, 409);
  const el = now - rec.pending.startedAt;
  if (el < 12000 || el > COOLDOWN_MS) return json({ error: "bad_timing" }, 409);

  const pts = detail.reduce((s, k) => s + TIER_PTS[k], 0);
  let lo = 0, hi = 0;
  detail.forEach((k) => { lo += TIER_DIST[k][0]; hi += TIER_DIST[k][1]; });
  const dist = Number(b.dist);
  if (!(dist >= lo - 0.6 && dist <= hi + 0.6)) return json({ error: "bad_dist" }, 400);
  const dd = Math.round(dist * 10) / 10;

  delete rec.pending;
  await db.setJSON("dev/" + dev, rec);

  const prev = (await db.get("rows/" + dev)) || {};
  const same = prev.day === b.day;
  const better = !same || pts > (prev.dayPts || 0) || (pts === (prev.dayPts || 0) && dd > (prev.dayDist || 0));
  const dayBefore = (day) => { const t = new Date(day + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10); };
  const prevStreak = prev.streak || prev.days || 1;
  const streak = same ? prevStreak : prev.day && prev.day === dayBefore(b.day) ? prevStreak + 1 : 1;
  const row = {
    id: dev,
    name: rec.name,
    day: b.day,
    dayPts: same ? Math.max(prev.dayPts || 0, pts) : pts,
    dayDist: better ? dd : prev.dayDist || dd,
    runs: (same ? prev.runs || 0 : 0) + 1,
    total: (prev.total || 0) + (same ? Math.max(0, pts - (prev.dayPts || 0)) : pts),
    days: same ? prev.days || 1 : (prev.days || 0) + 1,
    best: Math.max(prev.best || 0, pts),
    streak,
    maxStreak: Math.max(prev.maxStreak || 0, streak),
    lastRunAt: now,
  };
  await db.setJSON("rows/" + dev, row);
  return json({ ok: true, row });
};
export const config = { path: "/api/submit" };
