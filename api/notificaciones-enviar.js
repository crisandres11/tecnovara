"use strict";

const admin = require("firebase-admin");
const webpush = require("web-push");

const DATABASE_URL = process.env.FIREBASE_DATABASE_URL;
const SERVICE_ACCOUNT_JSON = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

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
function getLocalParts(zone, now) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(now);
  const values = {};
  parts.forEach(part => { values[part.type] = part.value; });
  return {
    date: values.year + "-" + values.month + "-" + values.day,
    minutes: Number(values.hour) * 60 + Number(values.minute)
  };
}
function isDue(record, local) {
  if (!record || record.enabled !== true || typeof record.hora !== "string") return false;
  if (record.lastProcessedLocalDate === local.date) return false;
  if (record.processingLocalDate === local.date && Number(record.processingUntil) > Date.now()) return false;
  const match = /^(\d{2}):(\d{2})$/.exec(record.hora);
  if (!match) return false;
  return local.minutes >= Number(match[1]) * 60 + Number(match[2]);
}
async function processOne(ref, record, now, webpushClient) {
  const zone = typeof record.zonaHoraria === "string" ? record.zonaHoraria : "America/Santiago";
  let local;
  try { local = getLocalParts(zone, now); }
  catch (error) {
    console.error("[TECNOVARA recordatorio] zona horaria inválida");
    return { processed: false, sent: false, error: true };
  }
  if (!isDue(record, local)) return { processed: false, sent: false, error: false };

  const claim = await ref.transaction(current => {
    if (!isDue(current, local)) return;
    return Object.assign({}, current, {
      processingLocalDate: local.date,
      processingUntil: Date.now() + 10 * 60 * 1000
    });
  });
  if (!claim.committed) return { processed: false, sent: false, error: false };
  const current = claim.snapshot.val();

  if (current.aunqueHayaHecho !== true && current.completedLocalDate === local.date) {
    await ref.update({
      lastProcessedLocalDate: local.date,
      processingLocalDate: null,
      processingUntil: null
    });
    return { processed: true, sent: false, error: false };
  }

  try {
    await webpushClient.sendNotification(current.subscription, JSON.stringify({
      title: "TECNOVARA",
      body: "¡A estudiar! Disfruta y aprovecha nuestros cursos",
      url: "/cursos/"
    }), { TTL: 86400 });
    await ref.update({
      lastProcessedLocalDate: local.date,
      processingLocalDate: null,
      processingUntil: null
    });
    return { processed: true, sent: true, error: false };
  } catch (error) {
    const code = error && (error.statusCode || error.status);
    if (code === 404 || code === 410) {
      await ref.remove();
    } else {
      await ref.update({ processingLocalDate: null, processingUntil: null, lastAttemptAt: Date.now() });
    }
    console.error("[TECNOVARA recordatorio] envío fallido", code || "sin código HTTP");
    return { processed: true, sent: false, error: true };
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método no permitido." });
  }
  const secret = process.env.CRON_SECRET;
  const authorization = req.headers.authorization;
  if (!secret || authorization !== "Bearer " + secret) {
    return res.status(401).json({ error: "No autorizado." });
  }

  try {
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    if (!publicKey || !privateKey) throw new Error("VAPID keys are missing");
    const db = getDb();
    const snapshot = await db.ref("notificaciones/suscripciones").get();
    const all = snapshot.val() || {};
    const client = webpush;
    client.setVapidDetails(process.env.VAPID_SUBJECT || "https://tecnovara.vercel.app/", publicKey, privateKey);

    const entries = Object.entries(all).filter(([, record]) => record && record.enabled === true && record.subscription);
    let processed = 0, sent = 0, skipped = 0, errors = 0;
    const scheduledHeader = req.headers["ce-vssscheduledat"];
    const scheduledDate = typeof scheduledHeader === "string" ? new Date(scheduledHeader) : new Date();
    const scheduleTime = Number.isNaN(scheduledDate.getTime()) ? new Date() : scheduledDate;
    for (let i = 0; i < entries.length; i += 20) {
      const batch = entries.slice(i, i + 20);
      const results = await Promise.all(batch.map(([id, record]) =>
        processOne(db.ref("notificaciones/suscripciones").child(id), record, scheduleTime, client)
          .catch(error => {
            console.error("[TECNOVARA recordatorio] proceso fallido", error && error.message ? error.message : "Unknown error");
            return { processed: false, sent: false, error: true };
          })
      ));
      results.forEach(result => {
        if (result.processed) processed++;
        if (result.sent) sent++;
        if (result.processed && !result.sent && !result.error) skipped++;
        if (result.error) errors++;
      });
    }
    console.info("[TECNOVARA recordatorios]", JSON.stringify({ total: entries.length, processed, sent, skipped, errors }));
    return res.status(200).json({ ok: true, total: entries.length, procesadas: processed, enviadas: sent, omitidas: skipped, errores: errors });
  } catch (error) {
    console.error("[TECNOVARA recordatorios API]", error && error.message ? error.message : "Unknown error");
    return res.status(500).json({ error: "No se pudieron procesar los recordatorios." });
  }
};