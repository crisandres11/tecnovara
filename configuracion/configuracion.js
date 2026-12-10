(function () {
  "use strict";
  var API = "/api/notificaciones";
  var CONFIG_API = "/api/notificaciones-config";
  var ID_KEY = "tecnovara-push-id";
  var TOKEN_KEY = "tecnovara-push-token";
  var SETTINGS_KEY = "tecnovara-push-settings";
  var COURSE_KEYS = [
    "canva","canva-parte-2","classroom","gmail","gmail-parte-2","gmail-parte-3",
    "google-docs","google-docs-parte-2","google-drive","google-forms","google-meet"
  ];
  var timeInput = document.getElementById("reminder-time");
  var afterCourse = document.getElementById("after-course");
  var activate = document.getElementById("activate");
  var save = document.getElementById("save");
  var disable = document.getElementById("disable");
  var status = document.getElementById("status");
  var active = false;
  var publicKey = "";

  function message(text, error) {
    status.textContent = text;
    status.classList.toggle("error", !!error);
  }
  function timezone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Santiago"; }
    catch (e) { return "America/Santiago"; }
  }
  function dateInZone(zone) {
    var parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    var values = {};
    parts.forEach(function (part) { values[part.type] = part.value; });
    return values.year + "-" + values.month + "-" + values.day;
  }
  function readSettings() {
    return { hora: timeInput.value || "18:00", aunqueHayaHecho: afterCourse.checked, zonaHoraria: timezone() };
  }
  function storeSettings(value) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(value)); } catch (e) {}
  }
  function credentials() {
    try {
      var id = localStorage.getItem(ID_KEY);
      var token = localStorage.getItem(TOKEN_KEY);
      if (id && /^[a-f0-9]{32}$/.test(id) && token && /^[a-f0-9]{64}$/.test(token)) {
        return { id: id, token: token };
      }
    } catch (e) {}
    return null;
  }
  function randomHex(bytes) {
    var values = new Uint8Array(bytes);
    crypto.getRandomValues(values);
    return Array.prototype.map.call(values, function (v) { return v.toString(16).padStart(2, "0"); }).join("");
  }
  function getCredentials() {
    var current = credentials();
    if (current) return current;
    var next = { id: randomHex(16), token: randomHex(32) };
    try {
      localStorage.setItem(ID_KEY, next.id);
      localStorage.setItem(TOKEN_KEY, next.token);
    } catch (e) {
      throw new Error("El navegador no permite guardar los datos de esta suscripción.");
    }
    return next;
  }
  function keyBytes(value) {
    var padding = "=".repeat((4 - value.length % 4) % 4);
    var raw = atob(value.replace(/-/g, "+").replace(/_/g, "/") + padding);
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  async function post(body) {
    var response = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store"
    });
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok) throw new Error(data.error || "No se pudo guardar la configuración.");
    return data;
  }
  async function reportCompletion(id, token) {
    var today = dateInZone(timezone());
    var completed = false;
    try {
      completed = COURSE_KEYS.some(function (course) {
        return localStorage.getItem("tecnovara-curso-completado-" + course) === today;
      });
    } catch (e) {}
    if (completed) await post({ action: "activity", id: id, token: token });
  }
  function showActive(value) {
    active = value;
    activate.hidden = value;
    save.hidden = !value;
    disable.hidden = !value;
  }
  function setBusy(value) {
    [activate, save, disable].forEach(function (button) { button.disabled = value; });
  }

  async function load() {
    try {
      var stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
      if (stored && /^([01]\d|2[0-3]):(00|15|30|45)$/.test(stored.hora)) timeInput.value = stored.hora;
      if (stored) afterCourse.checked = stored.aunqueHayaHecho === true;
    } catch (e) {}
    try {
      var configResponse = await fetch(CONFIG_API, { cache: "no-store" });
      var config = await configResponse.json();
      if (configResponse.ok) publicKey = config.publicKey || "";
    } catch (e) {}
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      message("Este navegador no admite notificaciones web. Puedes seguir usando TECNOVARA normalmente.");
      return;
    }
    var auth = credentials();
    if (!auth) return;
    try {
      var data = await post({ action: "load", id: auth.id, token: auth.token });
      if (data.settings) {
        timeInput.value = data.settings.hora || "18:00";
        afterCourse.checked = data.settings.aunqueHayaHecho === true;
        storeSettings(data.settings);
      }
      var registration = await navigator.serviceWorker.ready;
      var subscription = await registration.pushManager.getSubscription();
      showActive(Boolean(subscription && data.enabled));
      message(subscription && data.enabled ? "Las notificaciones están activadas en este dispositivo." : "Las notificaciones están desactivadas.");
    } catch (e) {
      message("No pudimos recuperar tus preferencias. Puedes volver a activar las notificaciones.", true);
    }
  }

  activate.addEventListener("click", async function () {
    if (!publicKey) { message("El servicio de notificaciones aún no está configurado en el servidor.", true); return; }
    if (Notification.permission === "denied") {
      message("El navegador bloqueó las notificaciones. Cambia el permiso de este sitio en los ajustes del navegador.", true);
      return;
    }
    setBusy(true);
    try {
      var permission = Notification.permission;
      if (permission !== "granted") permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error("No se concedió permiso para mostrar notificaciones.");
      var registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      var subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes(publicKey)
        });
      }
      var auth = getCredentials();
      var settings = readSettings();
      storeSettings(settings);
      await post({
        action: "subscribe", id: auth.id, token: auth.token,
        subscription: subscription.toJSON(), hora: settings.hora,
        zonaHoraria: settings.zonaHoraria, aunqueHayaHecho: settings.aunqueHayaHecho
      });
      await reportCompletion(auth.id, auth.token);
      showActive(true);
      message("¡Listo! Recibirás recordatorios diarios en el horario elegido.");
    } catch (error) {
      message(error.message || "No se pudo activar la notificación.", true);
    } finally { setBusy(false); }
  });

  save.addEventListener("click", async function () {
    var auth = credentials();
    if (!auth) return;
    setBusy(true);
    try {
      var settings = readSettings();
      storeSettings(settings);
      await post({
        action: "update", id: auth.id, token: auth.token,
        hora: settings.hora, zonaHoraria: settings.zonaHoraria,
        aunqueHayaHecho: settings.aunqueHayaHecho, enabled: true
      });
      message("Tus preferencias se guardaron correctamente.");
    } catch (error) { message(error.message, true); }
    finally { setBusy(false); }
  });

  disable.addEventListener("click", async function () {
    var auth = credentials();
    setBusy(true);
    try {
      var registration = await navigator.serviceWorker.ready;
      var subscription = await registration.pushManager.getSubscription();
      if (subscription) await subscription.unsubscribe();
      if (auth) await post({ action: "unsubscribe", id: auth.id, token: auth.token });
      try { localStorage.removeItem(ID_KEY); localStorage.removeItem(TOKEN_KEY); } catch (e) {}
      showActive(false);
      message("Notificaciones desactivadas. Puedes volver a activarlas cuando quieras.");
    } catch (error) { message(error.message || "No se pudieron desactivar las notificaciones.", true); }
    finally { setBusy(false); }
  });

  load();
})();