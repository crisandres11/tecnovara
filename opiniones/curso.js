(() => {
  "use strict";
  const root = document.querySelector("[data-course-opinions]");
  if (!root) return;
  const courseId = root.dataset.courseOpinions;
  if (!/^[a-z0-9-]+$/.test(courseId || "")) return;

  const english = document.documentElement.lang.toLowerCase().startsWith("en");
  const copy = english ? {
    eyebrow:"REAL EXPERIENCES", heading:"Course reviews", all:"See all reviews",
    noReviews:"No reviews have been published for this course yet. If you have taken it, share your experience.",
    share:"Share your experience", intro:"Your rating is saved immediately. If you add a comment, it will be reviewed before publication. An alias is optional.",
    alias:"Name or alias (optional)", anonymous:"You can post anonymously", rating:"Your rating",
    chooseRating:"Choose from 1 to 5 stars.", comment:"Write your review (optional)",
    commentPlaceholder:"What did you learn? What did you think of the course? What could be improved?",
    privacy:"Do not share personal or contact information.", submit:"Submit review",
    loading:"Sending your review for moderation…", success:"Thanks! Your review has been submitted for moderation.",
    loadError:"We couldn't load reviews right now. Please try again later.",
    selectRating:"Please select a rating from 1 to 5 stars.",
    average:"Average: ", outOf:" out of 5 stars",
    publishedOne:" review published", publishedMany:" reviews published",
    anonymousName:"Anonymous", sendError:"We couldn't submit your review. Please try again later.",
    starOne:" star", starMany:" stars", noPublished:"No reviews have been published yet."
  } : {
    eyebrow:"EXPERIENCIAS REALES", heading:"Opiniones del curso", all:"Ver todas las opiniones",
    noReviews:"Todavía no hay opiniones publicadas para este curso. Si ya lo has realizado, puedes compartir tu experiencia.",
    share:"Comparte tu experiencia", intro:"Tu puntuación se guarda inmediatamente. Si añades un comentario, será revisado antes de publicarse. El alias es opcional.",
    alias:"Nombre o alias (opcional)", anonymous:"Puedes participar como anónimo", rating:"Tu puntuación",
    chooseRating:"Selecciona de 1 a 5 estrellas.", comment:"Escribe tu opinión (opcional)",
    commentPlaceholder:"¿Qué aprendiste? ¿Qué te pareció el curso? ¿Qué mejorarías?",
    privacy:"No compartas datos personales ni información de contacto.", submit:"Enviar opinión",
    loading:"Enviando tu opinión para revisión…", success:"¡Gracias! Tu opinión quedó pendiente de revisión.",
    loadError:"No pudimos cargar las opiniones en este momento. Inténtalo más tarde.",
    selectRating:"Selecciona una puntuación de 1 a 5 estrellas.",
    average:"Promedio: ", outOf:" sobre 5 estrellas",
    publishedOne:" opinión publicada", publishedMany:" opiniones publicadas",
    anonymousName:"Anónimo", sendError:"No pudimos enviar tu opinión. Inténtalo más tarde.",
    starOne:" estrella", starMany:" estrellas", noPublished:"Aún no hay opiniones publicadas."
  };

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const section = el("div", "course-opinions-inner");
  const heading = el("div", "course-opinions-heading");
  const headingCopy = el("div");
  headingCopy.append(el("p", "course-opinions-eyebrow", copy.eyebrow), el("h2", "", copy.heading));
  const allLink = el("a", "course-opinions-all", copy.all);
  allLink.href = "/opiniones/";
  heading.append(headingCopy, allLink);

  const summary = el("div", "course-opinions-summary");
  summary.hidden = true;
  const average = el("strong", "course-opinions-average", "—");
  const summaryText = el("div", "course-opinions-summary-text");
  const stars = el("span", "course-opinions-stars", "☆☆☆☆☆");
  stars.setAttribute("aria-label", copy.noPublished);
  const count = el("span", "course-opinions-count", copy.noPublished);
  summaryText.append(stars, count);
  summary.append(average, summaryText);

  const list = el("div", "course-opinions-list");
  list.setAttribute("aria-live", "polite");
  const empty = el("p", "course-opinions-empty", copy.noReviews);
  const formCard = el("div", "course-opinions-form-card");
  const formTitle = el("h3", "", copy.share);
  const formIntro = el("p", "course-opinions-intro", copy.intro);
  const form = el("form", "course-opinions-form");

  const aliasLabel = el("label", "course-opinions-label", copy.alias);
  const alias = el("input");
  alias.type = "text"; alias.name = "alias"; alias.maxLength = 25; alias.autocomplete = "off";
  alias.placeholder = copy.anonymous;
  aliasLabel.append(alias);

  const ratingLabel = el("fieldset", "course-opinions-rating");
  const legend = el("legend", "course-opinions-label", copy.rating);
  const ratingButtons = el("div", "course-opinions-rating-buttons");
  let selectedRating = 0;
  const ratingStatus = el("p", "course-opinions-hint", copy.chooseRating);
  const buttons = [];
  for (let i = 1; i <= 5; i++) {
    const button = el("button", "course-opinions-star", "★");
    button.type = "button";
    button.setAttribute("aria-label", i + (i === 1 ? copy.starOne : copy.starMany));
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      selectedRating = i;
      buttons.forEach((item, index) => {
        item.classList.toggle("is-active", index < i);
        item.setAttribute("aria-pressed", String(index + 1 === i));
      });
      ratingStatus.textContent = i + (i === 1 ? copy.starOne : copy.starMany) + (english ? " selected." : " seleccionadas.");
    });
    buttons.push(button);
    ratingButtons.append(button);
  }
  ratingLabel.append(legend, ratingButtons, ratingStatus);

  const commentLabel = el("label", "course-opinions-label", copy.comment);
  const comment = el("textarea");
  comment.name = "comentario"; comment.required = false; comment.maxLength = 500; comment.rows = 4;
  comment.placeholder = copy.commentPlaceholder;
  const commentMeta = el("span", "course-opinions-meta", "0 / 500");
  comment.addEventListener("input", () => commentMeta.textContent = comment.value.length + " / 500");
  commentLabel.append(comment, commentMeta);

  const honeypot = el("div", "course-opinions-honeypot");
  const trapLabel = el("label", "", english ? "Leave this empty" : "No completar");
  const trap = el("input");
  trap.name = "website"; trap.type = "text"; trap.autocomplete = "off"; trap.tabIndex = -1;
  trapLabel.append(trap); honeypot.append(trapLabel);

  const status = el("p", "course-opinions-status", copy.privacy);
  const submit = el("button", "course-opinions-submit", copy.submit);
  submit.type = "submit";
  form.append(aliasLabel, ratingLabel, commentLabel, honeypot, submit, status);
  formCard.append(formTitle, formIntro, form);
  section.append(heading, summary, list, empty, formCard);
  root.replaceChildren(section);

  const formatDate = value => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString(english ? "en-US" : "es-CL", {day:"numeric", month:"long", year:"numeric"});
  };

  function updateCourseSchema(summary) {
    document.querySelectorAll('script[type="application/ld+json"]').forEach(node => {
      try {
        const data = JSON.parse(node.textContent);
        if (!data || data["@type"] !== "Course") return;
        if (!summary || !summary.total) {
          delete data.aggregateRating;
        } else {
          data.aggregateRating = {
            "@type":"AggregateRating",
            ratingValue:Number(summary.promedio).toFixed(1),
            ratingCount:summary.total,
            bestRating:5,
            worstRating:1
          };
        }
        node.textContent = JSON.stringify(data);
      } catch (_) {}
    });
  }

  function render(items, ratingSummary) {
    const total = ratingSummary && Number(ratingSummary.total) ? Number(ratingSummary.total) : 0;
    list.replaceChildren();
    summary.hidden = total === 0;
    if (!total) {
      average.textContent = "—";
      stars.textContent = "☆☆☆☆☆";
      count.textContent = copy.noPublished;
      empty.hidden = false;
      updateCourseSchema(null);
      return;
    }
    empty.hidden = true;
    const avg = Number(ratingSummary.promedio) || 0;
    average.textContent = avg.toFixed(1).replace(".", english ? "." : ",");
    stars.textContent = "★".repeat(Math.round(avg)) + "☆".repeat(5 - Math.round(avg));
    stars.setAttribute("aria-label", copy.average + avg.toFixed(1) + copy.outOf);
    count.textContent = total + (total === 1 ? (english ? " rating" : " valoración") : (english ? " ratings" : " valoraciones"));
    if (!items.length) empty.hidden = false;
    items.forEach(item => {
      const card = el("article", "course-opinion-card");
      const top = el("div", "course-opinion-card-top");
      top.append(el("strong", "", item.alias ? String(item.alias) : copy.anonymousName), el("time", "", formatDate(item.fecha_publicacion)));
      const score = Math.max(1, Math.min(5, Number(item.estrellas) || 0));
      const rating = el("div", "course-opinions-stars course-opinion-card-stars", "★".repeat(score) + "☆".repeat(5 - score));
      rating.setAttribute("aria-label", score + (score === 1 ? copy.starOne : copy.starMany));
      card.append(top, rating, el("p", "course-opinion-comment", String(item.comentario || "")));
      list.append(card);
    });
    updateCourseSchema(ratingSummary);
  }

  async function load() {
    try {
      const response = await fetch("/api/opiniones", {headers:{"Accept":"application/json"}, cache:"no-store"});
      if (!response.ok) throw new Error(copy.loadError);
      const data = await response.json();
      const items = Array.isArray(data.opiniones) ? data.opiniones.filter(item => item && item.curso === courseId) : [];
      render(items, data.resumenes && data.resumenes[courseId]);
    } catch (_) {
      summary.hidden = true;
      empty.hidden = false;
      empty.textContent = copy.loadError;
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

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (!Number.isInteger(selectedRating) || selectedRating < 1 || selectedRating > 5) {
      status.textContent = copy.selectRating;
      return;
    }
    submit.disabled = true;
    submit.textContent = copy.loading;
    status.textContent = copy.loading;
    try {
      const response = await fetch("/api/opiniones", {
        method:"POST",
        headers:{"Content-Type":"application/json", "Accept":"application/json"},
        body:JSON.stringify({
          curso:courseId,
          alias:alias.value,
          comentario:comment.value.trim(),
          estrellas:selectedRating,
          uid:getVisitorUid(),
          website:trap.value
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(english ? copy.sendError : (data.error || copy.sendError));
      form.reset();
      selectedRating = 0;
      buttons.forEach(button => { button.classList.remove("is-active"); button.setAttribute("aria-pressed", "false"); });
      ratingStatus.textContent = copy.chooseRating;
      commentMeta.textContent = "0 / 500";
      status.textContent = data.mensaje || copy.success;
      await load();
    } catch (error) {
      status.textContent = error.message || copy.sendError;
    } finally {
      submit.disabled = false;
      submit.textContent = copy.submit;
    }
  });

  load();
})();