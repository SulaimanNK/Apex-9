export default async () => new Response(JSON.stringify({ ok: true, judge: !!process.env.ANTHROPIC_API_KEY }), { headers: { "content-type": "application/json" } });
export const config = { path: "/api/health" };
