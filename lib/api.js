import { applyOp, defaultState } from "./logic.js";

// Xử lý request độc lập với nền tảng. `store` có get() và set(state).
export async function handle({ method, body, pin, env, store }) {
  const needPin = (env && env.EDIT_PIN) || "";
  try {
    if (method === "GET") {
      const state = (await store.get()) || defaultState();
      return { status: 200, json: { state, pinRequired: !!needPin } };
    }
    if (method === "POST") {
      if (needPin && pin !== needPin) return { status: 401, json: { error: "Sai mã PIN" } };
      const cur = (await store.get()) || defaultState();
      let next;
      try {
        next = applyOp(cur, body && body.op);
      } catch (e) {
        return { status: 400, json: { error: e.message } };
      }
      await store.set(next);
      return { status: 200, json: { state: next } };
    }
    return { status: 405, json: { error: "Method not allowed" } };
  } catch (e) {
    return { status: 500, json: { error: "Lỗi lưu trữ: " + e.message } };
  }
}
