(() => {
  "use strict";
  const form = document.getElementById("opinion-form");
  if (!form) return;

  const ratingInput = document.getElementById("rating");
  const ratingHint = document.getElementById("rating-hint");
  const starButtons = [...document.querySelectorAll(".star-button")];
  const comment = document.getElementById("comment");
  const charCount = document.getElementById("char-count");
  const filter = document.getElementById("course-filter");
  const emptyState = document.getElementById("empty-state");
  const opinionList = document.getElementById("opinion-list");
  const opinionCount = document.getElementById("opinion-count");

  const ratingLabels = {
    1: "No me gustó",
    2: "Podría mejorar",
    3: "Está bien",
    4: "Muy buen curso",
    5: "¡Excelente curso!"
  };

  function selectRating(value) {
    ratingInput.value = String(value);
    starButtons.forEach((button) => {
      const active = Number(button.dataset.value) <= value;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(Number(button.dataset.value) === value));
    });
    ratingHint.textContent = ratingLabels[value] || "Selecciona una puntuación";
  }

  starButtons.forEach((button) => {
    button.addEventListener("click", () => selectRating(Number(button.dataset.value)));
    button.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const current = Number(ratingInput.value || 0);
      const next = Math.min(5, Math.max(1, current + (event.key === "ArrowRight" ? 1 : -1)));
      selectRating(next);
      starButtons[next - 1].focus();
    });
  });

  comment.addEventListener("input", () => {
    charCount.textContent = comment.value.length + " / 500";
  });

  filter.addEventListener("change", () => {
    // El filtrado se conectará a las opiniones aprobadas cuando el backend esté listo.
    const selected = filter.value;
    const cards = [...opinionList.querySelectorAll("[data-course]")];
    let visible = 0;
    cards.forEach((card) => {
      const show = selected === "todos" || card.dataset.course === selected;
      card.hidden = !show;
      if (show) visible++;
    });
    emptyState.hidden = visible > 0;
    opinionCount.textContent = visible + (visible === 1 ? " publicada" : " publicadas");
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    // No se envía nada hasta que exista el endpoint seguro de moderación.
    document.getElementById("form-status").textContent =
      "El envío todavía no está habilitado. Tus datos no se han enviado ni guardado.";
  });

  // Punto de integración futuro: renderizar únicamente registros aprobados
  // obtenidos desde el endpoint público; nunca insertar HTML recibido sin escapar.
  window.TECNOVARA_OPINIONES = {
    renderPublished(items) {
      opinionList.replaceChildren();
      const safeItems = Array.isArray(items) ? items : [];
      safeItems.forEach((item) => {
        const card = document.createElement("article");
        card.className = "opinion-card";
        card.dataset.course = String(item.curso || "");
        const head = document.createElement("div");
        head.className = "opinion-card-head";
        const author = document.createElement("span");
        author.className = "opinion-author";
        author.textContent = item.alias ? String(item.alias) : "Anónimo";
        const date = document.createElement("time");
        date.className = "opinion-date";
        date.textContent = item.fecha_publicacion ? new Date(item.fecha_publicacion).toLocaleDateString("es-CL", {day:"numeric",month:"long",year:"numeric"}) : "";
        head.append(author, date);
        const stars = document.createElement("div");
        stars.className = "opinion-stars";
        stars.setAttribute("aria-label", String(item.estrellas || 0) + " de 5 estrellas");
        stars.textContent = "★".repeat(Math.max(0, Math.min(5, Number(item.estrellas) || 0))) + "☆".repeat(5 - Math.max(0, Math.min(5, Number(item.estrellas) || 0)));
        const body = document.createElement("p");
        body.className = "opinion-text";
        body.textContent = String(item.comentario || "");
        card.append(head, stars, body);
        opinionList.append(card);
      });
      filter.dispatchEvent(new Event("change"));
    }
  };
})();