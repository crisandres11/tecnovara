"use strict";

const admin = require("firebase-admin");
const { createHash, randomBytes } = require("node:crypto");

const DATABASE_URL = process.env.FIREBASE_DATABASE_URL;
const SERVICE_ACCOUNT_JSON = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const ALLOWED_ORIGINS = new Set([
  "https://tecnovara.vercel.app",
  "https://tecnovara-n4uo9my9b-cris-e934.vercel.app",
  "https://tecnovara-git-feature-chatgpt-dashboard-connection-cris-e934.vercel.app"
]);
const CODE_TTL_MS = 5 * 60 * 1000;
const TOKEN_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const CODE_COOLDOWN_MS = 30 * 1000;
const EXCHANGE_WINDOW_MS = 60 * 1000;
const EXCHANGE_MAX_ATTEMPTS = 12;

const COURSE_IDS = new Set([
  "canva", "canva-parte-2",
  "gmail", "gmail-parte-2", "gmail-parte-3",
  "google-forms", "google-docs", "google-docs-parte-2", "google-docs-parte-3",
  "google-meet", "classroom", "google-drive",
  "chatgpt-resumir-documento"
]);

function database() {
  if (!DATABASE_URL || !SERVICE_ACCOUNT_JSON) throw new Error("Firebase no está configurado.");
  let credentials;
  try { credentials = JSON.parse(SERVICE_ACCOUNT_JSON); }
  catch { throw new Error("Las credenciales de Firebase no son válidas."); }
  const app = admin.apps.length ? admin.app() : admin.initializeApp({
    credential: admin.credential.cert(credentials),
    databaseURL: DATABASE_URL
  });
  return admin.database(app);
}

function send(res, status, payload) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  return res.send(JSON.stringify(payload));
}

function hash(value) {
  return createHash("sha256").update(value).digest("hex");
}

function validUsername(value) {
  return typeof value === "string" && /^[a-z0-9_]{3,20}$/.test(value);
}

function validOwnerKey(value) {
  return typeof value === "string" && value.length >= 32 && value.length <= 128;
}

function owns(profile, ownerKey) {
  return Boolean(profile && profile.ownerHash && validOwnerKey(ownerKey) &&
    hash(ownerKey) === profile.ownerHash);
}

function exchangeAddress(req) {
  const raw = req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "";
  const value = Array.isArray(raw) ? raw[0] : String(raw).split(",")[0].trim();
  return value.slice(0, 100) || "unknown";
}

async function allowExchangeAttempt(db, req) {
  const now = Date.now();
  const key = hash(exchangeAddress(req));
  const ref = db.ref("chatgpt_dashboard/exchange_rate").child(key);
  const result = await ref.transaction(current => {
    if (!current || now - Number(current.windowStart) >= EXCHANGE_WINDOW_MS) {
      return { windowStart: now, count: 1 };
    }
    const count = Number(current.count) || 0;
    if (count >= EXCHANGE_MAX_ATTEMPTS) return;
    return { windowStart: Number(current.windowStart), count: count + 1 };
  });
  return result.committed;
}

function cleanProgress(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value.slice(0, COURSE_IDS.size).reduce((out, item) => {
    if (!item || typeof item !== "object") return out;
    const id = String(item.id || "");
    if (!COURSE_IDS.has(id) || seen.has(id)) return out;
    seen.add(id);
    const total = Math.max(1, Math.min(100, Math.floor(Number(item.totalLessons) || 1)));
    const done = Math.max(0, Math.min(total, Math.floor(Number(item.lessonsDone) || 0)));
    if (done >= total) return out;
    out.push({ id, lessonsDone: done, totalLessons: total });
    return out;
  }, []);
}

function cleanCompleted(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(id => typeof id === "string" && COURSE_IDS.has(id)))].slice(0, COURSE_IDS.size);
}

function cleanCompletionDates(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out = {};
  Object.keys(value).slice(0, COURSE_IDS.size).forEach(id => {
    const date = value[id];
    if (COURSE_IDS.has(id) && typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) out[id] = date;
  });
  return out;
}

function cleanDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin;
  const originAllowed = Boolean(origin && ALLOWED_ORIGINS.has(origin));
  if (origin && !originAllowed) return send(res, 403, { error: "Origen no autorizado." });
  if (originAllowed) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }

  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Max-Age", "600");
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    return send(res, 405, { error: "Método no permitido." });
  }

  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const action = String(body.action || "");
  const browserAction = ["create-code", "sync", "revoke"].includes(action);
  if (browserAction && !originAllowed) return send(res, 403, { error: "Esta acción solo se puede iniciar desde TECNOVARA." });

  try {
    const db = database();
    const root = db.ref("chatgpt_dashboard");

    if (action === "create-code") {
      const username = String(body.username || "").toLowerCase();
      if (!validUsername(username) || !validOwnerKey(body.ownerKey)) {
        return send(res, 400, { error: "No se pudo verificar el perfil." });
      }
      const profileSnap = await db.ref("perfiles_publicos").child(username).get();
      if (!profileSnap.exists() || !owns(profileSnap.val(), body.ownerKey)) {
        return send(res, 403, { error: "No se pudo verificar la propiedad del perfil." });
      }

      const now = Date.now();
      const rateRef = root.child("code_rate").child(username);
      const rate = await rateRef.transaction(current => {
        if (current && Number(current.nextAllowedAt) > now) return;
        return { nextAllowedAt: now + CODE_COOLDOWN_MS };
      });
      if (!rate.committed) return send(res, 429, { error: "Espera unos segundos antes de generar otro código." });

      const code = randomBytes(8).toString("hex");
      const codeHash = hash(code);
      await root.child("codes").child(codeHash).set({
        username,
        createdAt: new Date(now).toISOString(),
        expiresAt: now + CODE_TTL_MS,
        usedAt: null
      });
      return send(res, 200, {
        ok: true,
        code,
        expiresInSeconds: CODE_TTL_MS / 1000,
        message: "Introduce este código en ChatGPT. Solo se puede utilizar una vez."
      });
    }

    if (action === "exchange") {
      if (origin) return send(res, 403, { error: "El canje debe realizarse desde el servicio de conexión." });
      const code = typeof body.code === "string" ? body.code.trim().toLowerCase() : "";
      if (!/^[a-f0-9]{16}$/.test(code)) return send(res, 400, { error: "El código no es válido." });
      if (!await allowExchangeAttempt(db, req)) {
        return send(res, 429, { error: "Has realizado demasiados intentos. Espera un minuto y vuelve a intentarlo." });
      }

      const codeRef = root.child("codes").child(hash(code));
      const now = Date.now();
      const claimed = await codeRef.transaction(current => {
        if (!current || current.usedAt || !Number.isFinite(current.expiresAt) || current.expiresAt <= now) return;
        return Object.assign({}, current, { usedAt: new Date(now).toISOString() });
      });
      if (!claimed.committed || !claimed.snapshot.val()) {
        return send(res, 400, { error: "El código expiró, ya fue utilizado o no es válido. Genera uno nuevo en TECNOVARA." });
      }

      const username = claimed.snapshot.val().username;
      if (!validUsername(username)) return send(res, 400, { error: "La vinculación no es válida." });
      const token = randomBytes(32).toString("hex");
      const tokenHash = hash(token);
      const expiresAt = now + TOKEN_TTL_MS;
      const record = {
        username,
        scope: "dashboard:read",
        createdAt: new Date(now).toISOString(),
        expiresAt,
        revokedAt: null
      };
      await root.child("tokens").child(tokenHash).set(record);
      await root.child("users").child(username).child(tokenHash).set(true);
      return send(res, 200, {
        ok: true,
        access_token: token,
        token_type: "Bearer",
        expires_in: TOKEN_TTL_MS / 1000,
        scope: "dashboard:read",
        username
      });
    }

    if (action === "dashboard") {
      const header = req.headers.authorization;
      const bearer = typeof header === "string" && header.startsWith("Bearer ") ? header.slice(7) : "";
      if (!/^[a-f0-9]{64}$/.test(bearer)) return send(res, 401, { error: "Conexión no válida." });
      const tokenHash = hash(bearer);
      const tokenSnap = await root.child("tokens").child(tokenHash).get();
      const token = tokenSnap.val();
      const now = Date.now();
      if (!token || token.revokedAt || !Number.isFinite(token.expiresAt) || token.expiresAt <= now ||
          token.scope !== "dashboard:read" || !validUsername(token.username)) {
        return send(res, 401, { error: "La conexión expiró o fue revocada. Vuelve a vincular TECNOVARA." });
      }
      const [profileSnap, dataSnap] = await Promise.all([
        db.ref("perfiles_publicos").child(token.username).get(),
        root.child("data").child(token.username).get()
      ]);
      if (!profileSnap.exists()) return send(res, 404, { error: "No encontramos el perfil vinculado." });
      const profile = profileSnap.val() || {};
      const data = dataSnap.val() || {};
      return send(res, 200, {
        profile: {
          username: profile.username,
          name: profile.name,
          xp: Number(profile.xp) || 0,
          currentStreak: Number(profile.streak) || 0,
          perfectWeeks: Number(profile.perfectWeeks) || 0,
          completedCount: Number(profile.completed) || 0,
          updatedAt: profile.updatedAt || ""
        },
        learning: {
          completedCourses: Array.isArray(data.completedCourses) ? data.completedCourses : [],
          completionDates: data.completionDates && typeof data.completionDates === "object" ? data.completionDates : {},
          todayCourses: Object.keys(data.completionDates || {}).filter(id => data.completionDates[id] === new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())),
          inProgressCourses: Array.isArray(data.inProgressCourses) ? data.inProgressCourses : [],
          lastLearningDate: data.lastLearningDate || "",
          syncedAt: data.syncedAt || ""
        },
        connection: { expiresAt: new Date(token.expiresAt).toISOString(), scope: token.scope }
      });
    }

    if (action === "sync") {
      const username = String(body.username || "").toLowerCase();
      if (!validUsername(username) || !validOwnerKey(body.ownerKey)) {
        return send(res, 400, { error: "No se pudo verificar el perfil." });
      }
      const profileSnap = await db.ref("perfiles_publicos").child(username).get();
      if (!profileSnap.exists() || !owns(profileSnap.val(), body.ownerKey)) {
        return send(res, 403, { error: "No se pudo verificar la propiedad del perfil." });
      }
      const payload = {
        completedCourses: cleanCompleted(body.completedCourses),
        completionDates: cleanCompletionDates(body.completionDates),
        inProgressCourses: cleanProgress(body.inProgressCourses),
        lastLearningDate: cleanDate(body.lastLearningDate),
        syncedAt: new Date().toISOString()
      };
      await root.child("data").child(username).set(payload);
      return send(res, 200, { ok: true, syncedAt: payload.syncedAt });
    }

    if (action === "revoke") {
      const username = String(body.username || "").toLowerCase();
      if (!validUsername(username) || !validOwnerKey(body.ownerKey)) {
        return send(res, 400, { error: "No se pudo verificar el perfil." });
      }
      const profileSnap = await db.ref("perfiles_publicos").child(username).get();
      if (!profileSnap.exists() || !owns(profileSnap.val(), body.ownerKey)) {
        return send(res, 403, { error: "No se pudo verificar la propiedad del perfil." });
      }
      const userTokens = await root.child("users").child(username).get();
      const updates = {};
      Object.keys(userTokens.val() || {}).forEach(tokenHash => {
        updates["tokens/" + tokenHash + "/revokedAt"] = new Date().toISOString();
      });
      if (Object.keys(updates).length) await root.update(updates);
      await root.child("users").child(username).remove();
      return send(res, 200, { ok: true, message: "Se revocaron las conexiones de ChatGPT de este perfil." });
    }

    return send(res, 400, { error: "Acción no válida." });
  } catch (error) {
    console.error("[TECNOVARA ChatGPT Dashboard]", error && error.message ? error.message : "Unknown error");
    return send(res, 500, { error: "No se pudo completar la operación." });
  }
};
