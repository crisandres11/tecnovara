(function () {
  "use strict";
  var script = document.currentScript;
  var course = script && script.getAttribute("data-course");
  var success = document.getElementById("ok");
  if (!course || !success || success.classList.contains("hide")) return;

  function currentDate(zone) {
    var parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date());
    var data = {};
    parts.forEach(function (part) { data[part.type] = part.value; });
    return data.year + "-" + data.month + "-" + data.day;
  }
  function sendActivity() {
    var id, token;
    try {
      id = localStorage.getItem("tecnovara-push-id");
      token = localStorage.getItem("tecnovara-push-token");
    } catch (e) { return; }
    if (!id || !token) return;
    fetch("/api/notificaciones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "activity", id: id, token: token }),
      keepalive: true,
      cache: "no-store"
    }).catch(function () {});
  }

  try {
    var key = "tecnovara-curso-completado-" + course;
    var zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Santiago";
    var today = currentDate(zone);
    var completedDate = localStorage.getItem(key);
    if (!completedDate) {
      completedDate = today;
      localStorage.setItem(key, completedDate);
    }
    if (completedDate === today) sendActivity();
  } catch (e) {}
})();