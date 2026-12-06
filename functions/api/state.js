// Cloudflare Pages Function: /api/state
// Cần gắn KV namespace với tên biến SCHEDULE_KV (xem README).
import { handle } from "../../lib/api.js";

const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const reply = (status, json) => new Response(JSON.stringify(json), { status, headers });

export async function onRequest({ request, env }) {
  if (!env.SCHEDULE_KV) return reply(500, { error: "Chưa gắn KV namespace tên SCHEDULE_KV" });

  const store = {
    get: () => env.SCHEDULE_KV.get("state", "json"),
    set: (v) => env.SCHEDULE_KV.put("state", JSON.stringify(v)),
  };

  let body = null;
  if (request.method === "POST") {
    try {
      body = await request.json();
    } catch {
      return reply(400, { error: "Dữ liệu gửi lên không hợp lệ" });
    }
  }

  const r = await handle({
    method: request.method,
    body,
    pin: request.headers.get("x-pin") || "",
    env,
    store,
  });
  return reply(r.status, r.json);
}
