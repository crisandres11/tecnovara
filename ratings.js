/*
  TECNOVARA star ratings — ENGLISH edition (SEPARATE from the Spanish system).

  Why separate:
    - Own localStorage keys:  tecnovara-uid-en  /  tvvalor-en
    - Own Firebase path:      /valoraciones-en/   (Spanish uses /valoraciones/)
  This way English and Spanish votes never mix, even on the same browser.

  Usage on any page:
    <div data-rating="canva"></div>                    stars for voting + average
    <div data-rating="canva" data-readonly="1"></div>  shows the average only

  Display:   4.5 stars | 31 votes   + 5 stars
  (filled stars use Star.png, empty ones use StarNoColor.png)

  If a database is configured in /clase/config.js, votes are shared.
  Otherwise works in "test mode" and saves only in this browser.

  NOTE: your Firebase rules must allow read/write on /valoraciones-en/
        (same rules as /valoraciones/, just a different branch).
*/
(function () {
  "use strict";
  var els = document.querySelectorAll("[data-rating]");
  if (!els.length) return;

  /* Star images: if you change names or folder, edit these two */
  var IMG_FULL  = "/assets/Star.png";
  var IMG_EMPTY = "/assets/StarNoColor.png";
  var MIN_VOTES = 5; /* don't declare ratings to Google below this */

  /* English-only storage keys (do NOT reuse the Spanish ones) */
  var KEY_UID   = "tecnovara-uid-en";
  var KEY_VOTES = "tvvalor-en";
  var DB_BRANCH = "valoraciones-en"; /* Firebase branch for English votes */

  var css =
    ".rt{font-size:16px;line-height:1.4}" +
    ".rt-avg{display:flex;align-items:center;gap:10px;flex-wrap:wrap;color:var(--mut,#555);font-size:15px}" +
    ".rt-avg b{color:var(--ink,#111)}" +
    ".rt-row{display:inline-flex;align-items:center;gap:3px}" +
    ".rt-i{display:block;object-fit:contain}" +
    ".rt-x{display:block;line-height:1;color:var(--line,#ccc)}" +
    ".rt-x.on{color:#f5a623}" +
    ".rt-vota{margin-top:10px;font-size:14px;color:var(--mut,#555)}" +
    ".rt-in{display:flex;gap:4px;margin-top:4px}" +
    ".rt-b{background:none;border:0;padding:2px;cursor:pointer;border-radius:6px}" +
    ".rt-b:focus-visible{outline:3px solid #ffc93c;outline-offset:2px}" +
    ".rt-msg{font-size:15px;color:var(--ok,#0f8a5f);min-height:1.4em;font-weight:600;margin-top:4px}" +
    ".valora{margin-top:12px}";
  var sty = document.createElement("style");
  sty.textContent = css;
  document.head.appendChild(sty);

  var CFG = "";
  var useTextFallback = false;

  function gen(n) {
    var a = "abcdefghijklmnopqrstuvwxyz0123456789", b = new Uint8Array(n), o = "";
    try { crypto.getRandomValues(b); } catch (e) { for (var i = 0; i < n; i++) b[i] = Math.floor(Math.random() * 256); }
    for (var j = 0; j < n; j++) o += a[b[j] % 36];
    return o;
  }
  function uid() {
    try {
      var u = localStorage.getItem(KEY_UID);
      if (!u) { u = gen(12); localStorage.setItem(KEY_UID, u); }
      return u;
    } catch (e) { return "anon" + gen(8); }
  }
  function readDemo() { try { return JSON.parse(localStorage.getItem(KEY_VOTES) || "{}") || {}; } catch (e) { return {}; } }

  /* ---------- data ---------- */
  function read(id) {
    if (!CFG) return Promise.resolve(readDemo()[id] || null);
    return fetch(CFG + "/" + DB_BRANCH + "/" + id + ".json").then(function (r) {
      if (!r.ok) {
        try { console.warn("[TECNOVARA] Could not read ratings (status " + r.status + "). If 401, check Firebase rules: reading on \"" + DB_BRANCH + "\" must be allowed."); } catch (e) {}
        throw new Error(r.status);
      }
      return r.json();
    });
  }
  function vote(id, n) {
    if (!CFG) {
      var d = readDemo();
      d[id] = d[id] || {};
      d[id][uid()] = n;
      try { localStorage.setItem(KEY_VOTES, JSON.stringify(d)); } catch (e) {}
      return Promise.resolve();
    }
    return fetch(CFG + "/" + DB_BRANCH + "/" + id + "/" + uid() + ".json", { method: "PUT", body: JSON.stringify(n) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); });
  }
  function summary(o) {
    var v = o ? Object.keys(o).map(function (k) { return +o[k]; }).filter(function (n) { return n >= 1 && n <= 5; }) : [];
    var s = v.reduce(function (a, b) { return a + b; }, 0);
    return { n: v.length, avg: v.length ? s / v.length : 0, mine: o && o[uid()] ? +o[uid()] : 0 };
  }

  /* ---------- stars (PNG with text fallback) ---------- */
  function star(full, px) {
    if (useTextFallback) return '<span class="rt-x' + (full ? " on" : "") + '" style="font-size:' + px + 'px;width:' + px + 'px" aria-hidden="true">\u2605</span>';
    return '<img class="rt-i" src="' + (full ? IMG_FULL : IMG_EMPTY) + '" alt="" width="' + px + '" height="' + px + '" decoding="async">';
  }
  function watch(root) {
    Array.prototype.forEach.call(root.querySelectorAll("img.rt-i"), function (im) {
      im.addEventListener("error", function () {
        var full = im.getAttribute("src") === IMG_FULL, px = im.getAttribute("width") || 18;
        if (!useTextFallback) {
          useTextFallback = true;
          try { console.warn("[TECNOVARA] Could not load star image (" + im.getAttribute("src") + "). Make sure it exists in the assets folder with that exact name (case-sensitive)."); } catch (e) {}
        }
        var t = document.createElement("span");
        t.className = "rt-x" + (full ? " on" : "");
        t.style.fontSize = px + "px";
        t.style.width = px + "px";
        t.setAttribute("aria-hidden", "true");
        t.textContent = "\u2605";
        if (im.parentNode) im.parentNode.replaceChild(t, im);
      });
    });
  }
  function row(fullCount, px) {
    var h = '<span class="rt-row" aria-hidden="true">';
    for (var i = 1; i <= 5; i++) h += star(i <= fullCount, px);
    return h + "</span>";
  }

  function fmt(avg) {
    return avg.toFixed(1).replace(/\.0$/, "");
  }
  function avgHTML(r) {
    if (!r.n) return '<div class="rt-avg" aria-label="No votes yet"><span>No votes yet</span>' + row(0, 18) + "</div>";
    var txt = "<b>" + fmt(r.avg) + "</b> " + (r.n === 1 && fmt(r.avg) === "1" ? "star" : "stars") + " | " + r.n + (r.n === 1 ? " vote" : " votes");
    return '<div class="rt-avg" aria-label="Rating: ' + fmt(r.avg) + ' out of 5 stars, ' + r.n + (r.n === 1 ? " vote" : " votes") + '"><span>' + txt + "</span>" + row(Math.floor(r.avg), 18) + "</div>";
  }

  function structuredData(r) {
    if (r.n < MIN_VOTES) return;
    var nodes = document.querySelectorAll('script[type="application/ld+json"]');
    Array.prototype.forEach.call(nodes, function (n) {
      try {
        var d = JSON.parse(n.textContent);
        if (d && d["@type"] === "Course") {
          d.aggregateRating = { "@type": "AggregateRating", ratingValue: r.avg.toFixed(1), bestRating: "5", worstRating: "1", ratingCount: r.n };
          n.textContent = JSON.stringify(d);
        }
      } catch (e) {}
    });
  }

  function mount(el) {
    var id = el.getAttribute("data-rating"), ro = el.getAttribute("data-readonly") === "1";
    if (!/^[a-z0-9-]+$/i.test(id)) return;
    el.classList.add("rt");

    function paint(r) {
      if (ro) { el.innerHTML = avgHTML(r); watch(el); return; }
      var h = avgHTML(r) + '<div class="rt-vota" id="rtv-' + id + '">Your rating:</div><div class="rt-in" role="group" aria-labelledby="rtv-' + id + '">';
      for (var i = 1; i <= 5; i++) {
        h += '<button type="button" class="rt-b' + (i <= r.mine ? " on" : "") + '" data-n="' + i + '" aria-label="Rate ' + i + (i === 1 ? " star" : " stars") + '" aria-pressed="' + (i === r.mine) + '">' + star(i <= r.mine, 30) + "</button>";
      }
      h += '</div><div class="rt-msg" role="status" aria-live="polite"></div>';
      el.innerHTML = h;
      watch(el);
      var bs = el.querySelectorAll(".rt-b");
      function highlight(n) {
        Array.prototype.forEach.call(bs, function (b, k) {
          b.classList.toggle("on", k < n);
          b.innerHTML = star(k < n, 30);
          watch(b);
        });
      }
      Array.prototype.forEach.call(bs, function (b) {
        b.addEventListener("mouseenter", function () { highlight(+b.getAttribute("data-n")); });
        b.addEventListener("focus", function () { highlight(+b.getAttribute("data-n")); });
        b.addEventListener("click", function () {
          var n = +b.getAttribute("data-n");
          vote(id, n).then(function () {
            return read(id).then(function (o) {
              var rr = summary(o); rr.mine = n; paint(rr);
              el.querySelector(".rt-msg").textContent = "Thanks for your rating!";
              if (el.getAttribute("data-schema") === "1") structuredData(rr);
            });
          }).catch(function () {
            var m = el.querySelector(".rt-msg");
            m.textContent = "Your vote could not be saved. Please try again.";
            m.style.color = "var(--bad,#c0392b)";
          });
        });
      });
      el.querySelector(".rt-in").addEventListener("mouseleave", function () { highlight(r.mine); });
    }

    read(id).then(function (o) {
      var r = summary(o);
      paint(r);
      if (el.getAttribute("data-schema") === "1") structuredData(r);
    }).catch(function () {
      if (ro) { el.innerHTML = ""; return; }
      paint({ n: 0, avg: 0, mine: 0 });
      var m = el.querySelector(".rt-msg");
      if (m) { m.textContent = "We can't show the average right now."; m.style.color = "var(--mut,#555)"; }
    });
  }

  function start() {
    CFG = String(window.TECNOVARA_DB || "").replace(/\/$/, "");
    Array.prototype.forEach.call(els, mount);
  }

  if (typeof window.TECNOVARA_DB === "undefined") {
    var s = document.createElement("script");
    s.src = "/clase/config.js";
    s.onload = start;
    s.onerror = start;
    document.head.appendChild(s);
  } else start();
})();
