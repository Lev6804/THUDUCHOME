// Logic dùng chung cho cả Cloudflare và Vercel (không phụ thuộc thư viện nào).

export const SHIFTS = ["Sáng", "Chiều", "Tối", "Cả ngày", "Bận"];

const DEFAULT_CHORES = [
  "Đổ rác",
  "Quét nhà - lau nhà - dọn cả ở ngoài sân",
  "Nấu cơm",
  "Giặt - phơi đồ",
  "Chà nhà tắm",
  "Dọn gác",
  "Dọn và úp chén",
  "Gấp đồ",
];

export function defaultState() {
  return {
    rev: 0,
    members: ["Tú", "Thắng", "Ngọc"],
    chores: DEFAULT_CHORES.map((name, i) => ({ id: "c" + (i + 1), name })),
    // assign[choreId][day] = [tên, ...], day: "0" = Thứ Hai ... "6" = Chủ Nhật
    assign: {},
    // reg["2026-12-07"]["Tú"] = "Sáng"
    reg: {},
  };
}

function cleanName(v) {
  if (typeof v !== "string") throw new Error("Giá trị không hợp lệ");
  const t = v.trim();
  if (!t || t.length > 80) throw new Error("Tên phải dài 1–80 ký tự");
  return t;
}

function checkDay(d) {
  const n = Number(d);
  if (!Number.isInteger(n) || n < 0 || n > 6) throw new Error("Ngày trong tuần không hợp lệ");
  return String(n);
}

function checkMembers(s, list) {
  if (!Array.isArray(list)) throw new Error("Danh sách người không hợp lệ");
  const out = [];
  for (const m of list) {
    if (!s.members.includes(m)) throw new Error("Không có thành viên: " + m);
    if (!out.includes(m)) out.push(m);
  }
  return out;
}

export function applyOp(state, op) {
  const s = structuredClone(state);
  s.assign ||= {};
  s.reg ||= {};
  if (!op || typeof op.type !== "string") throw new Error("Thiếu thao tác");

  switch (op.type) {
    case "setReg": {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(op.date || "")) throw new Error("Ngày không hợp lệ");
      if (!s.members.includes(op.member)) throw new Error("Không có thành viên: " + op.member);
      if (op.shift != null && !SHIFTS.includes(op.shift)) throw new Error("Ca không hợp lệ");
      s.reg[op.date] ||= {};
      if (op.shift == null) delete s.reg[op.date][op.member];
      else s.reg[op.date][op.member] = op.shift;
      if (!Object.keys(s.reg[op.date]).length) delete s.reg[op.date];
      break;
    }
    case "setAssign": {
      if (!s.chores.some((c) => c.id === op.choreId)) throw new Error("Không có việc nhà này");
      const day = checkDay(op.day);
      const members = checkMembers(s, op.members);
      s.assign[op.choreId] ||= {};
      if (members.length) s.assign[op.choreId][day] = members;
      else delete s.assign[op.choreId][day];
      break;
    }
    case "setAssignAll": {
      const next = {};
      for (const [cid, days] of Object.entries(op.assign || {})) {
        if (!s.chores.some((c) => c.id === cid)) throw new Error("Không có việc nhà này");
        next[cid] = {};
        for (const [d, list] of Object.entries(days || {})) {
          const members = checkMembers(s, list);
          if (members.length) next[cid][checkDay(d)] = members;
        }
      }
      s.assign = next;
      break;
    }
    case "addMember": {
      const name = cleanName(op.name);
      if (s.members.includes(name)) throw new Error("Đã có thành viên này");
      if (s.members.length >= 12) throw new Error("Tối đa 12 thành viên");
      s.members.push(name);
      break;
    }
    case "removeMember": {
      if (!s.members.includes(op.name)) throw new Error("Không có thành viên này");
      s.members = s.members.filter((m) => m !== op.name);
      for (const date of Object.keys(s.reg)) {
        delete s.reg[date][op.name];
        if (!Object.keys(s.reg[date]).length) delete s.reg[date];
      }
      for (const days of Object.values(s.assign)) {
        for (const d of Object.keys(days)) {
          days[d] = days[d].filter((m) => m !== op.name);
          if (!days[d].length) delete days[d];
        }
      }
      break;
    }
    case "addChore": {
      const name = cleanName(op.name);
      if (s.chores.length >= 50) throw new Error("Tối đa 50 việc");
      const id = "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      s.chores.push({ id, name });
      break;
    }
    case "removeChore": {
      if (!s.chores.some((c) => c.id === op.choreId)) throw new Error("Không có việc nhà này");
      s.chores = s.chores.filter((c) => c.id !== op.choreId);
      delete s.assign[op.choreId];
      break;
    }
    default:
      throw new Error("Thao tác không hỗ trợ: " + op.type);
  }

  s.rev = (s.rev || 0) + 1;
  return s;
}
