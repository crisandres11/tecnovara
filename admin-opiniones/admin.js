(() => {
  "use strict";

  const tokenInput = document.getElementById("admin-token");
  const connectButton = document.getElementById("connect-button");
  const loginCard = document.getElementById("login-card");
  const dashboard = document.getElementById("dashboard");
  const pendingList = document.getElementById("pending-list");
  const pendingCount = document.getElementById("pending-count");
  const emptyState = document.getElementById("empty-state");
  const status = document.getElementById("status");
  const refreshButton = document.getElementById("refresh-button");
  const logoutButton = document.getElementById("logout-button");

  let adminToken = "";

  const courseNames = {
    "canva": "Canva",
    "canva-parte-2": "Canva · Parte 2",
    "gmail": "Gmail",
    "gmail-parte-2": "Gmail · Parte 2",
    "gmail-parte-3": "Gmail · Parte 3",
    "google-forms": "Google Forms",
    "google-docs": "Google Docs",
    "google-meet": "Google Meet",
    "classroom": "Google Classroom",
    "google-drive": "Google Drive",
    "zoom": "Zoom: Cómo entrar a una reunión"
  };

  function setStatus(message, isError) {
    status.textContent = message || "";
    status.classList.toggle("error", Boolean(isError));
  }

  async function api(path, options = {}) {
    const response = await fetch(path, {
      ...options,
      cache: "no-store",
      headers: {
        "Accept": "application/json",
        "Authorization": "Bearer " + adminToken,
        ...(options.headers || {})
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "No se pudo completar la solicitud.");
    return data;
  }

  function formatDate(value) {
    if (!value || !Number.isFinite(Date.parse(value))) return "Fecha no disponible";
    return new Date(value).toLocaleString("es-CL", {
      day: "numeric", month: "long", year: "numeric",
      hour: "2-digit", minute: "2-digit"
    });
  }

  function createCard(item) {
    const card = document.createElement("article");
    card.className = "opinion-card";

    const meta = document.createElement("div");
    meta.className = "card-meta";
    const course = document.createElement("span");
    course.className = "course";
    course.textContent = courseNames[item.curso] || item.curso;
    const date = document.createElement("time");
    date.textContent = formatDate(item.fecha_envio);
    meta.append(course, date);

    const author = document.createElement("p");
    author.className = "card-meta";
    author.textContent = item.alias ? "Alias: " + item.alias : "Envío anónimo";

    const stars = document.createElement("div");
    stars.className = "stars";
    stars.textContent = "★".repeat(item.estrellas) + "☆".repeat(5 - item.estrellas);
    stars.setAttribute("aria-label", item.estrellas + " de 5 estrellas");

    const comment = document.createElement("p");
    comment.className = "comment";
    comment.textContent = item.comentario;

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const reject = document.createElement("button");
    reject.type = "button";
    reject.className = "reject-button";
    reject.textContent = "Rechazar";
    reject.addEventListener("click", () => moderate(item.id, "reject", reject));

    const approve = document.createElement("button");
    approve.type = "button";
    approve.className = "approve-button";
    approve.textContent = "Aprobar y publicar";
    approve.addEventListener("click", () => moderate(item.id, "approve", approve));

    actions.append(reject, approve);
    card.append(meta, author, stars, comment, actions);
    return card;
  }

  async function loadPending() {
    refreshButton.disabled = true;
    setStatus("Cargando opiniones pendientes…", false);
    try {
      const data = await api("/api/opiniones-admin");
      const items = Array.isArray(data.pendientes) ? data.pendientes : [];
      pendingList.replaceChildren(...items.map(createCard));
      pendingCount.textContent = items.length + (items.length === 1 ? " opinión pendiente" : " opiniones pendientes");
      emptyState.hidden = items.length !== 0;
      setStatus("", false);
    } catch (error) {
      setStatus(error.message, true);
      if (/no autorizado/i.test(error.message)) logout();
    } finally {
      refreshButton.disabled = false;
    }
  }

  async function moderate(id, action, button) {
    const question = action === "approve"
      ? "¿Aprobar y publicar esta opinión?"
      : "¿Rechazar y eliminar esta opinión pendiente?";
    if (!window.confirm(question)) return;

    const card = button.closest(".opinion-card");
    const buttons = [...card.querySelectorAll("button")];
    buttons.forEach((entry) => { entry.disabled = true; });
    setStatus(action === "approve" ? "Publicando opinión…" : "Rechazando opinión…", false);

    try {
      await api("/api/opiniones-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action })
      });
      setStatus(action === "approve" ? "Opinión aprobada y publicada." : "Opinión rechazada.", false);
      await loadPending();
    } catch (error) {
      setStatus(error.message, true);
      buttons.forEach((entry) => { entry.disabled = false; });
    }
  }

  function logout() {
    adminToken = "";
    tokenInput.value = "";
    dashboard.hidden = true;
    loginCard.hidden = false;
    pendingList.replaceChildren();
    pendingCount.textContent = "";
    setStatus("", false);
  }

  async function connect() {
    const candidate = tokenInput.value.trim();
    if (!candidate) {
      setStatus("Introduce la clave de administración.", true);
      return;
    }
    adminToken = candidate;
    connectButton.disabled = true;
    try {
      const data = await api("/api/opiniones-admin");
      loginCard.hidden = true;
      dashboard.hidden = false;
      const items = Array.isArray(data.pendientes) ? data.pendientes : [];
      pendingList.replaceChildren(...items.map(createCard));
      pendingCount.textContent = items.length + (items.length === 1 ? " opinión pendiente" : " opiniones pendientes");
      emptyState.hidden = items.length !== 0;
      setStatus("", false);
    } catch (error) {
      adminToken = "";
      setStatus(error.message, true);
    } finally {
      connectButton.disabled = false;
    }
  }

  connectButton.addEventListener("click", connect);
  tokenInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") connect();
  });
  refreshButton.addEventListener("click", loadPending);
  logoutButton.addEventListener("click", logout);
})();
