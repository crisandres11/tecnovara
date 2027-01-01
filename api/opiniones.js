"use strict";

const { randomUUID, createHmac } = require("node:crypto");
const { isIP } = require("node:net");
const admin = require("firebase-admin");

const DATABASE_URL = process.env.FIREBASE_DATABASE_URL;
const SERVICE_ACCOUNT_JSON = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const RATE_LIMIT_SECRET = process.env.OPINION_RATE_LIMIT_SECRET;
const APP_ORIGINS = new Set(["https://tecnovara.vercel.app"]);
const ALLOWED_COURSES = new Set([
  "canva", "canva-parte-2", "gmail", "gmail-parte-2", "gmail-parte-3",
  "google-forms", "google-docs", "google-meet", "classroom", "google-drive",
  "gemini-notebook", "google-docs-parte-2", "crear-pagina-web", "adultos-gmail", "adultos-meet", "zoom", "adultos-google-docs", "chatgpt-resumir-documento", "spotify-nivel-2"
]);
const RATE_WINDOW_MS = 60 * 60 * 1000;
const MAX_SUBMISSIONS_PER_WINDOW = 3;

function getApp() {
  if (admin.apps.length) return admin.app();
  if (!DATABASE_URL || !SERVICE_ACCOUNT_JSON) throw new Error("Firebase server environment is not configured");
  let serviceAccount;
  try { serviceAccount = JSON.parse(SERVICE_ACCOUNT_JSON); }
  catch { throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON must contain valid JSON"); }
  return admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: DATABASE_URL
  });
}

function send(res, status, payload) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.send(JSON.stringify(payload));
}

function allowedOrigin(req, res) {
  const origin = req.headers.origin;
  if (!origin) return req.method === "GET";
  if (!APP_ORIGINS.has(origin)) return false;
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  return true;
}

function cleanText(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function getClientIp(req) {
  const realIp = req.headers["x-real-ip"];
  if (typeof realIp === "string" && isIP(realIp.trim())) return realIp.trim();
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string") {
    const candidates = forwarded.split(",").map(value => value.trim()).filter(Boolean);
    const candidate = candidates[candidates.length - 1];
    if (candidate && isIP(candidate)) return candidate;
  }
  return null;
}

async function applyRateLimit(db, req) {
  if (typeof RATE_LIMIT_SECRET !== "string" || RATE_LIMIT_SECRET.length < 32) {
    throw new Error("OPINION_RATE_LIMIT_SECRET is missing or too short");
  }
  const ip = getClientIp(req);
  if (!ip) throw new Error("Client address is unavailable");
  const key = createHmac("sha256", RATE_LIMIT_SECRET).update(ip).digest("hex");
  const ref = db.ref("opiniones_control/limites").child(key);
  const now = Date.now();
  const result = await ref.transaction(current => {
    if (!current || !Number.isFinite(current.windowStart) || !Number.isFinite(current.count) ||
        now < current.windowStart || now - current.windowStart >= RATE_WINDOW_MS) {
      return { windowStart: now, count: 1 };
    }
    return { windowStart: current.windowStart, count: Math.min(current.count + 1, MAX_SUBMISSIONS_PER_WINDOW + 1) };
  });
  const current = result.snapshot.val();
  return Boolean(current && current.count > MAX_SUBMISSIONS_PER_WINDOW);
}

function validRating(value) {
  return Number.isInteger(value) && value >= 1 && value <= 5;
}

function buildSummary(courseId, legacy, published) {
  const byUid = new Map();
  const anonymous = [];
  published.filter(item => item.curso === courseId).forEach(item => {
    if (!validRating(item.estrellas)) return;
    if (typeof item.uid === "string" && /^[a-z0-9]{8,32}$/i.test(item.uid)) {
      const previous = byUid.get(item.uid);
      if (!previous || Date.parse(item.fecha_publicacion || 0) >= Date.parse(previous.fecha_publicacion || 0)) {
        byUid.set(item.uid, item);
      }
    } else {
      anonymous.push(item);
    }
  });

  const values = [];
  const usedUids = new Set();
  Object.entries(legacy[courseId] || {}).forEach(([uid, value]) => {
    if (validRating(Number(value)) && !byUid.has(uid)) values.push(Number(value));
  });
  byUid.forEach((item, uid) => {
    values.push(Number(item.estrellas));
    usedUids.add(uid);
  });
  anonymous.forEach(item => values.push(Number(item.estrellas)));

  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  values.forEach(value => { distribution[value] += 1; sum += value; });
  return {
    total: values.length,
    promedio: values.length ? Number((sum / values.length).toFixed(2)) : 0,
    distribucion: distribution
  };
}

module.exports = async function handler(req, res) {
  const requestId = randomUUID();
  let stage = "validar solicitud";
  console.info("[TECNOVARA opiniones]", JSON.stringify({ requestId, method: req.method, stage }));

  if (!allowedOrigin(req, res)) return send(res, 403, { error: "Origen no autorizado." });
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Max-Age", "600");
    return res.status(204).end();
  }
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST, OPTIONS");
    return send(res, 405, { error: "Método no permitido." });
  }

  try {
    stage = "inicializar Firebase Admin";
    const app = getApp();
    stage = "conectar con Firebase Realtime Database";
    const db = admin.database(app);
    const opinionsRef = db.ref("opiniones");

    if (req.method === "GET") {
      stage = "leer opiniones publicadas y valoraciones antiguas";
      const [publishedSnapshot, ratingsSnapshot] = await Promise.all([
        opinionsRef.child("publicadas").get(),
        db.ref("valoraciones").get()
      ]);
      stage = "procesar opiniones y calcular resúmenes";
      const raw = publishedSnapshot.val() || {};
      const legacy = ratingsSnapshot.val() || {};
      const published = Object.entries(raw).map(([id, item]) => ({
        id,
        curso: item && item.curso,
        alias: item && item.alias,
        comentario: item && item.comentario,
        estrellas: item && item.estrellas,
        fecha_publicacion: item && item.fecha_publicacion,
        uid: item && item.uid
      })).filter(item =>
        ALLOWED_COURSES.has(item.curso) &&
        typeof item.comentario === "string" &&
        Number.isInteger(item.estrellas) && item.estrellas >= 1 && item.estrellas <= 5 &&
        typeof item.fecha_publicacion === "string" && Number.isFinite(Date.parse(item.fecha_publicacion))
      ).sort((a, b) => Date.parse(b.fecha_publicacion) - Date.parse(a.fecha_publicacion)).slice(0, 100);

      const opiniones = published.map(({ uid, ...item }) => item);
      const resumenes = {};
      let globalTotal = 0;
      let globalSum = 0;
      const globalDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      ALLOWED_COURSES.forEach(courseId => {
        const summary = buildSummary(courseId, legacy, published);
        resumenes[courseId] = summary;
        globalTotal += summary.total;
        Object.keys(globalDistribution).forEach(score => { globalDistribution[score] += summary.distribucion[score]; });
      });
      Object.values(globalDistribution).forEach((count, index) => { globalSum += count * (index + 1); });
      const resumen_general = {
        total: globalTotal,
        promedio: globalTotal ? Number((globalSum / globalTotal).toFixed(2)) : 0,
        distribucion: globalDistribution
      };
      stage = "responder GET";
      return send(res, 200, { opiniones, resumenes, resumen_general });
    }

    stage = "validar envío POST";
    const contentType = String(req.headers["content-type"] || "");
    if (!contentType.toLowerCase().includes("application/json")) return send(res, 415, { error: "Se requiere contenido JSON." });
    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    if (Buffer.byteLength(JSON.stringify(body), "utf8") > 4096) return send(res, 413, { error: "La solicitud es demasiado grande." });
    if (typeof body.website === "string" && body.website.trim()) {
      return send(res, 201, { ok: true, mensaje: "Gracias por tu valoración." });
    }

    const curso = cleanText(body.curso);
    const alias = cleanText(body.alias);
    const comentario = typeof body.comentario === "string" ? body.comentario.trim() : "";
    const estrellas = Number(body.estrellas);
    const uid = typeof body.uid === "string" ? body.uid.trim() : "";
    if (!ALLOWED_COURSES.has(curso)) return send(res, 400, { error: "Selecciona un curso válido." });
    if (!/^[a-z0-9]{8,32}$/i.test(uid)) return send(res, 400, { error: "No se pudo identificar esta valoración. Recarga la página e inténtalo de nuevo." });
    if (alias.length > 25 || /[<>]/.test(alias)) return send(res, 400, { error: "El alias no es válido." });
    if (!validRating(estrellas)) return send(res, 400, { error: "La puntuación debe ser de 1 a 5 estrellas." });
    if (comentario.length > 500 || /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(comentario)) {
      return send(res, 400, { error: "El comentario no puede superar los 500 caracteres ni contener caracteres no válidos." });
    }

    stage = "comprobar límite de envíos";
    let rateLimited;
    try { rateLimited = await applyRateLimit(db, req); }
    catch (error) {
      console.error("[TECNOVARA opiniones rate limit]", error && error.message ? error.message : "Unknown error");
      return send(res, 503, { error: "La recepción está temporalmente no disponible." });
    }
    if (rateLimited) return send(res, 429, { error: "Has alcanzado el límite de envíos. Inténtalo nuevamente dentro de una hora." });

    if (!comentario) {
      stage = "guardar valoración sin comentario";
      await db.ref("valoraciones").child(curso).child(uid).set(estrellas);
      return send(res, 201, { ok: true, tipo: "valoracion", mensaje: "¡Gracias! Tu valoración se ha guardado." });
    }

    stage = "guardar opinión pendiente";
    const id = randomUUID();
    await opinionsRef.child("pendientes").child(id).set({
      curso, alias, comentario, estrellas, uid, fecha_envio: new Date().toISOString()
    });
    return send(res, 201, { ok: true, tipo: "opinion", mensaje: "¡Gracias! Tu opinión quedó pendiente de revisión." });
  } catch (error) {
    const details = {
      requestId, method: req.method, stage,
      name: error && error.name ? error.name : "UnknownError",
      message: error && error.message ? error.message : String(error),
      stack: error && error.stack ? error.stack : null
    };
    console.error("[TECNOVARA opiniones API ERROR] " + JSON.stringify(details));
    return send(res, 500, { error: "No se pudo procesar la solicitud." });
  }
};
