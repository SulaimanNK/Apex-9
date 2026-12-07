// Shared helpers for the APEX-9 functions.
import { createHash } from "node:crypto";

export const COOLDOWN_MS = 6 * 60 * 60 * 1000;
export const TIER_PTS = { inv: 0, chalk: 10, t2: 100, tw: 170, t3: 250, t4: 500, t5: 1000 };
export const TIER_DIST = {
  inv: [0.5, 2], chalk: [1, 3], t2: [22, 38], tw: [40, 52], t3: [55, 72], t4: [82, 98], t5: [101, 110],
};

let memStore = null;
export async function getDb() {
  if (process.env.APEX_TEST === "1") {
    if (!memStore) {
      const m = new Map();
      memStore = {
        async get(k) { return m.has(k) ? JSON.parse(m.get(k)) : null; },
        async setJSON(k, v) { m.set(k, JSON.stringify(v)); },
        async delete(k) { m.delete(k); },
        async list({ prefix = "" } = {}) {
          return { blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) };
        },
      };
    }
    return memStore;
  }
  const { getStore } = await import("@netlify/blobs");
  const s = getStore("apex9");
  return {
    get: (k) => s.get(k, { type: "json" }),
    setJSON: (k, v) => s.setJSON(k, v),
    delete: (k) => s.delete(k),
    list: (o) => s.list(o),
  };
}

const SALT = () => process.env.APEX_SALT || "apex9-default-salt-change-me";
export const hash = (s, n = 16) =>
  createHash("sha256").update(SALT() + "|" + s).digest("hex").slice(0, n);

export function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

export function clientIp(req, context) {
  return (context && context.ip) || req.headers.get("x-nf-client-connection-ip") ||
    (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
}

const BAD = ["fuck", "shit", "cunt", "nigg", "fag", "rape", "nazi", "hitler", "bitch", "whore", "slut", "dick", "cock", "pussy", "retard"];
export function cleanNick(raw) {
  const n = String(raw || "").normalize("NFKC").replace(/[^\p{L}\p{N} _.\-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 16);
  if (n.length < 2) return null;
  const flat = n.toLowerCase().replace(/[^a-z]/g, "");
  if (BAD.some((b) => flat.includes(b))) return null;
  return n;
}

export function validDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day))) return false;
  const t = Date.parse(day + "T12:00:00Z");
  return Math.abs(Date.now() - t) < 40 * 3600 * 1000;
}

export async function bump(db, key, limit, ttlMs) {
  const rec = (await db.get(key)) || { n: 0, exp: Date.now() + ttlMs };
  if (rec.exp < Date.now()) { rec.n = 0; rec.exp = Date.now() + ttlMs; }
  rec.n += 1;
  await db.setJSON(key, rec);
  return rec.n <= limit;
}
