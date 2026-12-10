"use strict";

const { createHash, timingSafeEqual } = require("node:crypto");
const admin = require("firebase-admin");

const DATABASE_URL = process.env.FIREBASE_DATABASE_URL;
const SERVICE_ACCOUNT_JSON = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const ALLOWED_ORIGIN = "https://tecnovara.vercel.app";

function getDb() {
  if (!admin.apps.length) {
    if (!DATABASE_URL || !SERVICE_ACCOUNT_JSON) throw new Error("Firebase server environment is not configured");
    let serviceAccount;
    try { serviceAccount = JSON.parse(SERVICE_ACCOUNT_JSON); }
    catch { throw new Error("Firebase service account is invalid"); }
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount), databaseURL: DATABASE_URL });
  }
  return admin.database();
}
function reply(res, status, data) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.status(status).send(JSON.stringify(data));
}
function validId(value) { return typeof value === "string" && /^[a-f0-9]{32}$/.test(value); }
function validToken(value) { return typeof value === "string" && /^[a-f0-9]{64}$/.test(value); }
function hashToken(value) { return createHash("sha256").update(value).digest("hex"); }
function matches(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
function validTimezone(value) {
  if (typeof value !== "string" || value.length > 64) return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date()); return true; }
  catch (e) { return false; }
}
function localDate(zone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date());
  const values = {};
  parts.forEach(part => { values[part.type] = part.value; });
  return values.year + "-" + values.month + "-" + values.day;
}
function readBody(req) {
  if (req.body && typeof req.body === "object" && !Array.isArray(req.body)) return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch (e) {}
  }
  return {};
}
function getSettingsError(body) {
  if (typeof body.hora !== "string" || !/^(?:[01]\\d|2[0-3]):[0-5]\\d$/.test(body.hora)) {
    return "La hora recibida no es válida. Usa el formato HH:MM.";
  }
  if (!validTimezone(body.zonaHoraria)) {
    return "La zona horaria recibida no es válida.";
  }
  if (typeof body.aunqueHayaHecho !== "boolean") {
    return "La preferencia «aunque haya hecho algún curso» debe ser verdadera o falsa.";
  }
  return null;
}
function validSettings(body) {
  return typeof body.hora === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(body.hora) &&
    validTimezone(body.zonaHoraria) && typeof body.aunqueHayaHecho === "boolean";
}
function validSubscription(value) {
  if (!value || typeof value !== "object" || typeof value.endpoint !== "string" || value.endpoint.length > 2048) return false;
  let endpoint;
  try { endpoint = new URL(value.endpoint); } catch (e) { return false; }
  const host = endpoint.hostname.toLowerCase();
  const allowedHost = host === "fcm.googleapis.com" ||
    host === "updates.push.services.mozilla.com" ||
    host.endsWith(".push.services.mozilla.com") ||
    host === "web.push.apple.com" ||
    host.endsWith(".notify.windows.com");
  return endpoint.protocol === "https:" && !endpoint.username && !endpoint.password &&
    (!endpoint.port || endpoint.port === "443") && allowedHost &&
    value.keys && typeof value.keys.p256dh === "string" && value.keys.p256dh.length >= 20 &&
    typeof value.keys.auth === "string" && value.keys.auth.length >= 8;
}
async function authenticate(db, id, token) {
  if (!validId(id) || !validToken(token)) return null;
  const ref = db.ref("notificaciones/suscripciones").child(id);
  const snapshot = await ref.get();
  const record = snapshot.val();
  if (!record || !matches(record.tokenHash, hashToken(token))) return null;
  return { ref, record };
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin;
  if (origin && origin !== ALLOWED_ORIGIN) return reply(res, 403, { error: "Origen no autorizado." });
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    return reply(res, 405, { error: "Método no permitido." });
  }
  if (!String(req.headers["content-type"] || "").toLowerCase().includes("application/json")) {
    return reply(res, 415, { error: "Se requiere contenido JSON." });
  }

  try {
    const body = readBody(req);
    if (Buffer.byteLength(JSON.stringify(body), "utf8") > 8192) return reply(res, 413, { error: "La solicitud es demasiado grande." });
    const action = body.action;
    if (!["load", "subscribe", "update", "activity", "unsubscribe"].includes(action)) {
      return reply(res, 400, { error: "Acción no válida." });
    }
    if (!validId(body.id) || !validToken(body.token)) return reply(res, 400, { error: "No se pudo validar este dispositivo." });

    const db = getDb();
    const root = db.ref("notificaciones/suscripciones");
    const ref = root.child(body.id);
    const tokenHash = hashToken(body.token);

    if (action === "subscribe") {
      if (!validSubscription(body.subscription) || !validSettings(body)) {
        return reply(res, 400, { error: "Revisa la suscripción y las preferencias de notificación." });
      }
      const existing = await ref.get();
      const old = existing.val();
      if (old && !matches(old.tokenHash, tokenHash)) return reply(res, 409, { error: "Este dispositivo ya tiene otra suscripción registrada." });
      await ref.set({
        tokenHash,
        subscription: body.subscription,
        hora: body.hora,
        zonaHoraria: body.zonaHoraria,
        aunqueHayaHecho: body.aunqueHayaHecho,
        enabled: true,
        completedLocalDate: old && old.completedLocalDate || null,
        lastProcessedLocalDate: old && old.lastProcessedLocalDate || null,
        updatedAt: Date.now()
      });
      return reply(res, 200, { ok: true });
    }

    const auth = await authenticate(db, body.id, body.token);
    if (!auth) return reply(res, 401, { error: "La sesión de este dispositivo no es válida. Vuelve a activar las notificaciones." });

    if (action === "load") {
      return reply(res, 200, {
        enabled: auth.record.enabled === true,
        settings: {
          hora: auth.record.hora || "18:00",
          zonaHoraria: auth.record.zonaHoraria || "America/Santiago",
          aunqueHayaHecho: auth.record.aunqueHayaHecho === true
        }
      });
    }

    if (action === "update") {
      const settingsError = getSettingsError(body);
      if (settingsError) return reply(res, 400, { error: settingsError });
      await auth.ref.update({
        hora: body.hora,
        zonaHoraria: body.zonaHoraria,
        aunqueHayaHecho: body.aunqueHayaHecho,
        enabled: body.enabled !== false,
        updatedAt: Date.now()
      });
      return reply(res, 200, { ok: true });
    }

    if (action === "activity") {
      const zone = auth.record.zonaHoraria || "America/Santiago";
      await auth.ref.update({ completedLocalDate: localDate(zone), completedAt: Date.now() });
      return reply(res, 200, { ok: true });
    }

    if (action === "unsubscribe") {
      await auth.ref.remove();
      return reply(res, 200, { ok: true });
    }
    return reply(res, 400, { error: "Acción no válida." });
  } catch (error) {
    console.error("[TECNOVARA notificaciones API]", error && error.message ? error.message : "Unknown error");
    return reply(res, 500, { error: "No se pudo procesar la solicitud." });
  }
};