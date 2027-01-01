const V = "tecnovara-v40";
const PRE = [
  /* ---------- Spanish ---------- */
  "/adultosmayores/cursos/", "/adultosmayores/gmail/", "/adultosmayores/google-meet/", "/adultosmayores/google-docs/", "/adultosmayores/google-docs/logrado/",
  "/", "/perfil/", "/en/profile/", "/cursos/", "/contacto/", "/reportar/", "/noticias/", "/noticias/tecnovara1",
  "/clase/", "/prueba/", "/pase/", "/historia/",

  "/cursodepaginaweb/",
  "/cursodeclassroom/seccion2/",
  "/cursodecanva/", "/cursodecanva/logrado/",
  "/cursodecanva/parte2/", "/cursodecanva/parte2/logrado/",
  "/cursodegmail/", "/cursodegmail/logrado/",
  "/cursodegmail/parte2/", "/cursodegmail/parte2/logrado/",
  "/cursodegmail/parte3/", "/cursodegmail/parte3/logrado/",
  "/cursodegoogleforms/", "/cursodegoogleforms/logrado/",
  "/cursodegoogledocs/", "/cursodegoogledocs/logrado/",
  "/cursodegoogledocs/seccion2/parte2/", "/cursodegoogledocs/seccion2/parte2/logrado/",
  "/cursodegoogledocs/seccion2/parte3/", "/cursodegoogledocs/seccion2/parte3/logrado/",
  "/cursodegooglemeet/", "/cursodegooglemeet/logrado/",
  "/cursodeclassroom/", "/cursodeclassroom/logrado/",
  "/cursodegemininotebook/", "/cursodegemininotebook/logrado/",
  "/cursodegoogledrive/seccion2/parte1/", "/cursodegoogledrive/seccion2/parte1/logrado/",
  "/cursodezoom/seccion2/", "/cursodechatgpt/resumir-documento/", "/cursodechatgpt/resumir-documento/logrado/",
  "/cursodespotify/", "/cursodespotify/logrado/",

  "/pt/", "/pt/cursos/", "/pt/noticias/", "/pt/noticias/2027-ano-novo.html", "/noticias/2027-ano-nuevo.html", "/en/news/2027-new-year.html", "/assets/glass-global.css",

  /* ---------- English ---------- */
  "/en/", "/en/courses/", "/en/courses/part2/",
  "/en/older-adults/courses/", "/en/older-adults/google-docs/", "/en/older-adults/google-docs/logrado/",
  "/en/chatgptcourse/summarize-document/", "/en/chatgptcourse/summarize-document/logrado/",
  "/en/spotifycourse/", "/en/spotifycourse/completed/",
  "/en/contact/", "/en/news/", "/en/news/tecnovara1", "/en/history/",

  "/en/canvacourse/", "/en/canvacourse/logrado/",
  "/en/canvacourse/part2/", "/en/canvacourse/part2/logrado/",
  "/en/gmailcourse/", "/en/gmailcourse/logrado/",
  "/en/gmailcourse/part2/", "/en/gmailcourse/part2/logrado/",
  "/en/gmailcourse/part3/", "/en/gmailcourse/part3/logrado/",
  "/en/googleformscourse/", "/en/googleformscourse/logrado/",
  "/en/googledocscourse/", "/en/googledocscourse/logrado/",
  "/en/googledocscourse/section2/part2/", "/en/googledocscourse/section2/part2/logrado/",
  "/en/googledocscourse/section2/part3/", "/en/googledocscourse/section2/part3/logrado/",
  "/en/googlemeetcourse/", "/en/googlemeetcourse/logrado/",
  "/en/classroomcourse/", "/en/classroomcourse/logrado/",
  "/en/gemininotebookcourse/", "/en/gemininotebookcourse/logrado/",
  "/en/googledrivecourse/section2/part1/", "/en/googledrivecourse/section2/part1/logrado/",

  "/en/older-adults/",
  "/en/older-adults/courses/",
  "/en/older-adults/gmail/",
  "/en/older-adults/google-meet/",
  "/en/opinions/",
  "/en/report/",
  "/en/zoomcourse/section2/",
  "/en/websitecourse/",
  "/en/canvacourse/logrado/",
  "/en/canvacourse/part2/logrado/",
  "/en/gmailcourse/logrado/",
  "/en/gmailcourse/part2/logrado/",
  "/en/gmailcourse/part3/logrado/",
  "/en/googleformscourse/logrado/",
  "/en/googlemeetcourse/logrado/",
  "/en/classroomcourse/logrado/",
  "/en/gemininotebookcourse/logrado/",
  "/en/googledocscourse/logrado/",
  "/en/googledocscourse/section2/part2/logrado/",
  "/en/googledrivecourse/section2/part1/logrado/",

  /* ---------- shared assets ---------- */
  "/favicon.ico", "/valoraciones.js", "/ratings.js",
  "/assets/compartir-curso.css", "/assets/compartir-curso.js",
  "/configuracion/", "/configuracion/configuracion.css", "/configuracion/configuracion.js",
  "/notificaciones/actividad.js",
  "/assets/Engranaje.png", "/assets/AddFriend.png", "/assets/Inshig.png",
  "/perfil/perfil.css", "/perfil/perfil.js", "/en/profile/profile.js",
  "/tecnotin.css", "/tecnotin.js", "/aprendizaje/", "/aprendizaje/cursoshechos/", "/aprendizaje/quiz/", "/en/learning/", "/en/learning/quiz/", "/assets/Tecnotin.png",
  "/assets/Star.png", "/assets/StarNoColor.png", "/assets/Home.png",
  "/assets/Pick.mp3", "/assets/Click.mp3", "/assets/GDG.webp", "/assets/MF.png", "/assets/Exit.png",
  "/assets/icon-192.png", "/assets/icon-512.png",
  "/assets/Canva.png", "/assets/Gmail.webp", "/assets/Canva1.png", "/assets/Canva2.png",
  "/assets/CanvaPanel.png", "/assets/CanvaTama%C3%B1o.png", "/assets/CanvaColor.png", "/assets/CanvaCreado.png",
  "/assets/Gmail1.png", "/assets/Gmail2.png", "/assets/Gmail3.png", "/assets/Gmail4.png",
  "/assets/Canva_2_1.png", "/assets/Canva_2_2.png", "/assets/Canva_2_3.png",
  "/assets/Gmail_3_1.png", "/assets/Gmail_3_2.png", "/assets/Gmail_3_3.png", "/assets/Gmail_3_4.png", "/assets/Gmail_3_5.png",
  "/assets/GmailP2.png", "/assets/GmailP3.png",
  "/assets/GoogleMeet1.png", "/assets/GoogleMeet2.png", "/assets/GoogleMeet3.png", "/assets/GoogleMeet4.png",
  "/assets/Classroom1.png", "/assets/Classroom2.png", "/assets/Classroom3.png",
  "/assets/GoogleDocs1.png", "/assets/GoogleDocs2.png", "/assets/GoogleDocs3.png",
  "/assets/GoogleDocs_2_2_1.png", "/assets/GoogleDocs_2_2_2.png",
  "/assets/GoogleForms.png", "/assets/GoogleForms1.png", "/assets/GoogleForms2.png",
  "/assets/GoogleForms3.png", "/assets/GoogleForms4.png", "/assets/GoogleForms5.png",
  "/assets/Android.webp",
  "/assets/Correct.mp3"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(V)
      .then(function (c) { return Promise.allSettled(PRE.map(function (u) { return c.add(u); })); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); })); })
      .then(function () { return self.clients.claim(); })
  );
});

function unavailableResponse() {
  return new Response("Recurso no disponible sin conexión.", {
    status: 503,
    statusText: "Service Unavailable",
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
  });
}

function save(req, res) {
  if (res && res.ok && !res.redirected) {
    var cp = res.clone();
    /* Cache writes are best-effort: they must never break the response. */
    caches.open(V)
      .then(function (c) { return c.put(req, cp); })
      .catch(function () {});
  }
  return res;
}

/* Display server-sent Web Push notifications, even when TECNOVARA is closed. */
self.addEventListener("push", function (event) {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (error) {
    payload = { body: event.data ? event.data.text() : "" };
  }
  const title = typeof payload.title === "string" ? payload.title : "TECNOVARA";
  const options = {
    body: typeof payload.body === "string" ? payload.body : "¡A estudiar! Disfruta y aprovecha nuestros cursos",
    icon: "/assets/icon-192.png",
    badge: "/assets/icon-192.png",
    data: { url: typeof payload.url === "string" && payload.url.startsWith("/") ? payload.url : "/cursos/" }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  const requested = event.notification.data && event.notification.data.url;
  const safePath = typeof requested === "string" && requested.startsWith("/") && !requested.startsWith("//")
    ? requested : "/cursos/";
  const target = new URL(safePath, self.location.origin).href;
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (windows) {
      for (const client of windows) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          if ("navigate" in client) client.navigate(target);
          return client.focus();
        }
      }
      return clients.openWindow(target);
    })
  );
});

self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET" || r.headers.has("range")) return;
  var u = new URL(r.url);
  if (u.origin !== location.origin) return; /* don't touch external services */

  /* API requests must always go directly to the network, never Cache Storage. */
  if (u.pathname === "/api" || u.pathname.startsWith("/api/")) return;

  /* Opinion pages and assets must always use the latest deployed version. */
  if (u.pathname === "/opiniones" || u.pathname.startsWith("/opiniones/")) return;

  /* Private administration pages must not be stored in the offline cache. */
  if (u.pathname === "/admin-reportes" || u.pathname.startsWith("/admin-reportes/") || u.pathname === "/admin-verificacion" || u.pathname.startsWith("/admin-verificacion/")) return;

  /* Settings and notification activity must always use current deployed code. */
  if (u.pathname === "/configuracion" || u.pathname.startsWith("/configuracion/") || u.pathname.startsWith("/notificaciones/")) return;

  /* /prueba/curso/ID is not a file: serve /prueba/ which reads the address
     (same behaviour for /en/test/course/ID) */
  if (r.mode === "navigate" && (/^\/prueba\/[^\/]+\/[^\/]+\/?$/.test(u.pathname) || /^\/en\/test\/[^\/]+\/[^\/]+\/?$/.test(u.pathname))) {
    var fallback = u.pathname.startsWith("/en/") ? "/en/test/" : "/prueba/";
    e.respondWith(
      fetch(fallback).then(function (res) { return save(new Request(fallback), res); })
        .catch(function () {
          return caches.match(fallback).then(function (m) { return m || unavailableResponse(); });
        })
    );
    return;
  }

  /* Pages and config.js: network first, fall back to cache */
  if (r.mode === "navigate" || u.pathname.endsWith("config.js")) {
    e.respondWith(
      fetch(r).then(function (res) { return save(r, res); })
        .catch(function () {
          return caches.match(r).then(function (m) {
            if (m) return m;
            return caches.match(u.pathname.startsWith("/en/") ? "/en/" : "/")
              .then(function (home) { return home || unavailableResponse(); });
          });
        })
    );
    return;
  }

  /* Images and everything else: cache first, update in background */
  e.respondWith(
    caches.match(r).then(function (m) {
      var net = fetch(r).then(function (res) { return save(r, res); }).catch(function () { return m || unavailableResponse(); });
      return m || net;
    })
  );
});
