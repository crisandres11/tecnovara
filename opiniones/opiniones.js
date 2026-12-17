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
  const submitButton = form.querySelector(".submit-button");
  const formStatus = document.getElementById("form-status");

  const courseNames = {
    "canva": "Canva",
    "canva-parte-2": "Canva · Parte 2",
    "gmail": "Gmail",
    "gmail-parte-2": "Gmail · Parte 2",
    "gmail-parte-3": "Gmail · Parte 3",
    "google-forms": "Google Forms",
    "google-docs": "Google Docs",
    "google-docs-parte-2": "Google Docs · Parte 2",
    "google-meet": "Google Meet",
    "classroom": "Google Classroom",
    "google-drive": "Google Drive",
    "gemini-notebook": "Gemini Notebook",
    "adultos-gmail": "Adultos mayores · Gmail",
    "adultos-meet": "Adultos mayores · Google Meet",
    "zoom": "Zoom: Cómo entrar a una reunión"
  };

  const ratingLabels = {
    1: "No me gustó",
    2: "Podría mejorar",
    3: "Está bien",
    4: "Muy buen curso",
    5: "¡Excelente curso!"
  };

  function selectRating(value) {
    ratingInput.value = value ? String(value) : "";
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

  function applyFilter() {
    const selected = filter.value;
    const cards = [...opinionList.querySelectorAll("[data-course]")];
    let visible = 0;
    cards.forEach((card) => {
      const show = selected === "todos" || card.dataset.course === selected;
      card.hidden = !show;
      if (show) visible++;
    });
    const totalPublished = cards.length;
    emptyState.hidden = visible > 0;
    if (visible === 0) {
      const title = emptyState.querySelector("h3");
      const description = emptyState.querySelector("p");
      if (totalPublished > 0) {
        title.textContent = "Aún no hay opiniones para este curso";
        description.textContent = "Todavía no hay experiencias publicadas para este curso. Puedes seleccionar otro curso para ver sus opiniones.";
      } else {
        title.textContent = "Las primeras opiniones están por llegar";
        description.textContent = "Aquí aparecerán las experiencias aprobadas de quienes aprenden con TECNOVARA. No mostramos comentarios inventados.";
      }
    }
    opinionCount.textContent = visible + (visible === 1 ? " publicada" : " publicadas");
  }

  filter.addEventListener("change", applyFilter);

  const requestedCourse = new URLSearchParams(window.location.search).get("curso");
  if (requestedCourse && courseNames[requestedCourse]) {
    filter.value = requestedCourse;
    document.getElementById("course").value = requestedCourse;
  }

  const summaryCard = document.getElementById("opinion-summary");
  const summaryAverage = document.getElementById("summary-average");
  const summaryStars = document.getElementById("summary-stars");
  const summaryTotal = document.getElementById("summary-total");
  const summaryCaption = document.getElementById("summary-caption");
  const summaryBars = document.getElementById("summary-bars");

  function renderSummary(summary) {
    const total = summary && Number(summary.total) ? Number(summary.total) : 0;
    if (!summaryCard) return;
    summaryCard.hidden = total === 0;
    if (!total) return;

    const counts = [1, 2, 3, 4, 5].map(score => Number(summary.distribucion && summary.distribucion[score]) || 0);
    const average = Number(summary.promedio) || 0;
    summaryAverage.textContent = average.toFixed(1).replace(".", ",");
    summaryStars.textContent = "★".repeat(Math.round(average)) + "☆".repeat(5 - Math.round(average));
    summaryStars.setAttribute("aria-label", "Promedio de " + average.toFixed(1) + " de 5 estrellas");
    summaryTotal.textContent = total + (total === 1 ? " valoración registrada" : " valoraciones registradas");
    summaryCaption.textContent = "Promedio general de " + average.toFixed(1).replace(".", ",") + " sobre 5";

    summaryBars.replaceChildren();
    for (let score = 5; score >= 1; score -= 1) {
      const count = counts[score - 1];
      const row = document.createElement("div");
      row.className = "summary-bar-row";
      const label = document.createElement("span");
      label.className = "summary-bar-label";
      label.textContent = score + " ★";
      const track = document.createElement("div");
      track.className = "summary-bar-track";
      const fill = document.createElement("span");
      fill.className = "summary-bar-fill";
      fill.style.width = (count / total * 100) + "%";
      track.append(fill);
      const value = document.createElement("span");
      value.className = "summary-bar-value";
      value.textContent = String(count);
      row.append(label, track, value);
      summaryBars.append(row);
    }
  }

  function renderPublished(items, summary) {
    opinionList.replaceChildren();
    const safeItems = Array.isArray(items) ? items : [];
    renderSummary(summary);
    safeItems.forEach((item) => {
      const card = document.createElement("article");
      card.className = "opinion-card";
      card.dataset.course = String(item.curso || "");
      const head = document.createElement("div");
      head.className = "opinion-card-head";
      const author = document.createElement("span");
      author.className = "opinion-author";
      author.textContent = item.alias ? String(item.alias) : "Anónimo";
      const course = document.createElement("span");
      course.className = "opinion-course";
      course.textContent = courseNames[item.curso] || "Curso TECNOVARA";
      const date = document.createElement("time");
      date.className = "opinion-date";
      date.textContent = item.fecha_publicacion
        ? new Date(item.fecha_publicacion).toLocaleDateString("es-CL", {day:"numeric",month:"long",year:"numeric"})
        : "";
      head.append(author, course, date);

      const stars = document.createElement("div");
      stars.className = "opinion-stars";
      const score = Math.max(0, Math.min(5, Number(item.estrellas) || 0));
      stars.setAttribute("aria-label", score + " de 5 estrellas");
      stars.textContent = "★".repeat(score) + "☆".repeat(5 - score);

      const body = document.createElement("p");
      body.className = "opinion-text";
      body.textContent = String(item.comentario || "");
      card.append(head, stars, body);
      opinionList.append(card);
    });
    applyFilter();
  }

  async function loadPublished() {
    try {
      const response = await fetch("/api/opiniones", {
        method: "GET",
        headers: { "Accept": "application/json" },
        cache: "no-store"
      });
      if (!response.ok) throw new Error("No se pudieron cargar las opiniones.");
      const data = await response.json();
      renderPublished(data.opiniones, data.resumen_general);
    } catch {
      emptyState.hidden = false;
      emptyState.querySelector("h3").textContent = "No pudimos cargar las opiniones";
      emptyState.querySelector("p").textContent = "Inténtalo nuevamente más tarde.";
      opinionCount.textContent = "No disponible";
    }
  }

  function getVisitorUid() {
    const key = "tecnovara-uid";
    try {
      let value = localStorage.getItem(key);
      if (!value || !/^[a-z0-9]{8,32}$/i.test(value)) {
        const bytes = new Uint8Array(12);
        crypto.getRandomValues(bytes);
        value = Array.from(bytes, byte => "abcdefghijklmnopqrstuvwxyz0123456789"[byte % 36]).join("");
        localStorage.setItem(key, value);
      }
      return value;
    } catch (_) {
      return "anon" + Math.random().toString(36).slice(2, 10);
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!form.reportValidity()) return;
    const estrellas = Number(ratingInput.value);
    if (!Number.isInteger(estrellas) || estrellas < 1 || estrellas > 5) {
      formStatus.textContent = "Selecciona una puntuación de 1 a 5 estrellas.";
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Enviando…";
    formStatus.textContent = "Estamos enviando tu opinión de forma segura.";

    const payload = {
      curso: document.getElementById("course").value,
      alias: document.getElementById("alias").value,
      estrellas,
      comentario: comment.value.trim(),
      uid: getVisitorUid(),
      website: form.elements.website.value
    };

    try {
      const response = await fetch("/api/opiniones", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "No pudimos recibir tu opinión.");

      form.reset();
      selectRating(0);
      charCount.textContent = "0 / 500";
      formStatus.textContent = data.mensaje || "Opinión recibida. Se revisará antes de publicarse.";
      await loadPublished();
    } catch (error) {
      formStatus.textContent = error.message || "No pudimos enviar tu opinión. Inténtalo más tarde.";
    } finally {
      submitButton.disabled = false;
      submitButton.innerHTML = 'Enviar opinión <span aria-hidden="true">→</span>';
    }
  });

  window.TECNOVARA_OPINIONES = { renderPublished };
  loadPublished();
})();
