"use strict";

const admin = require("firebase-admin");
const { createHash, randomBytes } = require("node:crypto");

const DATABASE_URL = process.env.FIREBASE_DATABASE_URL;
const SERVICE_ACCOUNT_JSON = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const CODE_TTL_MS = 5 * 60 * 1000;
const TOKEN_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT = 12;
const COURSE_IDS = new Set([
  "canva", "canva-parte-2", "gmail", "gmail-parte-2", "gmail-parte-3",
  "google-forms", "google-docs", "google-docs-parte-2", "google-docs-parte-3",
  "google-meet", "classroom", "google-drive", "chatgpt-resumir-documento"
]);

function database() {
  if (!DATABASE_URL || !SERVICE_ACCOUNT_JSON) throw new Error("Firebase no está configurado.");
  let credentials;
  try { credentials = JSON.parse(SERVICE_ACCOUNT_JSON); }
  catch (_) { throw new Error("Las credenciales de Firebase no son válidas."); }
  const app = admin.apps.length ? admin.app() : admin.initializeApp({
    credential: admin.credential.cert(credentials),
    databaseURL: DATABASE_URL
  });
  return admin.database(app);
}
function hash(value) { return createHash("sha256").update(value).digest("hex"); }
function validUsername(value) { return typeof value === "string" && /^[a-z0-9_]{3,20}$/.test(value); }
function chileDate() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const out = {}; parts.forEach(p => { out[p.type] = p.value; });
  return out.year + "-" + out.month + "-" + out.day;
}
function send(res, status, body, sessionId) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (sessionId) res.setHeader("Mcp-Session-Id", sessionId);
  return res.send(JSON.stringify(body));
}
function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id === undefined ? null : id, error: { code, message } };
}
function toolResult(text, structuredContent) {
  return { content: [{ type: "text", text: typeof text === "string" ? text : JSON.stringify(text) }], structuredContent };
}
async function allowAttempt(db, req) {
  const raw = req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "unknown";
  const ip = (Array.isArray(raw) ? raw[0] : String(raw).split(",")[0].trim()).slice(0, 100) || "unknown";
  const ref = db.ref("chatgpt_dashboard/exchange_rate").child(hash(ip));
  const now = Date.now();
  const result = await ref.transaction(current => {
    if (!current || now - Number(current.windowStart) >= RATE_WINDOW_MS) return { windowStart: now, count: 1 };
    const count = Number(current.count) || 0;
    if (count >= RATE_LIMIT) return;
    return { windowStart: Number(current.windowStart), count: count + 1 };
  });
  return result.committed;
}
async function revokeSession(db, session) {
  if (session && session.tokenHash) {
    const tokenRef = db.ref("chatgpt_dashboard/tokens").child(session.tokenHash);
    const token = (await tokenRef.get()).val();
    if (token && !token.revokedAt) await tokenRef.child("revokedAt").set(new Date().toISOString());
    if (token && validUsername(token.username)) {
      await db.ref("chatgpt_dashboard/users").child(token.username).child(session.tokenHash).remove();
    }
  }
}
async function connect(db, code, sessionRef, req) {
  if (typeof code !== "string" || !/^[a-f0-9]{16}$/i.test(code.trim())) throw new Error("Introduce el código de 16 caracteres que generaste en TECNOVARA.");
  if (!await allowAttempt(db, req)) throw new Error("Demasiados intentos. Espera un minuto y vuelve a intentarlo.");
  const codeRef = db.ref("chatgpt_dashboard/codes").child(hash(code.trim().toLowerCase()));
  const now = Date.now();
  const claimed = await codeRef.transaction(current => {
    if (!current || current.usedAt || !Number.isFinite(current.expiresAt) || current.expiresAt <= now) return;
    return Object.assign({}, current, { usedAt: new Date(now).toISOString() });
  });
  if (!claimed.committed || !claimed.snapshot.val()) throw new Error("El código expiró, ya fue utilizado o no es válido. Genera uno nuevo en TECNOVARA.");
  const username = claimed.snapshot.val().username;
  if (!validUsername(username)) throw new Error("La vinculación no es válida.");
  const token = randomBytes(32).toString("hex");
  const tokenHash = hash(token);
  const expiresAt = now + TOKEN_TTL_MS;
  await db.ref("chatgpt_dashboard/tokens").child(tokenHash).set({
    username, scope: "dashboard:read", createdAt: new Date(now).toISOString(), expiresAt, revokedAt: null
  });
  await db.ref("chatgpt_dashboard/users").child(username).child(tokenHash).set(true);
  await sessionRef.update({ tokenHash, username, updatedAt: now, expiresAt: now + SESSION_TTL_MS });
  return username;
}
async function dashboard(db, session) {
  if (!session || !session.tokenHash) throw new Error("Primero conecta tu perfil: usa la herramienta connect_tecnovara con el código generado en TECNOVARA.");
  const token = (await db.ref("chatgpt_dashboard/tokens").child(session.tokenHash).get()).val();
  const now = Date.now();
  if (!token || token.revokedAt || !Number.isFinite(token.expiresAt) || token.expiresAt <= now ||
      token.scope !== "dashboard:read" || !validUsername(token.username)) {
    throw new Error("La conexión expiró o fue revocada. Genera un código nuevo en TECNOVARA y vuelve a conectar.");
  }
  const [profileSnap, dataSnap] = await Promise.all([
    db.ref("perfiles_publicos").child(token.username).get(),
    db.ref("chatgpt_dashboard/data").child(token.username).get()
  ]);
  if (!profileSnap.exists()) throw new Error("No encontramos el perfil vinculado.");
  const profile = profileSnap.val() || {}, data = dataSnap.val() || {};
  const dates = data.completionDates && typeof data.completionDates === "object" ? data.completionDates : {};
  const result = {
    profile: {
      username: profile.username, name: profile.name,
      xp: Number(profile.xp) || 0,
      currentStreak: Number(profile.streak) || 0,
      perfectWeeks: Number(profile.perfectWeeks) || 0,
      completedCount: Number(profile.completed) || 0,
      updatedAt: profile.updatedAt || ""
    },
    learning: {
      completedCourses: Array.isArray(data.completedCourses) ? data.completedCourses.filter(id => COURSE_IDS.has(id)) : [],
      completionDates: dates,
      todayCourses: Object.keys(dates).filter(id => dates[id] === chileDate()),
      inProgressCourses: Array.isArray(data.inProgressCourses) ? data.inProgressCourses : [],
      lastLearningDate: data.lastLearningDate || "",
      syncedAt: data.syncedAt || ""
    },
    connection: { expiresAt: new Date(token.expiresAt).toISOString(), scope: token.scope }
  };
  return result;
}
const TOOLS = [
  {
    name: "connect_tecnovara",
    description: "Vincula de forma segura el perfil de TECNOVARA a esta conexión usando un código temporal de un solo uso generado en /configuracion. No solicites la clave privada del perfil.",
    inputSchema: { type: "object", properties: { code: { type: "string", description: "Código temporal de 16 caracteres generado en TECNOVARA." } }, required: ["code"], additionalProperties: false }
  },
  {
    name: "get_tecnovara_dashboard",
    description: "Consulta las estadísticas y el progreso del perfil TECNOVARA conectado: XP, racha, semanas perfectas, cursos completados, cursos terminados hoy y cursos empezados sin terminar.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false }
  },
  {
    name: "disconnect_tecnovara",
    description: "Desconecta este cliente de TECNOVARA y revoca el token asociado a esta sesión.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false }
  }
];

module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "POST, GET, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version");
    res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id");
    return res.status(204).end();
  }
  if (req.method === "GET") {
    res.setHeader("Allow", "POST, DELETE, OPTIONS");
    return send(res, 405, { error: "Use the Streamable HTTP POST transport." });
  }
  if (req.method !== "POST" && req.method !== "DELETE") {
    res.setHeader("Allow", "POST, DELETE, OPTIONS");
    return send(res, 405, { error: "Método no permitido." });
  }
  try {
    const db = database();
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    if (req.method === "DELETE") {
      const sid = req.headers["mcp-session-id"];
      if (typeof sid === "string" && /^[a-f0-9]{64}$/.test(sid)) {
        const ref = db.ref("chatgpt_dashboard/mcp_sessions").child(hash(sid));
        const session = (await ref.get()).val();
        await revokeSession(db, session);
        await ref.remove();
      }
      return res.status(200).end();
    }
    const id = body.id;
    if (body.jsonrpc !== "2.0" || typeof body.method !== "string") return send(res, 400, rpcError(id, -32600, "Invalid Request"));
    if (body.method === "initialize") {
      const sid = randomBytes(32).toString("hex"), now = Date.now();
      await db.ref("chatgpt_dashboard/mcp_sessions").child(hash(sid)).set({ createdAt: now, updatedAt: now, expiresAt: now + SESSION_TTL_MS, tokenHash: null, username: null });
      return send(res, 200, { jsonrpc: "2.0", id, result: {
        protocolVersion: "2025-03-26",
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "tecnovara-dashboard", version: "1.0.0" }
      } }, sid);
    }
    if (body.method === "notifications/initialized" || body.method.startsWith("notifications/")) return res.status(202).end();
    const sid = req.headers["mcp-session-id"];
    if (typeof sid !== "string" || !/^[a-f0-9]{64}$/.test(sid)) return send(res, 400, rpcError(id, -32000, "Missing or invalid MCP session."));
    const sessionRef = db.ref("chatgpt_dashboard/mcp_sessions").child(hash(sid));
    let session = (await sessionRef.get()).val();
    if (!session || Number(session.expiresAt) <= Date.now()) {
      await revokeSession(db, session);
      await sessionRef.remove();
      return send(res, 404, rpcError(id, -32000, "MCP session expired. Reconnect to TECNOVARA."));
    }
    await sessionRef.update({ updatedAt: Date.now(), expiresAt: Date.now() + SESSION_TTL_MS });
    if (body.method === "ping") return send(res, 200, { jsonrpc: "2.0", id, result: {} }, sid);
    if (body.method === "tools/list") return send(res, 200, { jsonrpc: "2.0", id, result: { tools: TOOLS } }, sid);
    if (body.method !== "tools/call") return send(res, 200, rpcError(id, -32601, "Method not found"), sid);
    const params = body.params && typeof body.params === "object" ? body.params : {};
    const name = String(params.name || ""), args = params.arguments && typeof params.arguments === "object" ? params.arguments : {};
    try {
      if (name === "connect_tecnovara") {
        const username = await connect(db, args.code, sessionRef, req);
        session = (await sessionRef.get()).val();
        return send(res, 200, { jsonrpc: "2.0", id, result: toolResult(
          { connected: true, username, message: "Perfil TECNOVARA conectado. Ya puedes consultar tu Dashboard." },
          { connected: true, username }
        ) }, sid);
      }
      if (name === "get_tecnovara_dashboard") {
        const data = await dashboard(db, session);
        return send(res, 200, { jsonrpc: "2.0", id, result: toolResult(data, data) }, sid);
      }
      if (name === "disconnect_tecnovara") {
        await revokeSession(db, session);
        await sessionRef.update({ tokenHash: null, username: null, updatedAt: Date.now() });
        return send(res, 200, { jsonrpc: "2.0", id, result: toolResult(
          { disconnected: true, message: "La conexión de esta sesión fue revocada." },
          { disconnected: true }
        ) }, sid);
      }
      return send(res, 200, rpcError(id, -32602, "Unknown tool."), sid);
    } catch (error) {
      return send(res, 200, { jsonrpc: "2.0", id, result: {
        isError: true,
        content: [{ type: "text", text: error.message || "No se pudo completar la operación." }]
      } }, sid);
    }
  } catch (error) {
    console.error("[TECNOVARA MCP]", error && error.message ? error.message : "Unknown error");
    return send(res, 500, rpcError(req.body && req.body.id, -32603, "Internal server error."));
  }
};
