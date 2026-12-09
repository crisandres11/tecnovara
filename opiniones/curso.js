(() => {
  "use strict";
  const root = document.querySelector("[data-course-opinions]");
  if (!root) return;
  const courseId = root.dataset.courseOpinions;
  const courseTitle = root.dataset.courseTitle || "este curso";
  if (!/^[a-z0-9-]+$/.test(courseId)) return;

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const section = el("div", "course-opinions-inner");
  const heading = el("div", "course-opinions-heading");
  const headingCopy = el("div");
  headingCopy.append(el("p", "course-opinions-eyebrow", "EXPERIENCIAS REALES"), el("h2", "", "Opiniones del curso"));
  const allLink = el("a", "course-opinions-all", "Ver todas las opiniones");
  allLink.href = "/opiniones/";
  heading.append(headingCopy, allLink);

  const summary = el("div", "course-opinions-summary");
  summary.hidden = true;
  const average = el("strong", "course-opinions-average", "—");
  const summaryText = el("div", "course-opinions-summary-text");
  const stars = el("span", "course-opinions-stars", "☆☆☆☆☆");
  stars.setAttribute("aria-label", "Sin valoraciones");
  const count = el("span", "course-opinions-count", "Aún no hay opiniones publicadas.");
  summaryText.append(stars, count);
  summary.append(average, summaryText);

  const list = el("div", "course-opinions-list");
  const empty = el("p", "course-opinions-empty", "Todavía no hay opiniones publicadas para este curso. Si ya lo has realizado, puedes compartir tu experiencia.");
  const formCard = el("div", "course-opinions-form-card");
  const formTitle = el("h3", "", "Comparte tu experiencia");
  const formIntro = el("p", "course-opinions-intro", "Tu opinión será revisada antes de aparecer públicamente. El alias es opcional.");
  const form = el("form", "course-opinions-form");
  const aliasLabel = el("label", "course-opinions-label", "Nombre o alias (opcional)");
  const alias = el("input");
  alias.type = "text"; alias.name = "alias"; alias.maxLength = 25; alias.autocomplete = "off";
  alias.placeholder = "Puedes participar como anónimo";
  aliasLabel.append(alias);
  const ratingLabel = el("fieldset", "course-opinions-rating");
  const legend = el("legend", "course-opinions-label", "Tu puntuación");
  const ratingButtons = el("div", "course-opinions-rating-buttons");
  let selectedRating = 0;
  const ratingStatus = el("p", "course-opinions-hint", "Selecciona de 1 a 5 estrellas.");
  const buttons = [];
  for (let i = 1; i <= 5; i++) {
    const b = el("button", "course-opinions-star", "★");
    b.type = "button";
    b.setAttribute("aria-label", i + (i === 1 ? " estrella" : " estrellas"));
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => {
      selectedRating = i;
      buttons.forEach((item, index) => {
        item.classList.toggle("is-active", index < i);
        item.setAttribute("aria-pressed", String(index + 1 === i));
      });
      ratingStatus.textContent = i + (i === 1 ? " estrella" : " estrellas") + " seleccionadas.";
    });
    buttons.push(b); ratingButtons.append(b);
  }
  ratingLabel.append(legend, ratingButtons, ratingStatus);
  const commentLabel = el("label", "course-opinions-label", "Escribe tu opinión");
  const comment = el("textarea");
  comment.name = "comentario"; comment.required = true; comment.maxLength = 500; comment.rows = 4;
  comment.placeholder = "¿Qué aprendiste? ¿Qué te pareció el curso? ¿Qué mejorarías?";
  const commentMeta = el("span", "course-opinions-meta", "0 / 500");
  comment.addEventListener("input", () => commentMeta.textContent = comment.value.length + " / 500");
  commentLabel.append(comment, commentMeta);
  const honeypot = el("div", "course-opinions-honeypot");
  const trapLabel = el("label", "", "No completar");
  const trap = el("input"); trap.name = "website"; trap.type = "text"; trap.autocomplete = "off"; trap.tabIndex = -1;
  trapLabel.append(trap); honeypot.append(trapLabel);
  const status = el("p", "course-opinions-status", "No compartas datos personales ni información de contacto.");
  const submit = el("button", "course-opinions-submit", "Enviar opinión");
  submit.type = "submit";
  form.append(aliasLabel, ratingLabel, commentLabel, honeypot, submit, status);
  formCard.append(formTitle, formIntro, form);
  section.append(heading, summary, list, empty, formCard);
  root.replaceChildren(section);

  const formatDate = value => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("es-CL", {day:"numeric", month:"long", year:"numeric"});
  };

  function updateCourseSchema(items) {
    const nodes = document.querySelectorAll('script[type="application/ld+json"]');
    nodes.forEach(node => {
      try {
        const data = JSON.parse(node.textContent);
        if (!data || data["@type"] !== "Course") return;
        if (!items.length) {
          delete data.aggregateRating;
        } else {
          const total = items.reduce((sum, item) => sum + Number(item.estrellas), 0);
          data.aggregateRating = {
            "@type": "AggregateRating",
            ratingValue: (total / items.length).toFixed(1),
            ratingCount: items.length,
            reviewCount: items.length,
            bestRating: 5,
            worstRating: 1
          };
        }
        node.textContent = JSON.stringify(data);
      } catch (_) {}
    });
  }

  function render(items) {
    const total = items.length;
    list.replaceChildren();
    summary.hidden = total === 0;
    if (!total) {
      average.textContent = "—";
      stars.textContent = "☆☆☆☆☆";
      count.textContent = "Aún no hay opiniones publicadas.";
      empty.hidden = false;
      updateCourseSchema([]);
      return;
    }
    empty.hidden = true;
    const sum = items.reduce((value, item) => value + Number(item.estrellas), 0);
    const avg = sum / total;
    average.textContent = avg.toFixed(1).replace(".", ",");
    stars.textContent = "★".repeat(Math.round(avg)) + "☆".repeat(5 - Math.round(avg));
    stars.setAttribute("aria-label", "Promedio de " + avg.toFixed(1) + " sobre 5 estrellas");
    count.textContent = total + (total === 1 ? " opinión publicada" : " opiniones publicadas");
    items.forEach(item => {
      const card = el("article", "course-opinion-card");
      const top = el("div", "course-opinion-card-top");
      top.append(el("strong", "", item.alias ? String(item.alias) : "Anónimo"), el("time", "", formatDate(item.fecha_publicacion)));
      const score = Math.max(1, Math.min(5, Number(item.estrellas) || 0));
      const rating = el("div", "course-opinions-stars course-opinion-card-stars", "★".repeat(score) + "☆".repeat(5 - score));
      rating.setAttribute("aria-label", score + " de 5 estrellas");
      card.append(top, rating, el("p", "course-opinion-comment", String(item.comentario || "")));
      list.append(card);
    });
    updateCourseSchema(items);
  }

  async function load() {
    try {
      const response = await fetch("/api/opiniones", {headers:{"Accept":"application/json"}, cache:"no-store"});
      if (!response.ok) throw new Error("No se pudieron cargar las opiniones.");
      const data = await response.json();
      const items = Array.isArray(data.opiniones) ? data.opiniones.filter(item => item && item.curso === courseId) : [];
      render(items);
    } catch (_) {
      summary.hidden = true;
      empty.hidden = false;
      empty.textContent = "No pudimos cargar las opiniones en este momento. Inténtalo más tarde.";
    }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (!Number.isInteger(selectedRating) || selectedRating < 1 || selectedRating > 5) {
      status.textContent = "Selecciona una puntuación de 1 a 5 estrellas.";
      return;
    }
    submit.disabled = true;
    submit.textContent = "Enviando…";
    status.textContent = "Enviando tu opinión para revisión…";
    try {
      const response = await fetch("/api/opiniones", {
        method: "POST",
        headers: {"Content-Type":"application/json", "Accept":"application/json"},
        body: JSON.stringify({
          curso: courseId,
          alias: alias.value,
          comentario: comment.value,
          estrellas: selectedRating,
          website: trap.value
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "No pudimos enviar tu opinión.");
      form.reset();
      selectedRating = 0;
      buttons.forEach(button => { button.classList.remove("is-active"); button.setAttribute("aria-pressed", "false"); });
      ratingStatus.textContent = "Selecciona de 1 a 5 estrellas.";
      commentMeta.textContent = "0 / 500";
      status.textContent = data.mensaje || "¡Gracias! Tu opinión quedó pendiente de revisión.";
    } catch (error) {
      status.textContent = error.message || "No pudimos enviar tu opinión. Inténtalo más tarde.";
    } finally {
      submit.disabled = false;
      submit.textContent = "Enviar opinión";
    }
  });

  load();
})();