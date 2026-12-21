(function () {
  "use strict";
  var script = document.currentScript;
  var course = script && script.getAttribute("data-course");
  var success = document.getElementById("ok");
  if (!course || !success || success.classList.contains("hide")) return;

  var STREAK_KEY = "tecnovara-racha";
  function currentDate(zone) {
    var parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    var data = {};
    parts.forEach(function (part) { data[part.type] = part.value; });
    return data.year + "-" + data.month + "-" + data.day;
  }
  function dayDifference(from, to) {
    return Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86400000);
  }
  function registerStreakDay(today) {
    var state;
    try { state = JSON.parse(localStorage.getItem(STREAK_KEY) || "null"); } catch (e) { state = null; }
    if (!state || typeof state !== "object") {
      state = { version: 1, currentStreak: 0, bestStreak: 0, lastCompletedDate: null, perfectWeeks: 0, lastPerfectMilestone: 0 };
    }
    if (state.lastCompletedDate === today) return state;
    var gap = state.lastCompletedDate ? dayDifference(state.lastCompletedDate, today) : null;
    if (gap === 1) state.currentStreak = Math.max(0, Number(state.currentStreak) || 0) + 1;
    else state.currentStreak = 1;
    state.bestStreak = Math.max(Number(state.bestStreak) || 0, state.currentStreak);
    var milestone = Math.floor(state.currentStreak / 7);
    state.perfectWeeks = Math.max(Number(state.perfectWeeks) || 0, milestone);
    state.lastPerfectMilestone = Math.max(Number(state.lastPerfectMilestone) || 0, milestone);
    state.lastCompletedDate = today;
    state.lastCourse = course;
    state.updatedAt = new Date().toISOString();
    try { localStorage.setItem(STREAK_KEY, JSON.stringify(state)); } catch (e) {}
    return state;
  }
  function sendActivity() {
    var id, token;
    try { id = localStorage.getItem("tecnovara-push-id"); token = localStorage.getItem("tecnovara-push-token"); } catch (e) { return; }
    if (!id || !token) return;
    fetch("/api/notificaciones", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "activity", id: id, token: token }),
      keepalive: true, cache: "no-store"
    }).catch(function () {});
  }
  try {
    var zone = "America/Santiago";
    var today = currentDate(zone);
    registerStreakDay(today);
    var key = "tecnovara-curso-completado-" + course;
    if (!localStorage.getItem(key)) localStorage.setItem(key, today);
    sendActivity();
  } catch (e) {}
})();