// GET /api/answers  ->  { answers: [{ qid, ans, valid, tier, note }] }
// Read-only list of rulings the judge has already made, so they can be added to the built-in lists.
// Contains no player information.
import { getDb, json } from "./_lib.mjs";

export default async (req) => {
  if (req.method !== "GET") return json({ error: "method" }, 405);
  const db = await getDb();
  const out = [];
  try {
    const l = await db.list({ prefix: "jc/" });
    const keys = ((l && l.blobs) || []).map((b) => b.key).slice(0, 400);
    for (const k of keys) {
      try {
        const e = await db.get(k);
        if (e && e.result && e.qid && e.ans) {
          out.push({ qid: e.qid, ans: e.ans, valid: !!e.result.valid, tier: e.result.tier, note: e.result.note });
        }
      } catch {}
    }
  } catch {}
  return json({ answers: out });
};
export const config = { path: "/api/answers" };
