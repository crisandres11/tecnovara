/* Botón para compartir — se carga únicamente en las páginas de cursos. */
(function () {
  "use strict";
  if (document.getElementById("tv-share-course")) return;

  var lang = (document.documentElement.lang || "es").toLowerCase();
  var isEnglish = lang.indexOf("en") === 0;
  var isPortuguese = lang.indexOf("pt") === 0;
  var label = isEnglish ? "Share" : (isPortuguese ? "Compartilhar" : "Compartir");
  var copied = isEnglish ? "Course link copied." : (isPortuguese ? "Link do curso copiado." : "Enlace del curso copiado.");
  var failed = isEnglish ? "Could not share automatically. Copy this course link from the address bar." :
    (isPortuguese ? "Não foi possível compartilhar automaticamente. Copie o link do curso na barra de endereço." :
    "No se pudo compartir automáticamente. Copia el enlace del curso desde la barra de direcciones.");

  var button = document.createElement("button");
  button.type = "button";
  button.id = "tv-share-course";
  button.className = "tv-share-course";
  button.setAttribute("aria-label", label);
  button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><path d="m8.7 10.7 6.6-4.4M8.7 13.3l6.6 4.4"></path></svg><span>' + label + '</span>';

  var toast;
  function notify(message) {
    if (!toast) {
      toast = document.createElement("div");
      toast.className = "tv-share-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.hidden = false;
    window.clearTimeout(toast._hideTimer);
    toast._hideTimer = window.setTimeout(function () { toast.hidden = true; }, 3200);
  }

  function copyLink() {
    var url = window.location.href;
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(url).then(function () {
        notify(copied);
      }).catch(function () {
        notify(failed);
      });
    }
    var field = document.createElement("textarea");
    field.value = url;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (error) {}
    field.remove();
    notify(ok ? copied : failed);
    return Promise.resolve();
  }

  button.addEventListener("click", async function () {
    var shareData = {
      title: document.title,
      text: isEnglish ? "Learn for free with TECNOVARA." :
        (isPortuguese ? "Aprenda gratuitamente com a TECNOVARA." : "Aprende gratis con TECNOVARA."),
      url: window.location.href
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (error) {
        if (error && error.name !== "AbortError") await copyLink();
      }
    } else {
      await copyLink();
    }
  });

  document.body.appendChild(button);
})();
