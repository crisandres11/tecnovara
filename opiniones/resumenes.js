(() => {
  "use strict";
  const containers = [...document.querySelectorAll("[data-rating]")];
  if (!containers.length) return;
  const style = document.createElement("style");
  style.textContent = ".rt{margin-top:10px;font-size:14px}.rt-avg{display:flex;align-items:center;gap:9px;flex-wrap:wrap;color:var(--mut,#555)}.rt-x{color:#e6a323;letter-spacing:2px;font-size:18px}";
  document.head.append(style);

  function render(container, summary) {
    container.replaceChildren();
    const line = document.createElement("div");
    line.className = "rt-avg";
    if (!summary || !Number(summary.total)) {
      line.textContent = "Aún sin valoraciones";
      container.append(line);
      return;
    }
    const average = Number(summary.promedio) || 0;
    const label = document.createElement("span");
    label.textContent = average.toFixed(1).replace(".", ",") +
      (average.toFixed(1).endsWith(".0") ? " estrellas" : " estrellas") +
      " · " + summary.total + (summary.total === 1 ? " valoración" : " valoraciones");
    const stars = document.createElement("span");
    stars.className = "rt-x on";
    stars.setAttribute("aria-hidden", "true");
    stars.textContent = "★".repeat(Math.round(average)) + "☆".repeat(5 - Math.round(average));
    line.append(label, stars);
    container.append(line);
  }

  containers.forEach(container => {
    container.classList.add("rt");
    render(container, null);
  });

  fetch("/api/opiniones", { headers: { "Accept": "application/json" }, cache: "no-store" })
    .then(response => {
      if (!response.ok) throw new Error("No se pudieron cargar las valoraciones.");
      return response.json();
    })
    .then(data => {
      containers.forEach(container => {
        const courseId = container.getAttribute("data-rating");
        render(container, data.resumenes && data.resumenes[courseId]);
      });
    })
    .catch(() => {
      containers.forEach(container => {
        container.replaceChildren();
        const message = document.createElement("span");
        message.textContent = "Valoraciones temporalmente no disponibles";
        container.append(message);
      });
    });
})();
