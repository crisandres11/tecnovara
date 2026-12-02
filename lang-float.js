/*
  TECNOVARA · Floating language selector (self-contained).
  Injects its own CSS + DOM. Add once per page:
    <script src="/lang-float.js" defer></script>

  - Detects current language from <html lang>.
  - Spanish option uses /assets/SpanishLanguage.png (required).
  - English / Portuguese flags are optional; if the image is missing,
    an emoji fallback (🇺🇸 / 🇧🇷) is used automatically.
  - Accessible: aria-haspopup, aria-expanded, Escape to close,
    closes on outside click, closes after choosing a language.
*/
(function () {
  "use strict";
  if (window.__tvLangFloatLoaded) return;
  window.__tvLangFloatLoaded = true;

  /* --- Current language (from <html lang>) --- */
  var currentLang = (document.documentElement.lang || "en").slice(0, 2).toLowerCase();

  /* --- Language options (edit hrefs/labels here) --- */
  var LANGS = [
    { code: "en", label: "English",   href: "/en/", flag: "/assets/EnglishLanguage.png",    emoji: "\uD83C\uDDFA\uD83C\uDDF8" }, /* 🇺🇸 */
    { code: "es", label: "Español",   href: "/",    flag: "/assets/SpanishLanguage.png",    emoji: "\uD83C\uDDEA\uD83C\uDDF8" }, /* 🇪🇸 */
    { code: "pt", label: "Português", href: "/pt/", flag: "/assets/PortugueseLanguage.png", emoji: "\uD83C\uDDE7\uD83C\uDDF7" }  /* 🇧🇷 */
  ];

  var current = null;
  for (var i = 0; i < LANGS.length; i++) {
    if (LANGS[i].code === currentLang) { current = LANGS[i]; break; }
  }

  /* --- Inject CSS --- */
  var CSS = [
    '.lang-float{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));z-index:1000;font-family:"Source Sans 3",system-ui,sans-serif}',
    '.lang-float__btn{display:inline-flex;align-items:center;gap:8px;padding:10px 14px;background:var(--acc,#2f5bff);color:var(--onacc,#fff);border:0;border-radius:999px;font:600 15px "Source Sans 3",system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.18);transition:transform .2s ease,box-shadow .2s ease}',
    '.lang-float__btn:hover{transform:translateY(-2px);box-shadow:0 10px 24px rgba(0,0,0,.22)}',
    '.lang-float__btn:active{transform:translateY(0) scale(.98)}',
    '.lang-float__btn:focus-visible{outline:3px solid #ffc93c;outline-offset:3px}',
    '.lang-float__globe{font-size:18px;line-height:1}',
    '.lang-float__panel{position:absolute;right:0;bottom:calc(100% + 10px);min-width:200px;background:var(--surf,#fff);color:var(--ink,#14213d);border:1px solid var(--line,#d9dfec);border-radius:14px;padding:8px;box-shadow:0 12px 32px rgba(0,0,0,.18);display:none}',
    '.lang-float__panel[data-open="true"]{display:block;animation:langIn .18s ease}',
    '@keyframes langIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}',
    '.lang-float__panel a{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:9px;text-decoration:none;color:var(--ink,#14213d);font-weight:600;font-size:15px}',
    '.lang-float__panel a:hover,.lang-float__panel a:focus-visible{background:var(--bg,#f4f6fb);color:var(--acc,#2f5bff)}',
    '.lang-float__panel a[aria-current="true"]{background:var(--bg,#f4f6fb);color:var(--acc,#2f5bff)}',
    '.lang-float__flag{width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;border-radius:4px;font-size:20px;line-height:1;overflow:hidden}',
    '.lang-float__flag img{width:22px;height:22px;display:block}',
    '@media(max-width:600px){.lang-float__label{display:none}.lang-float__btn{padding:10px 12px}}',
    '@media(prefers-reduced-motion:reduce){.lang-float__btn,.lang-float__panel[data-open="true"]{transition:none;animation:none}}'
  ].join("");
  var style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);

  /* --- Build DOM --- */
  var wrap = document.createElement("div");
  wrap.className = "lang-float";

  var panel = document.createElement("div");
  panel.className = "lang-float__panel";
  panel.id = "lang-float-panel";
  panel.setAttribute("role", "menu");
  panel.setAttribute("data-open", "false");

  LANGS.forEach(function (l) {
    var a = document.createElement("a");
    a.href = l.href;
    a.setAttribute("role", "menuitem");
    a.setAttribute("hreflang", l.code);
    if (l.code === currentLang) a.setAttribute("aria-current", "true");

    var flag = document.createElement("span");
    flag.className = "lang-float__flag";
    flag.setAttribute("aria-hidden", "true");

    var img = document.createElement("img");
    img.src = l.flag;
    img.alt = "";
    img.width = 22;
    img.height = 22;
    img.addEventListener("error", function () {
      if (img.parentNode) img.parentNode.textContent = l.emoji;
    });
    flag.appendChild(img);
    a.appendChild(flag);

    var label = document.createElement("span");
    label.textContent = l.label;
    a.appendChild(label);

    panel.appendChild(a);
  });

  var btn = document.createElement("button");
  btn.className = "lang-float__btn";
  btn.type = "button";
  btn.setAttribute("aria-haspopup", "menu");
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-controls", "lang-float-panel");
  btn.setAttribute("aria-label", "Change language");

  var globe = document.createElement("span");
  globe.className = "lang-float__globe";
  globe.setAttribute("aria-hidden", "true");
  globe.textContent = "\uD83C\uDF10"; /* 🌐 */
  btn.appendChild(globe);

  var lbl = document.createElement("span");
  lbl.className = "lang-float__label";
  lbl.textContent = current ? current.label : "Language";
  btn.appendChild(lbl);

  wrap.appendChild(panel);
  wrap.appendChild(btn);
  document.body.appendChild(wrap);

  /* --- Behavior --- */
  function setOpen(open) {
    panel.setAttribute("data-open", open ? "true" : "false");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
  }
  btn.addEventListener("click", function (e) {
    e.stopPropagation();
    setOpen(panel.getAttribute("data-open") !== "true");
  });
  document.addEventListener("click", function (e) {
    if (!wrap.contains(e.target)) setOpen(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && panel.getAttribute("data-open") === "true") {
      setOpen(false);
      btn.focus();
    }
  });
  panel.addEventListener("click", function (e) {
    if (e.target.closest("a")) setOpen(false);
  });
})();
