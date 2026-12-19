"use strict";

const { randomUUID, createHmac } = require("node:crypto");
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
  return typeof value === "string" ? value.trim().replace(/\r\n?/g, "\n").slice(0, max) : "";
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
  if (origin !== APP_ORIGIN) return send(res, 403, { error: "Origen no autorizado." });
  res.setHeader("Access-Control-Allow-Origin", APP_ORIGIN);
  res.setHeader("Vary", "Origin");

  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Max-Age", "600");
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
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
    const asunto = clean(body.asunto, 90);
    const descripcion = clean(body.descripcion, 1500);
    const pagina = clean(body.pagina, 180);
    if (!["reporte", "recomendacion"].includes(tipo)) return send(res, 400, { error: "Selecciona un tipo de mensaje válido." });
    if (asunto.length < 3) return send(res, 400, { error: "El asunto debe tener al menos 3 caracteres." });
    if (descripcion.length < 10) return send(res, 400, { error: "Cuéntanos un poco más (mínimo 10 caracteres)." });
    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(asunto + descripcion + pagina)) {
      return send(res, 400, { error: "El mensaje contiene caracteres no válidos." });
    }

    const db = getDatabase();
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
      estado: "pendiente",
      fecha_envio: new Date().toISOString()
    });
    return send(res, 201, { ok: true, mensaje: "¡Gracias por ayudarnos a mejorar TECNOVARA!" });
  } catch (error) {
    console.error("[TECNOVARA reportes API]", error && error.message ? error.message : "Unknown error");
    return send(res, 500, { error: "No se pudo enviar el mensaje. Inténtalo nuevamente." });
  }
};
