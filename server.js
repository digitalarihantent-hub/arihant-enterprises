import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { createServer as createHttpServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFile, readFileSync, mkdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scrypt = promisify(scryptCallback);
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 1024 * 1024;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 8;
const ROLES = new Set(["admin", "production", "accounts", "sales", "viewer"]);
const PARTY_TYPES = new Set(["Customer", "Supplier", "Jobber"]);
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".vcf": "text/vcard; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8"
};
const PUBLIC_FILES = new Set([
  "index.html", "connect.html", "polyester-fabric.html", "grey-fabric-yarn.html",
  "digital-sublimation-printing.html", "fabric-dyeing-printing.html",
  "custom-textile-development.html", "sportswear-activewear-fabric.html",
  "erp.html", "erp.css", "erp.js", "sw.js", "manifest.webmanifest",
  "style.css", "service-pages.css", "logo.jpeg", "favicon.png",
  "arihant-profile-qr.png", "arihant-enterprises-logo-transparent.png",
  "contact.vcf", "robots.txt", "sitemap.xml"
]);

function json(response, status, body, extraHeaders = {}) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    ...extraHeaders
  });
  response.end(JSON.stringify(body));
}

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function cleanText(value, field, max = 200, required = true) {
  const text = typeof value === "string" ? value.trim() : "";
  if (required && !text) throw fail(400, `${field} is required.`);
  if (text.length > max) throw fail(400, `${field} is too long.`);
  return text;
}

function numeric(value, field, { required = false, min = 0 } = {}) {
  if (value === undefined || value === null || value === "") {
    if (required) throw fail(400, `${field} is required.`);
    return 0;
  }
  const result = Number(value);
  if (!Number.isFinite(result) || result < min) throw fail(400, `${field} must be a valid number of at least ${min}.`);
  return result;
}

function validDate(value) {
  const date = cleanText(value, "Date", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(`${date}T00:00:00.000Z`).toISOString().slice(0, 10) !== date) {
    throw fail(400, "Date must be a valid YYYY-MM-DD date.");
  }
  return date;
}

function id() {
  return randomBytes(16).toString("hex");
}

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function safeUser(row) {
  return { id: row.id, name: row.name, login: row.login, role: row.role, active: Boolean(row.active) };
}

function parseCookies(request) {
  const cookies = new Map();
  for (const pair of (request.headers.cookie || "").split(";")) {
    const separator = pair.indexOf("=");
    if (separator > 0) cookies.set(pair.slice(0, separator).trim(), pair.slice(separator + 1).trim());
  }
  return cookies;
}

async function readBody(request) {
  let length = 0;
  const chunks = [];
  for await (const chunk of request) {
    length += chunk.length;
    if (length > MAX_BODY_BYTES) throw fail(413, "Request body is too large.");
    chunks.push(chunk);
  }
  if (!length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw fail(400, "Request body must be valid JSON.");
  }
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return `${salt.toString("base64url")}:${derived.toString("base64url")}`;
}

async function verifyPassword(password, encoded) {
  const [saltText, hashText] = encoded.split(":");
  if (!saltText || !hashText) return false;
  const salt = Buffer.from(saltText, "base64url");
  const expected = Buffer.from(hashText, "base64url");
  const actual = await scrypt(password, salt, expected.length, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function sessionCookie(token, secure, maxAge = SESSION_TTL_MS / 1000) {
  return `arihant_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

function validateOrigin(request, expectedOrigin) {
  const origin = request.headers.origin;
  if (!origin) throw fail(403, "Browser origin header is required.");
  if (origin !== expectedOrigin) throw fail(403, "Cross-origin request rejected.");
}

function requireRole(user, roles) {
  if (!user) throw fail(401, "Please sign in.");
  if (!roles.includes(user.role)) throw fail(403, "Your role cannot access this operation.");
}

function finiteOrNull(value, field) {
  if (value === undefined || value === null || value === "") return null;
  return numeric(value, field);
}

function initializeDatabase(db) {
  db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
  let version = db.prepare("PRAGMA user_version").get().user_version;
  const migrationNames = ["initial", "user-audit", "record-audit"];
  for (let nextVersion = version + 1; nextVersion <= migrationNames.length; nextVersion += 1) {
    const migration = path.join(ROOT, "migrations", `${String(nextVersion).padStart(3, "0")}-${migrationNames[nextVersion - 1]}.sql`);
    const sql = readFileSync(migration, "utf8");
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(sql);
      db.exec("COMMIT");
      version = nextVersion;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
}

function statement(db, sql, params = []) {
  return db.prepare(sql).all(...params);
}

function mapParty(row) {
  return { id: row.id, code: row.code, name: row.name, type: row.type, phone: row.phone, gstin: row.gstin };
}

function mapQuality(row) {
  return { id: row.id, code: row.code, name: row.name, fabric: row.fabric, gsm: row.gsm, width: row.width };
}

function mapCost(row) {
  return {
    id: row.id,
    date: row.entry_date,
    partyId: row.party_id,
    party: row.party_name,
    design: row.design,
    qualityId: row.quality_id,
    quality: row.quality_code,
    printedMeters: row.printed_meters,
    paperQty: row.paper_qty,
    paperRate: row.paper_rate,
    cml: row.c_ml,
    crate: row.c_rate,
    mml: row.m_ml,
    mrate: row.m_rate,
    yml: row.y_ml,
    yrate: row.y_rate,
    kml: row.k_ml,
    krate: row.k_rate,
    fusingSpeed: row.fusing_speed,
    duration: row.duration_hours,
    powerKwh: row.power_kwh,
    powerRate: row.power_rate,
    fusingParams: row.fusing_params,
    paperCost: row.paper_cost,
    inkCost: row.ink_cost,
    powerCost: row.power_cost,
    directCost: row.direct_cost,
    costPerMeter: row.cost_per_meter
  };
}

export function createErpServer({
  dbPath = process.env.ERP_DB_PATH || path.join(ROOT, "data", "arihant-erp.sqlite"),
  setupKey = process.env.ERP_SETUP_KEY || "",
  secureCookies = process.env.NODE_ENV === "production",
  publicOrigin = process.env.ERP_PUBLIC_ORIGIN || "",
  allowedHosts = process.env.ERP_ALLOWED_HOSTS || "",
  publicDir = ROOT
} = {}) {
  const resolvedDbPath = path.resolve(dbPath);
  mkdirSync(path.dirname(resolvedDbPath), { recursive: true });
  const db = new DatabaseSync(resolvedDbPath);
  initializeDatabase(db);
  const setupRequired = db.prepare("SELECT COUNT(*) AS count FROM users").get().count === 0;
  if (setupRequired && (!setupKey || setupKey.length < 24)) {
    db.close();
    throw new Error("ERP_SETUP_KEY must be configured with at least 24 characters for first-time setup.");
  }
  if (secureCookies && (!publicOrigin.startsWith("https://") || !allowedHosts.trim())) {
    db.close();
    throw new Error("Production requires ERP_PUBLIC_ORIGIN=https://... and ERP_ALLOWED_HOSTS before startup.");
  }
  const loginAttempts = new Map();
  const resolvedPublicDir = realpathSync(publicDir);
  const hostAllowList = new Set([
    "localhost", "127.0.0.1", "[::1]",
    ...allowedHosts.split(",").map((host) => host.trim().toLowerCase()).filter(Boolean)
  ]);

  function getCurrentUser(request) {
    const token = parseCookies(request).get("arihant_session");
    if (!token) return null;
    const now = Date.now();
    const row = db.prepare(`
      SELECT users.id, users.name, users.login, users.role, users.active
      FROM sessions JOIN users ON users.id = sessions.user_id
      WHERE sessions.token_hash = ? AND sessions.expires_at > ? AND users.active = 1
    `).get(hashToken(token), now);
    return row ? safeUser(row) : null;
  }

  async function createSession(response, userId) {
    const token = randomBytes(32).toString("base64url");
    const now = Date.now();
    const expiresAt = now + SESSION_TTL_MS;
    db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
    db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
      .run(hashToken(token), userId, expiresAt);
    response.setHeader("set-cookie", sessionCookie(token, secureCookies));
  }

  async function serveStatic(request, response, pathname) {
    let decoded;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      throw fail(400, "Invalid URL path.");
    }
    const relative = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
    if (!PUBLIC_FILES.has(relative)) throw fail(404, "Not found.");
    const file = path.resolve(publicDir, relative);
    const rootPrefix = `${resolvedPublicDir}${path.sep}`;
    if (!file.startsWith(rootPrefix)) throw fail(404, "Not found.");
    let data;
    try {
      const actualPath = realpathSync(file);
      if (!actualPath.startsWith(rootPrefix)) throw fail(404, "Not found.");
      data = await readFile(file);
    } catch {
      throw fail(404, "Not found.");
    }
    const extension = path.extname(file).toLowerCase();
    response.writeHead(200, {
      "content-type": MIME_TYPES[extension] || "application/octet-stream",
      "content-length": data.length,
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      "cache-control": extension === ".html" ? "no-cache" : "public, max-age=300"
    });
    response.end(data);
  }

  async function handle(request, response) {
    const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
    const method = request.method || "GET";
    try {
      if (url.pathname.startsWith("/api/")) {
        const requestHost = (request.headers.host || "").toLowerCase();
        const hostname = new URL(`http://${requestHost}`).hostname;
        if (!hostAllowList.has(hostname)) throw fail(403, "This host is not configured for ERP access.");
        if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
          validateOrigin(request, publicOrigin || `${request.socket.encrypted ? "https" : "http"}://${request.headers.host}`);
        }
      }
      if (url.pathname === "/api/health" && method === "GET") {
        return json(response, 200, { status: "ok" });
      }

      if (url.pathname === "/api/auth/status" && method === "GET") {
        const adminCount = db.prepare("SELECT COUNT(*) AS count FROM users").get().count;
        return json(response, 200, { setupRequired: adminCount === 0 });
      }

      if (url.pathname === "/api/auth/setup" && method === "POST") {
        const body = await readBody(request);
        const suppliedKey = cleanText(body.setupKey, "Setup key", 256);
        const left = Buffer.from(suppliedKey);
        const right = Buffer.from(setupKey);
        if (left.length !== right.length || !timingSafeEqual(left, right)) throw fail(403, "Setup key is incorrect.");
        const name = cleanText(body.name, "Name", 120);
        const login = cleanText(body.login, "Login", 80).toLowerCase();
        const password = cleanText(body.password, "Password", 200);
        if (!/^[a-z0-9._-]{3,80}$/.test(login)) throw fail(400, "Login must be 3-80 letters, numbers, dots, underscores or hyphens.");
        if (password.length < 12) throw fail(400, "Password must be at least 12 characters.");
        const passwordHash = await hashPassword(password);
        const userId = id();
        db.exec("BEGIN IMMEDIATE");
        try {
          if (db.prepare("SELECT COUNT(*) AS count FROM users").get().count !== 0) {
            throw fail(409, "Initial setup has already been completed.");
          }
          db.prepare("INSERT INTO users (id, name, login, password_hash, role, updated_at, created_by, updated_by) VALUES (?, ?, ?, ?, 'admin', CURRENT_TIMESTAMP, ?, ?)")
            .run(userId, name, login, passwordHash, userId, userId);
          db.exec("COMMIT");
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
        await createSession(response, userId);
        return json(response, 201, { user: safeUser(db.prepare("SELECT * FROM users WHERE id = ?").get(userId)) });
      }

      if (url.pathname === "/api/auth/login" && method === "POST") {
        const ip = request.socket.remoteAddress || "unknown";
        const now = Date.now();
        if (loginAttempts.size > 5000) {
          for (const [address, entry] of loginAttempts) {
            if (entry.until <= now) loginAttempts.delete(address);
          }
        }
        if (loginAttempts.size > 10000) throw fail(429, "Sign-in is temporarily unavailable. Try again shortly.");
        const attempt = loginAttempts.get(ip);
        if (attempt && attempt.until > now && attempt.count >= LOGIN_MAX_ATTEMPTS) {
          throw fail(429, "Too many sign-in attempts. Try again in 15 minutes.");
        }
        const body = await readBody(request);
        const login = cleanText(body.login, "Login", 80).toLowerCase();
        const password = cleanText(body.password, "Password", 200);
        const current = attempt && attempt.until > now ? attempt : { count: 0, until: now + LOGIN_WINDOW_MS };
        current.count += 1;
        loginAttempts.set(ip, current);
        const row = db.prepare("SELECT * FROM users WHERE login = ? AND active = 1").get(login);
        const matches = row
          ? await verifyPassword(password, row.password_hash)
          : (await scrypt(password, Buffer.alloc(16), 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }), false);
        if (!matches) {
          throw fail(401, "Login or password is incorrect.");
        }
        loginAttempts.delete(ip);
        await createSession(response, row.id);
        return json(response, 200, { user: safeUser(row) });
      }

      if (url.pathname === "/api/auth/logout" && method === "POST") {
        const token = parseCookies(request).get("arihant_session");
        if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
        response.setHeader("set-cookie", sessionCookie("", secureCookies, 0));
        return json(response, 200, { ok: true });
      }

      const user = getCurrentUser(request);
      if (url.pathname === "/api/auth/me" && method === "GET") {
        requireRole(user, [...ROLES]);
        return json(response, 200, { user });
      }

      if (url.pathname === "/api/users" && method === "GET") {
        requireRole(user, ["admin"]);
        const rows = statement(db, "SELECT id, name, login, role, active, created_at FROM users ORDER BY name");
        return json(response, 200, { items: rows.map((row) => ({ ...safeUser(row), createdAt: row.created_at })) });
      }

      if (url.pathname === "/api/users" && method === "POST") {
        requireRole(user, ["admin"]);
        const body = await readBody(request);
        const name = cleanText(body.name, "Name", 120);
        const login = cleanText(body.login, "Login", 80).toLowerCase();
        const password = cleanText(body.password, "Password", 200);
        const role = cleanText(body.role, "Role", 32);
        if (!ROLES.has(role)) throw fail(400, "Role is invalid.");
        if (!/^[a-z0-9._-]{3,80}$/.test(login)) throw fail(400, "Login must be 3-80 letters, numbers, dots, underscores or hyphens.");
        if (password.length < 12) throw fail(400, "Password must be at least 12 characters.");
        const userId = id();
        db.prepare("INSERT INTO users (id, name, login, password_hash, role, active, updated_at, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?, ?)")
          .run(userId, name, login, await hashPassword(password), role, body.status === "Inactive" ? 0 : 1, user.id, user.id);
        return json(response, 201, { user: safeUser(db.prepare("SELECT * FROM users WHERE id = ?").get(userId)) });
      }
      const userMatch = url.pathname.match(/^\/api\/users\/([a-f0-9]{32})$/);
      if (userMatch && method === "PUT") {
        requireRole(user, ["admin"]);
        const target = db.prepare("SELECT * FROM users WHERE id = ?").get(userMatch[1]);
        if (!target) throw fail(404, "User not found.");
        const body = await readBody(request);
        const name = cleanText(body.name, "Name", 120);
        const login = cleanText(body.login, "Login", 80).toLowerCase();
        const password = cleanText(body.password, "Password", 200, false);
        const role = cleanText(body.role, "Role", 32);
        const active = body.status === "Inactive" ? 0 : 1;
        if (!ROLES.has(role)) throw fail(400, "Role is invalid.");
        if (!/^[a-z0-9._-]{3,80}$/.test(login)) throw fail(400, "Login must be 3-80 letters, numbers, dots, underscores or hyphens.");
        if (password && password.length < 12) throw fail(400, "Password must be at least 12 characters.");
        if (target.role === "admin" && target.active && (role !== "admin" || !active)) {
          const otherAdmins = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND active = 1 AND id <> ?").get(target.id).count;
          if (otherAdmins === 0) throw fail(409, "At least one active administrator must remain.");
        }
        if (password) {
          db.prepare("UPDATE users SET name = ?, login = ?, password_hash = ?, role = ?, active = ?, updated_at = CURRENT_TIMESTAMP, updated_by = ? WHERE id = ?")
            .run(name, login, await hashPassword(password), role, active, user.id, target.id);
        } else {
          db.prepare("UPDATE users SET name = ?, login = ?, role = ?, active = ?, updated_at = CURRENT_TIMESTAMP, updated_by = ? WHERE id = ?")
            .run(name, login, role, active, user.id, target.id);
        }
        db.prepare("DELETE FROM sessions WHERE user_id = ?").run(target.id);
        return json(response, 200, { user: safeUser(db.prepare("SELECT * FROM users WHERE id = ?").get(target.id)) });
      }

      if (url.pathname === "/api/parties" && method === "GET") {
        requireRole(user, ["admin", "production", "accounts", "sales", "viewer"]);
        const items = statement(db, "SELECT * FROM parties ORDER BY name").map(mapParty);
        return json(response, 200, { items });
      }
      if (url.pathname === "/api/parties" && method === "POST") {
        requireRole(user, ["admin", "sales"]);
        const body = await readBody(request);
        const party = {
          id: id(), code: cleanText(body.code, "Party code", 50),
          name: cleanText(body.name, "Party name", 160),
          type: cleanText(body.type, "Party type", 20),
          phone: cleanText(body.phone, "Phone", 40, false),
          gstin: cleanText(body.gstin, "GSTIN", 20, false)
        };
        if (!PARTY_TYPES.has(party.type)) throw fail(400, "Party type is invalid.");
        db.prepare("INSERT INTO parties (id, code, name, type, phone, gstin, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
          .run(party.id, party.code, party.name, party.type, party.phone, party.gstin, user.id, user.id);
        return json(response, 201, { item: party });
      }
      const partyMatch = url.pathname.match(/^\/api\/parties\/([a-f0-9]{32})$/);
      if (partyMatch && method === "PUT") {
        requireRole(user, ["admin", "sales"]);
        const body = await readBody(request);
        const party = {
          id: partyMatch[1], code: cleanText(body.code, "Party code", 50),
          name: cleanText(body.name, "Party name", 160),
          type: cleanText(body.type, "Party type", 20),
          phone: cleanText(body.phone, "Phone", 40, false),
          gstin: cleanText(body.gstin, "GSTIN", 20, false)
        };
        if (!PARTY_TYPES.has(party.type)) throw fail(400, "Party type is invalid.");
        const result = db.prepare(`
          UPDATE parties SET code = ?, name = ?, type = ?, phone = ?, gstin = ?, updated_at = CURRENT_TIMESTAMP, updated_by = ?
          WHERE id = ?
        `).run(party.code, party.name, party.type, party.phone, party.gstin, user.id, party.id);
        if (result.changes === 0) throw fail(404, "Party not found.");
        return json(response, 200, { item: party });
      }

      if (url.pathname === "/api/qualities" && method === "GET") {
        requireRole(user, ["admin", "production", "accounts", "sales", "viewer"]);
        const items = statement(db, "SELECT * FROM qualities ORDER BY name").map(mapQuality);
        return json(response, 200, { items });
      }
      if (url.pathname === "/api/qualities" && method === "POST") {
        requireRole(user, ["admin", "production"]);
        const body = await readBody(request);
        const quality = {
          id: id(), code: cleanText(body.code, "Quality code", 50),
          name: cleanText(body.name, "Quality name", 160),
          fabric: cleanText(body.fabric, "Fabric", 120),
          gsm: finiteOrNull(body.gsm, "GSM"),
          width: finiteOrNull(body.width, "Width")
        };
        db.prepare("INSERT INTO qualities (id, code, name, fabric, gsm, width, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
          .run(quality.id, quality.code, quality.name, quality.fabric, quality.gsm, quality.width, user.id, user.id);
        return json(response, 201, { item: quality });
      }
      const qualityMatch = url.pathname.match(/^\/api\/qualities\/([a-f0-9]{32})$/);
      if (qualityMatch && method === "PUT") {
        requireRole(user, ["admin", "production"]);
        const body = await readBody(request);
        const quality = {
          id: qualityMatch[1], code: cleanText(body.code, "Quality code", 50),
          name: cleanText(body.name, "Quality name", 160),
          fabric: cleanText(body.fabric, "Fabric", 120),
          gsm: finiteOrNull(body.gsm, "GSM"),
          width: finiteOrNull(body.width, "Width")
        };
        const result = db.prepare(`
          UPDATE qualities SET code = ?, name = ?, fabric = ?, gsm = ?, width = ?, updated_at = CURRENT_TIMESTAMP, updated_by = ?
          WHERE id = ?
        `).run(quality.code, quality.name, quality.fabric, quality.gsm, quality.width, user.id, quality.id);
        if (result.changes === 0) throw fail(404, "Quality not found.");
        return json(response, 200, { item: quality });
      }

      if (url.pathname === "/api/cost-entries" && method === "GET") {
        requireRole(user, ["admin", "production", "accounts", "viewer"]);
        const rows = statement(db, `
          SELECT cost_entries.*, parties.name AS party_name, qualities.code AS quality_code
          FROM cost_entries JOIN parties ON parties.id = cost_entries.party_id
          LEFT JOIN qualities ON qualities.id = cost_entries.quality_id
          ORDER BY entry_date DESC, created_at DESC LIMIT 10000
        `);
        return json(response, 200, { items: rows.map(mapCost) });
      }
      if (url.pathname === "/api/cost-entries" && method === "POST") {
        requireRole(user, ["admin", "production"]);
        const body = await readBody(request);
        const partyId = cleanText(body.partyId, "Party", 64);
        const party = db.prepare("SELECT id FROM parties WHERE id = ?").get(partyId);
        if (!party) throw fail(400, "Selected party does not exist.");
        const qualityId = cleanText(body.qualityId, "Quality", 64, false) || null;
        if (qualityId && !db.prepare("SELECT id FROM qualities WHERE id = ?").get(qualityId)) {
          throw fail(400, "Selected quality does not exist.");
        }
        const printedMeters = numeric(body.printedMeters, "Printed meters", { required: true, min: 0.000001 });
        const paperQty = numeric(body.paperQty, "Paper quantity");
        const paperRate = numeric(body.paperRate, "Paper rate");
        const cMl = numeric(body.cml, "C ink");
        const cRate = numeric(body.crate, "C rate");
        const mMl = numeric(body.mml, "M ink");
        const mRate = numeric(body.mrate, "M rate");
        const yMl = numeric(body.yml, "Y ink");
        const yRate = numeric(body.yrate, "Y rate");
        const kMl = numeric(body.kml, "K ink");
        const kRate = numeric(body.krate, "K rate");
        const duration = numeric(body.duration, "Duration");
        const powerKwh = numeric(body.powerKwh, "Power used");
        const powerRate = numeric(body.powerRate, "Power rate");
        const paperCost = paperQty * paperRate;
        const inkCost = (cMl * cRate + mMl * mRate + yMl * yRate + kMl * kRate) / 1000;
        const powerCost = powerKwh * powerRate;
        const directCost = paperCost + inkCost + powerCost;
        const costPerMeter = directCost / printedMeters;
        if (![paperCost, inkCost, powerCost, directCost, costPerMeter].every(Number.isFinite)) {
          throw fail(400, "Cost values exceed the supported numeric range.");
        }
        const entryId = id();
        db.prepare(`
          INSERT INTO cost_entries (
            id, entry_date, party_id, design, quality_id, printed_meters,
            paper_qty, paper_rate, c_ml, c_rate, m_ml, m_rate, y_ml, y_rate, k_ml, k_rate,
            fusing_speed, duration_hours, power_kwh, power_rate, fusing_params,
            paper_cost, ink_cost, power_cost, direct_cost, cost_per_meter, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          entryId, validDate(body.date), partyId, cleanText(body.design, "Design", 100), qualityId,
          printedMeters, paperQty, paperRate, cMl, cRate, mMl, mRate, yMl, yRate, kMl, kRate,
          cleanText(body.fusingSpeed, "Fusing speed", 160, false), duration, powerKwh, powerRate,
          cleanText(body.fusingParams, "Fusing parameters", 500, false),
          paperCost, inkCost, powerCost, directCost, costPerMeter, user.id
        );
        const row = db.prepare(`
          SELECT cost_entries.*, parties.name AS party_name, qualities.code AS quality_code
          FROM cost_entries JOIN parties ON parties.id = cost_entries.party_id
          LEFT JOIN qualities ON qualities.id = cost_entries.quality_id
          WHERE cost_entries.id = ?
        `).get(entryId);
        return json(response, 201, { item: mapCost(row) });
      }

      if (url.pathname.startsWith("/api/")) throw fail(404, "API route not found.");
      if (!["GET", "HEAD"].includes(method)) throw fail(405, "Method not allowed.");
      return serveStatic(request, response, url.pathname);
    } catch (error) {
      if (error.code === "ERR_SQLITE_ERROR" && error.errcode === 2067) {
        return json(response, 409, { error: "That code or login already exists." });
      }
      if (error.code === "ERR_SQLITE_ERROR" && error.errcode === 787) {
        return json(response, 409, { error: "This record is referenced by other ERP records." });
      }
      return json(response, error.status || 500, { error: error.status ? error.message : "Internal server error." });
    }
  }

  const server = createHttpServer((request, response) => {
    handle(request, response);
  });
  server.on("close", () => db.close());
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4175);
  const server = createErpServer();
  server.listen(port, process.env.HOST || "127.0.0.1", () => {
    console.log(`Arihant ERP listening on http://${process.env.HOST || "127.0.0.1"}:${port}`);
    console.log("For other devices, configure a secure HTTPS reverse proxy before exposing this server.");
  });
  const stop = () => server.close(() => process.exit(0));
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}
