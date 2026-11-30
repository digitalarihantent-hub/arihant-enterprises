import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { Readable } from "node:stream";
import os from "node:os";
import path from "node:path";
import { createErpServer } from "../server.js";
import { backupDatabase } from "../scripts/backup.js";

const setupKey = "test-only-bootstrap-key-which-is-long-enough";

async function startServer(dbPath) {
  const server = createErpServer({ dbPath, setupKey, allowedHosts: "erp.test" });
  return {
    server,
    origin: "http://erp.test",
    close: () => server.emit("close")
  };
}

function requestHeaders(origin, cookie, extra = {}) {
  return {
    ...(origin ? { origin } : {}),
    ...(cookie ? { cookie } : {}),
    ...extra
  };
}

function call(app, route, { method = "GET", headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const responseHeaders = new Map();
    let responseBody = "";
    const response = {
      status: 0,
      writeHead(status, values) {
        this.status = status;
        Object.entries(values).forEach(([name, value]) => responseHeaders.set(name.toLowerCase(), value));
      },
      setHeader(name, value) {
        responseHeaders.set(name.toLowerCase(), value);
      },
      end(value = "") {
        responseBody = String(value);
        resolve({
          status: this.status,
          headers: {
            getSetCookie: () => {
              const value = responseHeaders.get("set-cookie");
              return value === undefined ? [] : Array.isArray(value) ? value : [value];
            }
          },
          json: async () => JSON.parse(responseBody)
        });
      }
    };
    const requestBody = body === undefined ? [] : [Buffer.from(JSON.stringify(body))];
    const request = Readable.from(requestBody);
    request.method = method;
    request.url = route;
    request.headers = { host: "erp.test", ...headers };
    request.socket = { remoteAddress: "127.0.0.1", encrypted: false };
    request.on("error", reject);
    app.server.emit("request", request, response);
  });
}

async function post(app, route, body, cookie) {
  return call(app, route, {
    method: "POST",
    headers: requestHeaders(app.origin, cookie, { "content-type": "application/json" }),
    body
  });
}

function sessionCookie(response) {
  const value = response.headers.getSetCookie().find((header) => header.startsWith("arihant_session="));
  return value.split(";")[0];
}

test("ERP auth, role checks and costing persist in SQLite across server restart", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "arihant-erp-"));
  const dbPath = path.join(directory, "erp.sqlite");
  let app = await startServer(dbPath);
  t.after(async () => {
    if (app) await app.close();
    await rm(directory, { recursive: true, force: true });
  });

  let response = await call(app, "/api/auth/status");
  assert.deepEqual(await response.json(), { setupRequired: true });

  response = await post(app, "/api/auth/setup", {
    setupKey: "wrong-key", name: "Owner", login: "owner", password: "a-secure-password"
  });
  assert.equal(response.status, 403);

  response = await post(app, "/api/auth/setup", {
    setupKey, name: "Owner", login: "owner", password: "a-secure-password"
  });
  assert.equal(response.status, 201);
  let adminCookie = sessionCookie(response);
  const adminUser = (await response.json()).user;
  assert.equal(adminUser.role, "admin");

  response = await call(app, `/api/users/${adminUser.id}`, {
    method: "PUT",
    headers: requestHeaders(app.origin, adminCookie, { "content-type": "application/json" }),
    body: {
      name: "Owner", login: "owner", password: "",
      role: "admin", status: "Inactive"
    }
  });
  assert.equal(response.status, 409);

  response = await call(app, "/api/auth/me", { headers: requestHeaders(null, adminCookie) });
  assert.equal((await response.json()).user.login, "owner");

  response = await post(app, "/api/parties", {
    code: "P-001", name: "Sample Customer", type: "Customer", phone: "", gstin: ""
  }, adminCookie);
  assert.equal(response.status, 201);
  const party = (await response.json()).item;

  response = await call(app, `/api/parties/${party.id}`, {
    method: "PUT",
    headers: requestHeaders(app.origin, adminCookie, { "content-type": "application/json" }),
    body: { code: "P-001", name: "Updated Customer", type: "Customer", phone: "123", gstin: "" }
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).item.name, "Updated Customer");

  response = await post(app, "/api/parties", {
    code: "p-001", name: "Duplicate", type: "Customer"
  }, adminCookie);
  assert.equal(response.status, 409);

  response = await post(app, "/api/qualities", {
    code: "Q-001", name: "Polyester 180", fabric: "Polyester", gsm: "180", width: "1.5"
  }, adminCookie);
  assert.equal(response.status, 201);
  let quality = (await response.json()).item;
  response = await call(app, `/api/qualities/${quality.id}`, {
    method: "PUT",
    headers: requestHeaders(app.origin, adminCookie, { "content-type": "application/json" }),
    body: { code: "Q-001", name: "Polyester 190", fabric: "Polyester", gsm: "190", width: "1.5" }
  });
  assert.equal(response.status, 200);
  quality = (await response.json()).item;

  response = await post(app, "/api/cost-entries", {
    date: "2026-11-29",
    partyId: party.id,
    design: "12603",
    qualityId: quality.id,
    printedMeters: 50,
    paperQty: 100,
    paperRate: 2,
    cml: 100, crate: 500,
    mml: 100, mrate: 500,
    yml: 100, yrate: 500,
    kml: 100, krate: 500,
    duration: 2,
    powerKwh: 5,
    powerRate: 10,
    directCost: 0,
    costPerMeter: 0
  }, adminCookie);
  assert.equal(response.status, 201);
  const costEntry = (await response.json()).item;
  assert.equal(costEntry.paperCost, 200);
  assert.equal(costEntry.inkCost, 200);
  assert.equal(costEntry.powerCost, 50);
  assert.equal(costEntry.directCost, 450);
  assert.equal(costEntry.costPerMeter, 9);
  response = await post(app, "/api/cost-entries", {
    date: "2026-11-29", partyId: party.id, design: "invalid", printedMeters: 3, paperRate: -1
  }, adminCookie);
  assert.equal(response.status, 400);
  response = await post(app, "/api/cost-entries", {
    date: "2026-11-29", partyId: party.id, design: "overflow", printedMeters: 0.000001,
    paperQty: "1e308", paperRate: 1
  }, adminCookie);
  assert.equal(response.status, 400);

  response = await post(app, "/api/users", {
    name: "Production Operator",
    login: "operator",
    password: "another-secure-password",
    role: "production",
    status: "Active"
  }, adminCookie);
  assert.equal(response.status, 201);
  const operatorId = (await response.json()).user.id;
  response = await call(app, `/api/users/${operatorId}`, {
    method: "PUT",
    headers: requestHeaders(app.origin, adminCookie, { "content-type": "application/json" }),
    body: {
      name: "Production Operator Updated", login: "operator",
      password: "", role: "production", status: "Active"
    }
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).user.name, "Production Operator Updated");

  response = await post(app, "/api/auth/login", {
    login: "operator", password: "another-secure-password"
  });
  assert.equal(response.status, 200);
  let operatorCookie = sessionCookie(response);
  response = await call(app, "/api/users", { headers: requestHeaders(null, operatorCookie) });
  assert.equal(response.status, 403);

  response = await post(app, "/api/auth/login", {
    login: "operator", password: "another-secure-password"
  }, null);
  operatorCookie = sessionCookie(response);
  response = await post(app, "/api/cost-entries", {
    date: "2026-11-29", partyId: party.id, design: "denied", printedMeters: 1
  }, operatorCookie);
  assert.equal(response.status, 201);

  response = await post(app, "/api/auth/logout", {}, operatorCookie);
  assert.equal(response.status, 200);
  response = await call(app, "/api/auth/me", { headers: requestHeaders(null, operatorCookie) });
  assert.equal(response.status, 401);

  await app.close();
  app = null;
  const serverAfterKeyRemoval = createErpServer({ dbPath, setupKey: "", allowedHosts: "erp.test" });
  app = {
    server: serverAfterKeyRemoval,
    origin: "http://erp.test",
    close: () => serverAfterKeyRemoval.emit("close")
  };
  response = await post(app, "/api/auth/login", {
    login: "owner", password: "a-secure-password"
  });
  assert.equal(response.status, 200);
  adminCookie = sessionCookie(response);
  response = await call(app, "/api/cost-entries", { headers: requestHeaders(null, adminCookie) });
  assert.equal(response.status, 200);
  const items = (await response.json()).items;
  assert.equal(items.length, 2);
  const savedPrint = items.find((item) => item.design === "12603");
  assert.ok(savedPrint);
  assert.equal(savedPrint.party, "Updated Customer");
});

test("ERP rejects cross-origin mutations", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "arihant-erp-"));
  const app = await startServer(path.join(directory, "erp.sqlite"));
  t.after(async () => {
    await app.close();
    await rm(directory, { recursive: true, force: true });
  });
  let response = await post(app, "/api/auth/setup", {
    setupKey, name: "Owner", login: "owner", password: "a-secure-password"
  });
  const cookie = sessionCookie(response);
  response = await call(app, "/api/parties", {
    method: "POST",
    headers: requestHeaders("https://attacker.example", cookie, { "content-type": "application/json" }),
    body: { code: "X", name: "Injected", type: "Customer" }
  });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, "Cross-origin request rejected.");

  response = await call(app, "/api/parties", {
    method: "POST",
    headers: requestHeaders(null, cookie, { "content-type": "application/json" }),
    body: { code: "X", name: "Injected", type: "Customer" }
  });
  assert.equal(response.status, 403);
});

test("manual backup captures live WAL data and passes SQLite integrity check", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "arihant-erp-backup-"));
  const sourcePath = path.join(directory, "source.sqlite");
  const backupDir = path.join(directory, "backups");
  const db = new DatabaseSync(sourcePath);
  t.after(async () => {
    db.close();
    await rm(directory, { recursive: true, force: true });
  });
  db.exec("PRAGMA journal_mode = WAL; CREATE TABLE records (value TEXT NOT NULL); INSERT INTO records VALUES ('saved');");

  const destination = await backupDatabase({ sourcePath, backupDir });
  const restored = new DatabaseSync(destination, { readOnly: true });
  try {
    assert.equal(restored.prepare("SELECT value FROM records").get().value, "saved");
    assert.equal(restored.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
  } finally {
    restored.close();
  }
  assert.deepEqual(await readdir(backupDir), [path.basename(destination)]);
});
