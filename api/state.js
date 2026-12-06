// Vercel Function: /api/state
// Lưu dữ liệu bằng Upstash Redis (cài từ Vercel Marketplace, tự thêm biến môi trường).
import { handle } from "../lib/api.js";

export default async function handler(req, res) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

  res.setHeader("Cache-Control", "no-store");
  if (!url || !token) {
    return res.status(500).json({ error: "Chưa kết nối Upstash Redis / KV (thiếu biến môi trường)" });
  }

  const auth = { Authorization: "Bearer " + token };
  const store = {
    async get() {
      const r = await fetch(`${url}/get/state`, { headers: auth });
      if (!r.ok) throw new Error("Redis GET " + r.status);
      const j = await r.json();
      return j.result ? JSON.parse(j.result) : null;
    },
    async set(v) {
      const r = await fetch(`${url}/set/state`, { method: "POST", headers: auth, body: JSON.stringify(v) });
      if (!r.ok) throw new Error("Redis SET " + r.status);
    },
  };

  let body = null;
  if (req.method === "POST") {
    body = typeof req.body === "string" ? safeParse(req.body) : req.body;
    if (!body) return res.status(400).json({ error: "Dữ liệu gửi lên không hợp lệ" });
  }

  const r = await handle({
    method: req.method,
    body,
    pin: req.headers["x-pin"] || "",
    env: process.env,
    store,
  });
  res.status(r.status).json(r.json);
}

function safeParse(s) {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
