#!/usr/bin/env node
/**
 * An in-memory implementation of `api/bank-accounts.upstream.yaml`.
 *
 * Two jobs. It lets this app's routes, adapter and form be exercised before
 * management-portal ships anything; and it is a reference for them — the
 * three rules the spec asks the database to enforce are implemented here, so
 * "at most one primary" has a concrete meaning to compare against.
 *
 * State is a module-level array. Restarting the process resets it. That is
 * the point: it is a stand-in, not a store.
 *
 *   node scripts/mock-bank-accounts.mjs            # :4000
 *   BANK_ACCOUNTS_API_URL=http://localhost:4000/api/wallet/bank-accounts npm run dev
 */
import { createServer } from "node:http";

const PORT = Number(process.env.MOCK_PORT ?? 4000);
const PREFIX = "/api/wallet/bank-accounts";

let seq = 0;
const nextId = () => `acc-${(++seq).toString().padStart(4, "0")}`;

const now = () => new Date().toISOString();

/** @type {any[]} */
const accounts = [
  {
    id: nextId(),
    bankCode: "TCB",
    bankName: "Techcombank",
    accountNumber: "19036854214291",
    accountHolder: "HOANG QUOC THINH",
    accountType: "payment",
    balance: 18420000,
    currency: "VND",
    isPrimary: true,
    status: "active",
    balanceUpdatedAt: "2026-12-27T09:12:00+07:00",
    createdAt: "2026-08-14T10:02:11+07:00",
    updatedAt: "2026-12-27T09:12:00+07:00",
  },
  {
    id: nextId(),
    bankCode: "VCB",
    bankName: "Vietcombank",
    accountNumber: "0071000477735",
    accountHolder: "HOANG QUOC THINH",
    accountType: "payment",
    balance: 6150000,
    currency: "VND",
    isPrimary: false,
    status: "active",
    balanceUpdatedAt: "2026-12-20T20:40:00+07:00",
    createdAt: "2026-08-14T10:05:02+07:00",
    updatedAt: "2026-12-20T20:40:00+07:00",
  },
  {
    id: nextId(),
    bankCode: "MB",
    bankName: "MB Bank",
    accountNumber: "096123400812",
    accountHolder: "HOANG QUOC THINH",
    accountType: "savings",
    balance: 95000000,
    currency: "VND",
    isPrimary: false,
    status: "active",
    balanceUpdatedAt: "2026-12-01T08:00:00+07:00",
    createdAt: "2026-09-02T14:21:40+07:00",
    updatedAt: "2026-12-01T08:00:00+07:00",
  },
];

const send = (res, status, body) => {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(text),
  });
  res.end(text);
};

const TYPES = ["payment", "savings", "credit"];

/** Returns [] when the body is acceptable. Mirrors the spec's error shape. */
function validate(body, { partial }) {
  const errors = [];
  const req = (k) => partial || body[k] !== undefined;
  const has = (k) => body[k] !== undefined;

  if (!req("bankCode")) errors.push({ field: "bankCode", message: "Bắt buộc." });
  if (!req("bankName")) errors.push({ field: "bankName", message: "Bắt buộc." });
  if (!req("accountNumber")) errors.push({ field: "accountNumber", message: "Bắt buộc." });
  if (!req("accountType")) errors.push({ field: "accountType", message: "Bắt buộc." });
  if (!req("balance")) errors.push({ field: "balance", message: "Bắt buộc." });

  if (has("accountNumber") && !/^\d{6,20}$/.test(String(body.accountNumber)))
    errors.push({ field: "accountNumber", message: "Chỉ được chứa 6–20 chữ số." });
  if (has("accountType") && !TYPES.includes(body.accountType))
    errors.push({ field: "accountType", message: "Giá trị không hợp lệ." });
  if (has("balance") && (!Number.isInteger(body.balance) || body.balance < 0))
    errors.push({ field: "balance", message: "Phải là số nguyên không âm." });

  // The spec says these are the server's to set; accepting them from a body
  // would let a client backdate its own balance.
  for (const k of ["id", "currency", "balanceUpdatedAt", "createdAt", "updatedAt"])
    if (has(k)) errors.push({ field: k, message: "Trường này do máy chủ đặt." });

  return errors;
}

/** Rule 2 from the spec: setting a primary clears the previous one. */
function demoteOthers(keepId) {
  for (const a of accounts) if (a.id !== keepId) a.isPrimary = false;
}

const readBody = (req) =>
  new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("bad json"));
      }
    });
  });

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const path = url.pathname;

  if (!path.startsWith(PREFIX)) {
    return send(res, 404, { success: false, message: "Không tìm thấy đường dẫn." });
  }

  const rest = path.slice(PREFIX.length).replace(/^\//, "");
  const id = rest ? decodeURIComponent(rest) : null;

  if (!id && req.method === "GET") {
    return send(res, 200, { success: true, data: { accounts } });
  }

  if (!id && req.method === "POST") {
    let body;
    try {
      body = await readBody(req);
    } catch {
      return send(res, 400, { success: false, message: "Body không phải JSON." });
    }

    const errors = validate(body, { partial: false });
    if (errors.length)
      return send(res, 400, { success: false, message: "Dữ liệu không hợp lệ.", errors });

    // Rule 1: same bank + same number is the same account.
    const clash = accounts.some(
      (a) => a.bankCode === body.bankCode && a.accountNumber === String(body.accountNumber),
    );
    if (clash)
      return send(res, 409, { success: false, message: "Tài khoản này đã tồn tại." });

    const stamp = now();
    const created = {
      id: nextId(),
      bankCode: body.bankCode,
      bankName: body.bankName,
      accountNumber: String(body.accountNumber),
      accountHolder: body.accountHolder ?? null,
      accountType: body.accountType,
      balance: body.balance,
      currency: "VND",
      isPrimary: Boolean(body.isPrimary),
      status: "active",
      // Rule 3: the server's clock, never the body's.
      balanceUpdatedAt: stamp,
      createdAt: stamp,
      updatedAt: stamp,
    };
    accounts.push(created);
    if (created.isPrimary) demoteOthers(created.id);
    return send(res, 201, { success: true, data: created });
  }

  const found = id ? accounts.find((a) => a.id === id) : null;
  if (id && !found)
    return send(res, 404, { success: false, message: "Không tìm thấy tài khoản." });

  if (found && req.method === "PATCH") {
    let body;
    try {
      body = await readBody(req);
    } catch {
      return send(res, 400, { success: false, message: "Body không phải JSON." });
    }

    if (Object.keys(body).length === 0)
      return send(res, 400, {
        success: false,
        message: "Cần ít nhất một trường để cập nhật.",
      });

    const errors = validate(body, { partial: true });
    if (errors.length)
      return send(res, 400, { success: false, message: "Dữ liệu không hợp lệ.", errors });

    if (body.accountNumber !== undefined || body.bankCode !== undefined) {
      const code = body.bankCode ?? found.bankCode;
      const num = String(body.accountNumber ?? found.accountNumber);
      if (accounts.some((a) => a.id !== found.id && a.bankCode === code && a.accountNumber === num))
        return send(res, 409, { success: false, message: "Tài khoản này đã tồn tại." });
    }

    const balanceChanged = body.balance !== undefined && body.balance !== found.balance;
    Object.assign(found, body);
    if (body.accountNumber !== undefined) found.accountNumber = String(body.accountNumber);
    found.updatedAt = now();
    if (balanceChanged) found.balanceUpdatedAt = found.updatedAt;
    if (body.isPrimary === true) demoteOthers(found.id);

    return send(res, 200, { success: true, data: found });
  }

  if (found && req.method === "DELETE") {
    // A soft delete, as the spec requires: the row stays in GET carrying
    // `status: "closed"` and the client is the one that filters it out.
    // This used to splice the row out, which made the reference
    // implementation contradict both the spec beside it and the live
    // service it exists to model.
    if (found.status === "closed")
      return send(res, 404, { success: false, message: "Không tìm thấy tài khoản." });

    const wasPrimary = found.isPrimary;
    found.status = "closed";
    // A closed row that kept the primary flag would hold the slot hostage:
    // rule 2 allows only one, so no surviving account could be promoted.
    found.isPrimary = false;
    found.updatedAt = now();

    // Leaving the set with no primary is allowed, but say so.
    const orphaned = wasPrimary && accounts.some((a) => a.status === "active");
    return send(res, 200, {
      success: true,
      message: orphaned ? "Đã xóa. Chưa có tài khoản mặc định nào." : "Đã xóa.",
    });
  }

  return send(res, 405, { success: false, message: "Phương thức không được hỗ trợ." });
});

server.listen(PORT, () => {
  console.log(`mock bank-accounts upstream on http://localhost:${PORT}${PREFIX}`);
});
