"use strict";

const { timingSafeEqual } = require("node:crypto");
const admin = require("firebase-admin");

const DATABASE_URL = process.env.FIREBASE_DATABASE_URL;
const SERVICE_ACCOUNT_JSON = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const ADMIN_TOKEN = process.env.OPINIONES_ADMIN_TOKEN;
const APP_ORIGIN = "https://tecnovara.vercel.app";
const ALLOWED_COURSES = new Set([
  "canva", "canva-parte-2", "gmail", "gmail-parte-2", "gmail-parte-3",
  "google-forms", "google-docs", "google-meet", "classroom", "google-drive", "gemini-notebook", "google-docs-parte-2", "adultos-meet", "zoom"
]);

function send(res, status, payload) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  return res.send(JSON.stringify(payload));
}

function getApp() {
  if (admin.apps.length) return admin.app();
  if (!DATABASE_URL || !SERVICE_ACCOUNT_JSON) {
    throw new Error("Firebase server environment is not configured");
  }
  let serviceAccount;
  try {
    serviceAccount = JSON.parse(SERVICE_ACCOUNT_JSON);
  } catch {
    throw new Error("Firebase service account JSON is invalid");
  }
  return admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: DATABASE_URL
  });
}

function authorized(req) {
  if (typeof ADMIN_TOKEN !== "string" || ADMIN_TOKEN.length < 32) return false;
  const header = req.headers.authorization;
  if (typeof header !== "string" || !header.startsWith("Bearer ")) return false;
  const supplied = Buffer.from(header.slice(7), "utf8");
  const expected = Buffer.from(ADMIN_TOKEN, "utf8");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

function validId(id) {
  return typeof id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin;
  // Browsers may omit Origin on same-origin GET requests.
  if ((origin && origin !== APP_ORIGIN) || (req.method !== "GET" && origin !== APP_ORIGIN)) {
    return send(res, 403, { error: "Origen no autorizado." });
  }
  if (origin === APP_ORIGIN) {
    res.setHeader("Access-Control-Allow-Origin", APP_ORIGIN);
    res.setHeader("Vary", "Origin");
  }

  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Max-Age", "600");
    return res.status(204).end();
  }

  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST, OPTIONS");
    return send(res, 405, { error: "Método no permitido." });
  }

  if (!authorized(req)) {
    return send(res, 401, { error: "Acceso no autorizado. Comprueba la clave de administración." });
  }

  try {
    const db = admin.database(getApp());
    const pendingRef = db.ref("opiniones/pendientes");

    if (req.method === "GET") {
      const snapshot = await pendingRef.get();
      const raw = snapshot.val() || {};
      const pendientes = Object.entries(raw)
        .filter(([id, item]) =>
          validId(id) &&
          item &&
          ALLOWED_COURSES.has(item.curso) &&
          typeof item.comentario === "string" &&
          item.comentario.length > 0 &&
          item.comentario.length <= 500 &&
          Number.isInteger(item.estrellas) &&
          item.estrellas >= 1 &&
          item.estrellas <= 5
        )
        .map(([id, item]) => ({
          id,
          curso: item.curso,
          alias: typeof item.alias === "string" ? item.alias : "",
          comentario: item.comentario,
          estrellas: item.estrellas,
          fecha_envio: typeof item.fecha_envio === "string" ? item.fecha_envio : ""
        }))
        .sort((a, b) => Date.parse(b.fecha_envio || 0) - Date.parse(a.fecha_envio || 0))
        .slice(0, 100);

      return send(res, 200, { pendientes });
    }

    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body)
      ? req.body
      : {};
    const id = body.id;
    const action = body.action;

    if (!validId(id) || !["approve", "reject"].includes(action)) {
      return send(res, 400, { error: "Solicitud de moderación no válida." });
    }

    const itemRef = pendingRef.child(id);
    const snapshot = await itemRef.get();
    const item = snapshot.val();

    if (!item) {
      return send(res, 404, { error: "La opinión ya no está pendiente o no existe." });
    }

    if (action === "reject") {
      await itemRef.remove();
      return send(res, 200, { ok: true, action: "reject" });
    }

    if (
      !ALLOWED_COURSES.has(item.curso) ||
      typeof item.comentario !== "string" ||
      !item.comentario.trim() ||
      item.comentario.length > 500 ||
      !Number.isInteger(item.estrellas) ||
      item.estrellas < 1 ||
      item.estrellas > 5
    ) {
      return send(res, 400, { error: "La opinión contiene datos no válidos y no se puede publicar." });
    }

    const published = {
      curso: item.curso,
      alias: typeof item.alias === "string" ? item.alias.slice(0, 25) : "",
      comentario: item.comentario.trim(),
      estrellas: item.estrellas,
      ...(typeof item.uid === "string" && /^[a-z0-9]{8,32}$/i.test(item.uid) ? { uid: item.uid } : {}),
      fecha_publicacion: new Date().toISOString()
    };

    // The approved comment replaces this visitor's star-only vote for the same course.
    const updates = {
      ["opiniones/publicadas/" + id]: published,
      ["opiniones/pendientes/" + id]: null
    };
    if (published.uid) {
      updates["valoraciones/" + item.curso + "/" + published.uid] = item.estrellas;
    }
    // Atomic update: publish the comment, sync its rating, and remove the pending record.
    await db.ref().update(updates);

    return send(res, 200, { ok: true, action: "approve" });
  } catch (error) {
    console.error("[TECNOVARA opiniones admin]", error && error.message ? error.message : "Unknown error");
    return send(res, 500, { error: "No se pudo completar la acción de moderación." });
  }
};
