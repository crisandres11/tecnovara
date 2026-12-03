/*
  TECNOVARA Promo Widget · Blogger-compatible edition.

  USO EN BLOGGER (dentro de la plantilla HTML, justo antes de </body>):
    <script id="tecnovara-promo" src="https://tecnovara.vercel.app/promo-blogger.js"
      data-mode="card"
      data-position="bottom-right"
      data-lang="auto"
      data-dismiss-days="7"
      data-delay="3"></script>
*/
(function () {
  "use strict";
  if (window.__tvPromoLoaded) return;
  window.__tvPromoLoaded = true;

  /* ---------- Leer la propia etiqueta por ID (más fiable que currentScript) ---------- */
  var script = document.getElementById("tecnovara-promo");
  if (!script) return;

  function attr(name, fallback) {
    var v = script.getAttribute(name);
    return (v === null || v === "") ? fallback : v;
  }
  function num(name, fallback) {
    var v = parseInt(attr(name, ""), 10);
    return isNaN(v) ? fallback : v;
  }
  function safeHref(url) {
    try {
      var u = new URL(url, "https://example.com");
      if (u.protocol === "https:" || u.protocol === "http:") return u.href;
    } catch (e) {}
    return "https://tecnovara.vercel.app/en/";
  }

  var POSITIONS = { "bottom-right": 1, "bottom-left": 1, "top-right": 1, "top-left": 1, "top": 1, "bottom": 1 };

  var opts = {
    mode: attr("data-mode", "card").toLowerCase(),
    position: attr("data-position", "bottom-right").toLowerCase(),
    lang: attr("data-lang", "auto").toLowerCase(),
    href: safeHref(attr("data-href", "https://tecnovara.vercel.app/en/")),
    message: attr("data-message", ""),
    cta: attr("data-cta", ""),
    dismissDays: num("data-dismiss-days", 7),
    theme: attr("data-theme", "auto").toLowerCase(),
    delay: Math.max(0, num("data-delay", 0)),
    target: attr("data-target", "_blank").toLowerCase() === "_self" ? "_self" : "_blank",
    storageKey: attr("data-storage-key", "tecnovara-promo"),
    z: num("data-z", 9998),
    hideOnMobile: attr("data-hide-on-mobile", "0") === "1"
  };
  if (opts.mode !== "card" && opts.mode !== "badge" && opts.mode !== "banner") opts.mode = "card";
  if (!POSITIONS[opts.position]) opts.position = "bottom-right";

  /* ---------- No mostrar en nuestro propio dominio ---------- */
  var host = location.hostname || "";
  if (/(^|\.)tecnovara\.(vercel\.app|pages\.dev)$/i.test(host)) return;

  /* ---------- Idioma ---------- */
  function detectLang() {
    if (opts.lang === "es" || opts.lang === "en") return opts.lang;
    var l = (document.documentElement.lang || navigator.language || "en").toLowerCase().slice(0, 2);
    return l === "es" ? "es" : "en";
  }
  var lang = detectLang();

  var TEXTS = {
    en: { title: "TECNOVARA", tag: "Free digital academy", message: "Learn tech skills with free, self-paced courses.", cta: "Explore free courses", close: "Close", newTab: "opens in a new tab" },
    es: { title: "TECNOVARA", tag: "Academia digital gratuita", message: "Aprende tecnología con cursos gratuitos a tu ritmo.", cta: "Explorar cursos gratis", close: "Cerrar", newTab: "abre en una pestaña nueva" }
  };
  var T = TEXTS[lang];

  /* ---------- Persistencia del cierre ---------- */
  function isDismissed() {
    if (opts.dismissDays <= 0) return false;
    try {
      var ts = localStorage.getItem(opts.storageKey + "-dismissed");
      if (!ts) return false;
      return Date.now() - parseInt(ts, 10) < opts.dismissDays * 86400000;
    } catch (e) { return false; }
  }
  function dismiss() {
    if (opts.dismissDays > 0) {
      try { localStorage.setItem(opts.storageKey + "-dismissed", String(Date.now())); } catch (e) {}
    }
  }
  if (isDismissed()) return;

  function resolveTheme() {
    if (opts.theme === "dark" || opts.theme === "light") return opts.theme;
    return (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
  }

  /* ---------- Logo inline (sin dependencias externas) ---------- */
  var LOGO_SVG = "data:image/svg+xml;utf8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#2f5bff"/><text x="16" y="22" text-anchor="middle" font-family="system-ui,sans-serif" font-size="18" font-weight="700" fill="#fff">T</text></svg>'
  );

  /* ---------- CSS ---------- */
  var P = "tvp-";
  var CSS = [
    "." + P + "root{position:fixed;z-index:" + opts.z + ";font-family:\"Source Sans 3\",system-ui,-apple-system,\"Segoe UI\",Roboto,sans-serif;font-size:15px;line-height:1.4;color:var(--tvp-ink);-webkit-font-smoothing:antialiased}",
    "." + P + "root *{box-sizing:border-box}",
    "." + P + "root[data-theme=\"light\"]{--tvp-bg:#fff;--tvp-ink:#14213d;--tvp-mut:#4d5a78;--tvp-line:#d9dfec;--tvp-acc:#2f5bff;--tvp-acc2:#ffc93c;--tvp-onacc:#fff;--tvp-shadow:0 12px 32px rgba(20,33,61,.16)}",
    "." + P + "root[data-theme=\"dark\"]{--tvp-bg:#18223f;--tvp-ink:#eef1fa;--tvp-mut:#a9b4d0;--tvp-line:#2c3860;--tvp-acc:#7b97ff;--tvp-acc2:#ffc93c;--tvp-onacc:#0f1730;--tvp-shadow:0 12px 32px rgba(0,0,0,.5)}",
    "." + P + "pos-br{right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom))}",
    "." + P + "pos-bl{left:max(16px,env(safe-area-inset-left));bottom:max(16px,env(safe-area-inset-bottom))}",
    "." + P + "pos-tr{right:max(16px,env(safe-area-inset-right));top:max(16px,env(safe-area-inset-top))}",
    "." + P + "pos-tl{left:max(16px,env(safe-area-inset-left));top:max(16px,env(safe-area-inset-top))}",
    "." + P + "pos-top{top:0;left:0;right:0}",
    "." + P + "pos-bottom{bottom:0;left:0;right:0}",
    "." + P + "card{background:var(--tvp-bg);border:1px solid var(--tvp-line);border-radius:16px;padding:18px 18px 16px;width:min(320px,calc(100vw - 32px));box-shadow:var(--tvp-shadow);animation:" + P + "in .4s cubic-bezier(.2,.7,.2,1) both}",
    "." + P + "card-head{display:flex;align-items:center;gap:10px;margin-bottom:10px;padding-right:28px}",
    "." + P + "logo{width:28px;height:28px;display:block;border-radius:6px;flex:none}",
    "." + P + "brand{font-weight:700;font-size:16px;letter-spacing:-.01em;color:var(--tvp-ink);text-decoration:none}",
    "." + P + "brand b{color:var(--tvp-acc)}",
    "." + P + "tag{font-size:11px;color:var(--tvp-mut);text-transform:uppercase;letter-spacing:.06em;font-weight:600;margin-top:1px}",
    "." + P + "msg{margin:0 0 12px;color:var(--tvp-mut);font-size:14px}",
    "." + P + "cta{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;background:var(--tvp-acc);color:var(--tvp-onacc);text-decoration:none;font-weight:600;font-size:14px;border-radius:9px;border:0;transition:transform .2s ease,filter .2s ease}",
    "." + P + "cta:hover{transform:translateY(-1px);filter:brightness(1.05)}",
    "." + P + "cta:focus-visible{outline:3px solid var(--tvp-acc2);outline-offset:2px}",
    "." + P + "close{position:absolute;top:8px;right:8px;width:28px;height:28px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--tvp-mut);font-size:20px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}",
    "." + P + "close:hover{background:var(--tvp-line);color:var(--tvp-ink)}",
    "." + P + "close:focus-visible{outline:3px solid var(--tvp-acc2);outline-offset:1px}",
    "." + P + "badge{display:inline-flex;align-items:center;gap:8px;padding:8px 14px 8px 10px;background:var(--tvp-bg);border:1px solid var(--tvp-line);border-radius:999px;box-shadow:var(--tvp-shadow);text-decoration:none;color:var(--tvp-ink);font-weight:600;font-size:14px;animation:" + P + "in .4s cubic-bezier(.2,.7,.2,1) both}",
    "." + P + "badge:hover{border-color:var(--tvp-acc)}",
    "." + P + "badge ." + P + "logo{width:22px;height:22px}",
    "." + P + "dot{width:6px;height:6px;border-radius:50%;background:var(--tvp-acc);flex:none;margin:0 2px}",
    "." + P + "banner{background:var(--tvp-bg);border-block:1px solid var(--tvp-line);padding:12px 20px;display:flex;align-items:center;justify-content:center;gap:16px;flex-wrap:wrap;box-shadow:var(--tvp-shadow);animation:" + P + "in .4s cubic-bezier(.2,.7,.2,1) both}",
    "." + P + "banner-text{display:flex;align-items:center;gap:10px;color:var(--tvp-ink);font-size:14px;flex-wrap:wrap;justify-content:center}",
    "." + P + "banner-text strong{font-weight:700}",
    "." + P + "banner ." + P + "cta{font-size:13px;padding:7px 12px}",
    "@keyframes " + P + "in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}",
    "@media(prefers-reduced-motion:reduce){." + P + "card,." + P + "badge,." + P + "banner{animation:none}}",
    "@media(max-width:480px){." + P + "card{width:calc(100vw - 24px);padding:14px}." + P + "banner{flex-direction:column;gap:8px;padding:10px 14px}}",
    "@media(max-width:480px){." + P + "root[data-mobile-hide=\"1\"]{display:none}}"
  ].join("");

  if (!document.getElementById(P + "style")) {
    var style = document.createElement("style");
    style.id = P + "style";
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === "class") n.className = attrs[k];
      else if (k === "text") n.textContent = attrs[k];
      else if (k === "html") n.innerHTML = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    if (children) children.forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function makeCta() {
    var a = el("a", { class: P + "cta", href: opts.href, rel: opts.target === "_blank" ? "noopener noreferrer" : "noopener" });
    if (opts.target === "_blank") {
      a.setAttribute("target", "_blank");
      a.setAttribute("title", (opts.cta || T.cta) + " — " + T.newTab);
    }
    a.appendChild(document.createTextNode(opts.cta || T.cta + " "));
    var arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    a.appendChild(arrow);
    a.addEventListener("click", function () {
      try { if (typeof window.TECNOVARA_PROMO_ON_CLICK === "function") window.TECNOVARA_PROMO_ON_CLICK({ href: opts.href, mode: opts.mode }); } catch (e) {}
    });
    return a;
  }

  var root = document.createElement("div");
  var posClass;
  if (opts.mode === "banner") posClass = P + "pos-" + (opts.position === "top" ? "top" : "bottom");
  else posClass = P + "pos-" + opts.position.split("-").map(function (s) { return s.charAt(0); }).join("");
  root.className = P + "root " + posClass;
  root.setAttribute("data-theme", resolveTheme());
  if (opts.hideOnMobile) root.setAttribute("data-mobile-hide", "1");
  root.setAttribute("role", opts.mode === "banner" ? "region" : "complementary");
  root.setAttribute("aria-label", T.title + " — " + T.tag);

  if (opts.mode === "badge") {
    var badge = el("a", { class: P + "badge", href: opts.href, rel: opts.target === "_blank" ? "noopener noreferrer" : "noopener" });
    if (opts.target === "_blank") badge.setAttribute("target", "_blank");
    badge.appendChild(el("img", { class: P + "logo", src: LOGO_SVG, alt: "", width: "22", height: "22" }));
    badge.appendChild(el("span", { class: P + "brand", html: "TECNO<b>VARA</b>" }));
    badge.appendChild(el("span", { class: P + "dot", "aria-hidden": "true" }));
    badge.appendChild(el("span", { text: opts.message || T.message }));
    badge.addEventListener("click", function () { try { if (typeof window.TECNOVARA_PROMO_ON_CLICK === "function") window.TECNOVARA_PROMO_ON_CLICK({ href: opts.href, mode: "badge" }); } catch (e) {} });
    root.appendChild(badge);
  } else if (opts.mode === "banner") {
    var banner = el("div", { class: P + "banner" });
    var txt = el("div", { class: P + "banner-text" });
    txt.appendChild(el("img", { class: P + "logo", src: LOGO_SVG, alt: "", width: "24", height: "24" }));
    txt.appendChild(el("strong", { html: "TECNOVARA" }));
    txt.appendChild(el("span", { text: opts.message || T.message }));
    banner.appendChild(txt);
    banner.appendChild(makeCta());
    root.appendChild(banner);
  } else {
    var card = el("div", { class: P + "card", style: "position:relative" });
    var closeBtn = el("button", { class: P + "close", type: "button", "aria-label": T.close, title: T.close });
    closeBtn.innerHTML = "&times;";
    card.appendChild(closeBtn);
    var head = el("div", { class: P + "card-head" });
    head.appendChild(el("img", { class: P + "logo", src: LOGO_SVG, alt: "", width: "28", height: "28" }));
    var brandWrap = document.createElement("div");
    var brandLink = el("a", { class: P + "brand", href: opts.href, rel: opts.target === "_blank" ? "noopener noreferrer" : "noopener", html: "TECNO<b>VARA</b>" });
    if (opts.target === "_blank") brandLink.setAttribute("target", "_blank");
    brandWrap.appendChild(brandLink);
    brandWrap.appendChild(el("div", { class: P + "tag", text: T.tag }));
    head.appendChild(brandWrap);
    card.appendChild(head);
    card.appendChild(el("p", { class: P + "msg", text: opts.message || T.message }));
    card.appendChild(makeCta());
    root.appendChild(card);
    closeBtn.addEventListener("click", function () {
      dismiss();
      root.style.transition = "opacity .2s ease, transform .2s ease";
      root.style.opacity = "0";
      root.style.transform = "translateY(10px)";
      setTimeout(function () { if (root.parentNode) root.parentNode.removeChild(root); }, 220);
    });
  }

  function show() {
    if (!document.body) { document.addEventListener("DOMContentLoaded", show); return; }
    document.body.appendChild(root);
  }
  if (opts.delay > 0) setTimeout(show, opts.delay * 1000);
  else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", show);
  else show();
})();
