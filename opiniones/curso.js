(() => {
  "use strict";
  const root = document.querySelector("[data-course-opinions]");
  if (!root) return;
  const courseId = root.dataset.courseOpinions;
  const courseTitle = root.dataset.courseTitle || "este curso";
  const english = document.documentElement.lang.toLowerCase().startsWith("en");
  const copy = english ? {
    eyebrow: "REAL EXPERIENCES", heading: "Course reviews", all: "See all reviews",
    noReviews: "No reviews have been published for this course yet. If you have taken it, share your experience.",
    share: "Share your experience", intro: "Your review will be checked before it appears publicly. An alias is optional.",
    alias: "Name or alias (optional)", anonymous: "You can post anonymously", rating: "Your rating",
    chooseRating: "Choose from 1 to 5 stars.", comment: "Write your review",
    commentPlaceholder: "What did you learn? What did you think of the course? What could be improved?",
    privacy: "Do not share personal or contact information.", submit: "Submit review",
    loading: "Sending your review for moderation…", success: "Thanks! Your review has been submitted for moderation.",
    loadError: "We couldn't load reviews right now. Please try again later.",
    selectRating: "Please select a rating from 1 to 5 stars.",
    average: "Average of ", outOf: " out of 5 stars",
    publishedOne: " review published", publishedMany: " reviews published",
    anonymous: "Anonymous", sendError: "We couldn't submit your review. Please try again later."
  } : {
    eyebrow: copy.eyebrow, heading: copy.heading, all: copy.all,
    noReviews: copy.noReviews,
    share: copy.share, intro: copy.intro,
    alias: copy.alias, anonymous: copy.anonymous, rating: copy.rating,
    chooseRating: copy.chooseRating, comment: copy.comment,
    commentPlaceholder: copy.commentPlaceholder,
    privacy: copy.privacy, submit: copy.submit,
    loading: copy.loading, success: copy.success,
    loadError: copy.loadError,
    selectRating: copy.selectRating,
    average: "Promedio de ", outOf: " sobre 5 estrellas",
    publishedOne: copy.publishedOne, publishedMany: copy.publishedMany,
    anonymous: copy.anonymous, sendError: copy.sendError
  };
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
  headingCopy.append(el("p", "course-opinions-eyebrow", copy.eyebrow), el("h2", "", copy.heading));
  const allLink = el("a", "course-opinions-all", copy.all);
  allLink.href = "/opiniones/";
  heading.append(headingCopy, allLink);

  const summary = el("div", "course-opinions-summary");
  summary.hidden = true;
  const average = el("strong", "course-opinions-average", "—");
  const summaryText = el("div", "course-opinions-summary-text");
  const stars = el("span", "course-opinions-stars", "☆☆☆☆☆");
  stars.setAttribute("aria-label", "Sin valoraciones");
  const count = el("span", "course-opinions-count", "No reviews have been published yet.");
  summaryText.append(stars, count);
  summary.append(average, summaryText);

  const list = el("div", "course-opinions-list");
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
  const commentLabel = el("label", "course-opinions-label", copy.comment);
  const comment = el("textarea");
  comment.name = "comentario"; comment.required = true; comment.maxLength = 500; comment.rows = 4;
  comment.placeholder = copy.commentPlaceholder;
  const commentMeta = el("span", "course-opinions-meta", "0 / 500");
  comment.addEventListener("input", () => commentMeta.textContent = comment.value.length + " / 500");
  commentLabel.append(comment, commentMeta);
  const honeypot = el("div", "course-opinions-honeypot");
  const trapLabel = el("label", "", "No completar");
  const trap = el("input"); trap.name = "website"; trap.type = "text"; trap.autocomplete = "off"; trap.tabIndex = -1;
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
      count.textContent = "No reviews have been published yet.";
      empty.hidden = false;
      updateCourseSchema([]);
      return;
    }
    empty.hidden = true;
    const sum = items.reduce((value, item) => value + Number(item.estrellas), 0);
    const avg = sum / total;
    average.textContent = avg.toFixed(1).replace(".", ",");
    stars.textContent = "★".repeat(Math.round(avg)) + "☆".repeat(5 - Math.round(avg));
    stars.setAttribute("aria-label", copy.average + avg.toFixed(1) + copy.outOf);
    count.textContent = total + (total === 1 ? copy.publishedOne : copy.publishedMany);
    items.forEach(item => {
      const card = el("article", "course-opinion-card");
      const top = el("div", "course-opinion-card-top");
      top.append(el("strong", "", item.alias ? String(item.alias) : copy.anonymous), el("time", "", formatDate(item.fecha_publicacion)));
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
      empty.textContent = copy.loadError;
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
    submit.textContent = "Enviando…";
    status.textContent = copy.loading;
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
      ratingStatus.textContent = copy.chooseRating;
      commentMeta.textContent = "0 / 500";
      status.textContent = data.mensaje || copy.success;
    } catch (error) {
      status.textContent = error.message || copy.sendError;
    } finally {
      submit.disabled = false;
      submit.textContent = copy.submit;
    }
  });

  load();
})();