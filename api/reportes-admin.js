"use strict";

const { timingSafeEqual } = require("node:crypto");
const admin = require("firebase-admin");

const DATABASE_URL = process.env.FIREBASE_DATABASE_URL;
const SERVICE_ACCOUNT_JSON = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const ADMIN_TOKEN = process.env.REPORTES_TOKEN;
const APP_ORIGIN = "https://tecnovara.vercel.app";

function send(res, status, payload) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  return res.send(JSON.stringify(payload));
}

function database() {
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

function authorized(req) {
  if (typeof ADMIN_TOKEN !== "string" || ADMIN_TOKEN.length < 32) return false;
  const header = req.headers.authorization;
  if (typeof header !== "string" || !header.startsWith("Bearer ")) return false;
  const supplied = Buffer.from(header.slice(7), "utf8");
  const expected = Buffer.from(ADMIN_TOKEN, "utf8");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

function validId(value) {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin;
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
  if (!authorized(req)) return send(res, 401, { error: "Acceso no autorizado. Comprueba la clave de administración." });

  try {
    const db = database();
    const ref = db.ref("reportes/pendientes");
    if (req.method === "GET") {
      const action = String((req.query && req.query.action) || "");
      if (action === "messages") {
        const roomId = String((req.query && req.query.roomId) || "");
        if (!/^[0-9a-f-]{36}$/i.test(roomId)) return send(res, 400, { error: "La sala indicada no es válida." });
        const roomSnap = await db.ref("estudios").child(roomId).get();
        if (!roomSnap.exists()) return send(res, 404, { error: "No encontramos la sala." });
        const room = roomSnap.val();
        const messagesSnap = await db.ref("estudios_mensajes").child(roomId).limitToLast(200).get();
        const messages = Object.entries(messagesSnap.val() || {}).map(([id, message]) => ({
          id, username: typeof message.username === "string" ? message.username : "",
          text: typeof message.text === "string" ? message.text : "",
          createdAt: typeof message.createdAt === "string" ? message.createdAt : ""
        }));
        return send(res, 200, { room: { id: roomId, title: room.title || "", host: room.host || "", status: room.status || "" }, messages });
      }
      const snapshot = await ref.get();
      const items = Object.entries(snapshot.val() || {})
        .filter(([id, item]) => validId(id) && item &&
          ["reporte", "recomendacion", "usuario"].includes(item.tipo) &&
          typeof item.asunto === "string" && typeof item.descripcion === "string" &&
          ["pendiente", "revision", "resuelto"].includes(item.estado || "pendiente"))
        .map(([id, item]) => ({
          id, tipo: item.tipo, asunto: item.asunto,
          usuario_reportado: typeof item.usuario_reportado === "string" ? item.usuario_reportado : "",\n          room_id: typeof item.room_id === "string" ? item.room_id : "",
          descripcion: item.descripcion,
          pagina: typeof item.pagina === "string" ? item.pagina : "",
          estado: item.estado || "pendiente",
          fecha_envio: typeof item.fecha_envio === "string" ? item.fecha_envio : "",
          fecha_actualizacion: typeof item.fecha_actualizacion === "string" ? item.fecha_actualizacion : "",
          respuesta: typeof item.respuesta === "string" ? item.respuesta : "",
          fecha_respuesta: typeof item.fecha_respuesta === "string" ? item.fecha_respuesta : ""
        }))
        .sort((a, b) => Date.parse(b.fecha_envio || 0) - Date.parse(a.fecha_envio || 0))
        .slice(0, 200);
      return send(res, 200, { reportes: items });
    }

    const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    const moderationAction = body.action;
    if (["ban", "unban", "kick"].includes(moderationAction)) {
      const username = typeof body.username === "string" ? body.username.toLowerCase() : "";
      const reportId = body.reportId;
      const roomId = body.roomId;
      if (!/^[a-z0-9_]{3,20}$/.test(username)) return send(res, 400, { error: "El usuario indicado no es válido." });
      const userRef = db.ref("perfiles_publicos").child(username);
      const userSnap = await userRef.get();
      if (!userSnap.exists()) return send(res, 404, { error: "No encontramos ese perfil." });
      const now = new Date().toISOString();
      if (moderationAction === "ban") {
        const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : "";
        await userRef.child("moderation").set({ banned: true, reason, at: now, reportId: validId(reportId) ? reportId : "" });
      } else if (moderationAction === "unban") {
        await userRef.child("moderation").set({ banned: false, at: now, reportId: validId(reportId) ? reportId : "" });
      } else {
        if (!validId(roomId)) return send(res, 400, { error: "Debes indicar una sala válida para expulsar al usuario." });
        const roomRef = db.ref("estudios").child(roomId);
        const roomSnap = await roomRef.get();
        if (!roomSnap.exists()) return send(res, 404, { error: "No encontramos la sala." });
        const room = roomSnap.val();
        if (!room.members || !room.members[username]) return send(res, 404, { error: "El usuario no pertenece a esa sala." });
        if (room.host === username) return send(res, 409, { error: "No se puede expulsar al anfitrión. Cierra la sala o transfiere la administración primero." });
        await roomRef.child("members").child(username).remove();
        await roomRef.child("kicked").child(username).set({ at: now, reportId: validId(reportId) ? reportId : "" });
      }
      const historyRef = db.ref("moderation_history").push();
      await historyRef.set({ action: moderationAction, username, roomId: validId(roomId) ? roomId : "", reportId: validId(reportId) ? reportId : "", at: now, reason: typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : "" });
      if (validId(reportId)) await ref.child(reportId).update({ fecha_actualizacion: now, estado: "revision", accion_moderacion: moderationAction, usuario_moderado: username });
      return send(res, 200, { ok: true, action: moderationAction });
    }
    const id = body.id;
    const estado = body.estado;
    const hasReply = Object.prototype.hasOwnProperty.call(body, "respuesta");
    const respuesta = typeof body.respuesta === "string" ? body.respuesta.trim().slice(0, 1200) : "";
    if (!validId(id) || (!["pendiente", "revision", "resuelto"].includes(estado) && !hasReply)) {
      return send(res, 400, { error: "La actualización no es válida." });
    }
    const itemRef = ref.child(id);
    const snapshot = await itemRef.get();
    if (!snapshot.exists()) return send(res, 404, { error: "El reporte ya no existe." });
    const changes = { fecha_actualizacion: new Date().toISOString() };
    if (["pendiente", "revision", "resuelto"].includes(estado)) changes.estado = estado;
    if (hasReply) { changes.respuesta = respuesta; changes.fecha_respuesta = respuesta ? new Date().toISOString() : ""; }
    await itemRef.update(changes);
    return send(res, 200, { ok: true, estado: changes.estado || undefined, respuesta: hasReply ? respuesta : undefined });
  } catch (error) {
    console.error("[TECNOVARA reportes admin]", error && error.message ? error.message : "Unknown error");
    return send(res, 500, { error: "No se pudo completar la acción." });
  }
};
