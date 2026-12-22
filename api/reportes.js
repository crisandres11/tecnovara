"use strict";

const { randomUUID, createHmac, createHash } = require("node:crypto");
const { isIP } = require("node:net");
const admin = require("firebase-admin");

const DATABASE_URL = process.env.FIREBASE_DATABASE_URL;
const SERVICE_ACCOUNT_JSON = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const RATE_LIMIT_SECRET = process.env.OPINION_RATE_LIMIT_SECRET;
const APP_ORIGIN = "https://tecnovara.vercel.app";
const RATE_WINDOW_MS = 60 * 60 * 1000;
const MAX_SUBMISSIONS = 3;

function send(res, status, payload) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  return res.send(JSON.stringify(payload));
}

function getDatabase() {
  if (!DATABASE_URL || !SERVICE_ACCOUNT_JSON) throw new Error("Firebase server environment is not configured");
  let credentials;
  try { credentials = JSON.parse(SERVICE_ACCOUNT_JSON); }
  catch { throw new Error("Firebase service account JSON is invalid"); }
  const app = admin.apps.length ? admin.app() : admin.initializeApp({
    credential: admin.credential.cert(credentials),
    databaseURL: DATABASE_URL
  });
  return admin.database(app);
}

function clean(value, max) {
  return typeof value === "string" ? value.trim().replace(/\\r\\n?/g, "\\n").slice(0, max) : "";
}
function clientIp(req) {
  const real = req.headers["x-real-ip"];
  if (typeof real === "string" && isIP(real.trim())) return real.trim();
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string") {
    const values = forwarded.split(",").map(value => value.trim());
    const candidate = values[values.length - 1];
    if (candidate && isIP(candidate)) return candidate;
  }
  return null;
}

async function limited(db, req) {
  if (typeof RATE_LIMIT_SECRET !== "string" || RATE_LIMIT_SECRET.length < 32) {
    throw new Error("OPINION_RATE_LIMIT_SECRET is missing or too short");
  }
  const ip = clientIp(req);
  if (!ip) throw new Error("Client address is unavailable");
  const key = createHmac("sha256", RATE_LIMIT_SECRET).update(ip).digest("hex");
  const ref = db.ref("reportes_control/limites").child(key);
  const now = Date.now();
  const result = await ref.transaction(current => {
    if (!current || !Number.isFinite(current.windowStart) || !Number.isFinite(current.count) ||
        now < current.windowStart || now - current.windowStart >= RATE_WINDOW_MS) {
      return { windowStart: now, count: 1 };
    }
    return { windowStart: current.windowStart, count: Math.min(current.count + 1, MAX_SUBMISSIONS + 1) };
  });
  return Boolean(result.snapshot.val() && result.snapshot.val().count > MAX_SUBMISSIONS);
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin;
  if ((origin && origin !== APP_ORIGIN) || (req.method !== "GET" && origin !== APP_ORIGIN)) return send(res, 403, { error: "Origen no autorizado." });
  if (origin === APP_ORIGIN) res.setHeader("Access-Control-Allow-Origin", APP_ORIGIN);
  res.setHeader("Vary", "Origin");

  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Max-Age", "600");
    return res.status(204).end();
  }
  if (req.method === "GET") {
    try {
      const accessKey = String((req.query && req.query.accessKey) || new URL(req.url, APP_ORIGIN).searchParams.get("accessKey") || "");
      if (!/^[a-f0-9]{64}$/i.test(accessKey)) return send(res, 400, { error: "El código de consulta no es válido." });
      const db = getDatabase();
      const hash = createHash("sha256").update(accessKey).digest("hex");
      const snapshot = await db.ref("reportes/pendientes").get();
      const items = Object.entries(snapshot.val() || {}).filter(([id, item]) => item && item.access_hash === hash)
        .map(([id, item]) => ({ id, tipo: item.tipo, asunto: item.asunto, descripcion: item.descripcion, pagina: item.pagina || "", usuario_reportado: item.usuario_reportado || "", room_id: item.room_id || "", estado: item.estado || "pendiente", fecha_envio: item.fecha_envio || "", fecha_actualizacion: item.fecha_actualizacion || "", respuesta: item.respuesta || "", fecha_respuesta: item.fecha_respuesta || "" }));
      return send(res, 200, { reportes: items });
    } catch (error) {
      console.error("[TECNOVARA reportes lookup]", error && error.message ? error.message : "Unknown error");
      return send(res, 500, { error: "No se pudieron consultar los mensajes." });
    }
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST, OPTIONS");
    return send(res, 405, { error: "Método no permitido." });
  }

  try {
    const contentType = String(req.headers["content-type"] || "").toLowerCase();
    if (!contentType.includes("application/json")) return send(res, 415, { error: "Se requiere contenido JSON." });
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    if (Buffer.byteLength(JSON.stringify(body), "utf8") > 4096) return send(res, 413, { error: "El envío es demasiado grande." });
    if (typeof body.website === "string" && body.website.trim()) {
      return send(res, 201, { ok: true, mensaje: "¡Gracias por ayudarnos a mejorar TECNOVARA!" });
    }

    const tipo = clean(body.tipo, 20);
    const usuario_reportado = clean(body.usuario_reportado, 20).toLowerCase();
    const asunto = clean(body.asunto, 90);
    const descripcion = clean(body.descripcion, 1500);
    const pagina = clean(body.pagina, 180);
    const room_id = clean(body.room_id, 36);
    const accessKey = clean(body.accessKey, 64);
    if (!["reporte", "recomendacion", "usuario"].includes(tipo)) return send(res, 400, { error: "Selecciona un tipo de mensaje válido." });
    if (tipo === "usuario" && !/^[a-z0-9_]{3,20}$/.test(usuario_reportado)) return send(res, 400, { error: "Selecciona un usuario válido." });
    if (room_id && !/^[0-9a-f-]{36}$/i.test(room_id)) return send(res, 400, { error: "La sala del reporte no es válida." });
    if (tipo !== "usuario" && usuario_reportado) return send(res, 400, { error: "El destinatario del reporte no es válido." });
    if (asunto.length < 3) return send(res, 400, { error: "El asunto debe tener al menos 3 caracteres." });
    if (descripcion.length < 10) return send(res, 400, { error: "Cuéntanos un poco más (mínimo 10 caracteres)." });
    if (!/^[a-f0-9]{64}$/i.test(accessKey)) return send(res, 400, { error: "No se pudo crear el código privado de consulta." });
    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(asunto + descripcion + pagina)) {
      return send(res, 400, { error: "El mensaje contiene caracteres no válidos." });
    }

    const db = getDatabase();
    if (tipo === "usuario") {
      const target = await db.ref("perfiles_publicos").child(usuario_reportado).get();
      if (!target.exists()) return send(res, 404, { error: "No encontramos el perfil que quieres reportar." });
    }
    if (room_id) {
      if (tipo !== "usuario") return send(res, 400, { error: "Solo los reportes de usuarios pueden incluir una sala." });
      const roomSnap = await db.ref("estudios").child(room_id).get();
      const room = roomSnap.val();
      if (!room || !room.members || !room.members[usuario_reportado]) return send(res, 400, { error: "La persona reportada no pertenece a esa sala." });
    }
    let isLimited;
    try { isLimited = await limited(db, req); }
    catch (error) {
      console.error("[TECNOVARA reportes rate limit]", error && error.message ? error.message : "Unknown error");
      return send(res, 503, { error: "La recepción está temporalmente no disponible." });
    }
    if (isLimited) return send(res, 429, { error: "Has alcanzado el límite de 3 envíos por hora. Inténtalo más tarde." });

    const id = randomUUID();
    await db.ref("reportes/pendientes").child(id).set({
      tipo, asunto, descripcion, pagina,
      ...(tipo === "usuario" ? { usuario_reportado } : {}),
      ...(room_id ? { room_id } : {}),
      access_hash: createHash("sha256").update(accessKey).digest("hex"),
      estado: "pendiente",
      fecha_envio: new Date().toISOString()
    });
    return send(res, 201, { ok: true, mensaje: "¡Gracias por ayudarnos a mejorar TECNOVARA!", accessKey });
  } catch (error) {
    console.error("[TECNOVARA reportes API]", error && error.message ? error.message : "Unknown error");
    return send(res, 500, { error: "No se pudo enviar el mensaje. Inténtalo nuevamente." });
  }
};
