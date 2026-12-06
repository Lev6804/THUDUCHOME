import assert from "node:assert/strict";
import { applyOp, defaultState } from "./lib/logic.js";
import { handle } from "./lib/api.js";

let s = defaultState();
assert.equal(s.members.length, 3);
assert.equal(s.chores.length, 8);

s = applyOp(s, { type: "setReg", date: "2026-12-07", member: "Tú", shift: "Sáng" });
assert.equal(s.reg["2026-12-07"]["Tú"], "Sáng");
s = applyOp(s, { type: "setReg", date: "2026-12-07", member: "Tú", shift: null });
assert.equal(s.reg["2026-12-07"], undefined);

assert.throws(() => applyOp(s, { type: "setReg", date: "2026-12-07", member: "Tú", shift: "Khuya" }));
assert.throws(() => applyOp(s, { type: "setReg", date: "hôm nay", member: "Tú", shift: "Sáng" }));
assert.throws(() => applyOp(s, { type: "setReg", date: "2026-12-07", member: "Ai đó", shift: "Sáng" }));

s = applyOp(s, { type: "setAssign", choreId: "c1", day: 0, members: ["Tú", "Ngọc", "Tú"] });
assert.deepEqual(s.assign.c1["0"], ["Tú", "Ngọc"]);
s = applyOp(s, { type: "setAssign", choreId: "c1", day: 0, members: [] });
assert.equal(s.assign.c1["0"], undefined);
assert.throws(() => applyOp(s, { type: "setAssign", choreId: "c1", day: 9, members: [] }));

s = applyOp(s, { type: "setReg", date: "2026-12-08", member: "Ngọc", shift: "Bận" });
s = applyOp(s, { type: "setAssign", choreId: "c2", day: 1, members: ["Ngọc", "Thắng"] });
s = applyOp(s, { type: "removeMember", name: "Ngọc" });
assert.deepEqual(s.members, ["Tú", "Thắng"]);
assert.equal(s.reg["2026-12-08"], undefined);
assert.deepEqual(s.assign.c2["1"], ["Thắng"]);

s = applyOp(s, { type: "addMember", name: "  Mai " });
assert.ok(s.members.includes("Mai"));
assert.throws(() => applyOp(s, { type: "addMember", name: "Mai" }));

s = applyOp(s, { type: "addChore", name: "Tưới cây" });
const added = s.chores.at(-1);
s = applyOp(s, { type: "removeChore", choreId: added.id });
assert.equal(s.chores.length, 8);

// API: PIN và lưu trữ
let saved = null;
const store = { get: async () => saved, set: async (v) => { saved = v; } };
const env = { EDIT_PIN: "1234" };
let r = await handle({ method: "GET", env, store });
assert.equal(r.status, 200);
assert.equal(r.json.pinRequired, true);
r = await handle({ method: "POST", body: { op: { type: "addMember", name: "A" } }, pin: "sai", env, store });
assert.equal(r.status, 401);
r = await handle({ method: "POST", body: { op: { type: "addMember", name: "A" } }, pin: "1234", env, store });
assert.equal(r.status, 200);
assert.ok(saved.members.includes("A"));
r = await handle({ method: "POST", body: { op: { type: "bậy" } }, pin: "1234", env, store });
assert.equal(r.status, 400);
r = await handle({ method: "POST", body: { op: { type: "addMember", name: "B" } }, env: {}, store });
assert.equal(r.status, 200);

console.log("Tất cả test đều đạt");
