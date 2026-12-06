// Vercel Function: /api/state
// Lưu dữ liệu bằng Redis. Hỗ trợ 2 cách kết nối:
//  1) REDIS_URL (Redis từ Vercel Marketplace, giao thức redis://)
//  2) Upstash REST (KV_REST_API_URL + KV_REST_API_TOKEN)
import { createClient } from "redis";
import { handle } from "../lib/api.js";

const KEY = "state";

// Giữ kết nối giữa các lần gọi khi function còn "ấm".
let clientPromise = null;
function getRedis(url) {
  if (!clientPromise) {
    const client = createClient({ url });
    client.on("error", () => {});
    clientPromise = client.connect().then(() => client).catch((e) => {
      clientPromise = null;
      throw e;
    });
  }
  return clientPromise;
}

function makeStore() {
  const redisUrl = process.env.REDIS_URL;
  if (redisUrl) {
    return {
      async get() {
        const c = await getRedis(redisUrl);
        const v = await c.get(KEY);
        return v ? JSON.parse(v) : null;
      },
      async set(v) {
        const c = await getRedis(redisUrl);
        await c.set(KEY, JSON.stringify(v));
      },
    };
  }

  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  const auth = { Authorization: "Bearer " + token };
  return {
    async get() {
      const r = await fetch(`${url}/get/${KEY}`, { headers: auth });
      if (!r.ok) throw new Error("Redis GET " + r.status);
      const j = await r.json();
      return j.result ? JSON.parse(j.result) : null;
    },
    async set(v) {
      const r = await fetch(`${url}/set/${KEY}`, { method: "POST", headers: auth, body: JSON.stringify(v) });
      if (!r.ok) throw new Error("Redis SET " + r.status);
    },
  };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const store = makeStore();
  if (!store) {
    return res.status(500).json({ error: "Chưa kết nối Redis (thiếu biến môi trường REDIS_URL hoặc KV_REST_API_URL)" });
  }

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
