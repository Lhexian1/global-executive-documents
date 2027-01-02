/* Global Executive Documents: shared site behaviour.
   Renders data driven sections from data.js, then replaces them with CMS
   content from Firestore when Firebase is configured and entries exist. */
(function () {
  "use strict";
  var D = window.GED_DATA || {};
  var base = document.body.getAttribute("data-base") || "./";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function el(id) { return document.getElementById(id); }
  function serviceBySlug(slug) {
    return (D.services || []).filter(function (s) { return s.slug === slug; })[0];
  }
  function categoryName(id) {
    var c = (D.categories || []).filter(function (x) { return x.id === id; })[0];
    return c ? c.name : id;
  }

  /* Mobile menu */
  var toggle = el("menu-toggle"), nav = el("main-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  /* Hidden door: triple click or tap on the copyright symbol within 2 seconds. */
  var symbol = el("copyright-symbol");
  if (symbol) {
    var clicks = [];
    function register() {
      var now = Date.now();
      clicks = clicks.filter(function (t) { return now - t < 2000; });
      clicks.push(now);
      if (clicks.length >= 3) { clicks = []; window.location.href = base + "admin/"; }
    }
    symbol.addEventListener("click", register);
    symbol.addEventListener("touchend", function (e) { e.preventDefault(); register(); }, { passive: false });
    symbol.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); register(); }
    });
  }

  /* Hero crossfade, every 6 seconds, paused for reduced motion. */
  var slides = document.querySelectorAll(".hero-slide");
  if (slides.length > 1 && !reduced) {
    var current = 0;
    slides[0].classList.add("active");
    setInterval(function () {
      slides[current].classList.remove("active");
      current = (current + 1) % slides.length;
      slides[current].classList.add("active");
    }, 6000);
  } else if (slides.length) {
    slides[0].classList.add("active");
  }

  /* Service highlights (home) */
  var highlights = el("service-highlights");
  if (highlights && D.highlights) {
    highlights.innerHTML = D.highlights.map(function (slug, i) {
      var s = serviceBySlug(slug); if (!s) return "";
      return '<a class="highlight-row" href="' + base + 'services/#' + s.slug + '">' +
        '<span class="highlight-num" aria-hidden="true">' + ("0" + (i + 1)).slice(-2) + "</span>" +
        "<span><h3>" + esc(s.name) + "</h3><p>" + esc(s.who) + "</p></span>" +
        '<span class="highlight-arrow">Read more &rarr;</span></a>';
    }).join("");
  }

  /* Who we serve (home) */
  var audiences = el("audience-grid");
  if (audiences && D.audiences) {
    audiences.innerHTML = D.audiences.map(function (a) {
      return '<div class="audience-cell"><h3>' + esc(a.level) + "</h3><p>" + esc(a.needs) + "</p></div>";
    }).join("");
  }

  /* How it works (home) */
  var steps = el("steps-list");
  if (steps && D.steps) {
    steps.innerHTML = D.steps.map(function (s, i) {
      return '<li><span class="step-num" aria-hidden="true">' + (i + 1) + "</span><h3>" +
        esc(s.title) + "</h3><p>" + esc(s.text) + "</p></li>";
    }).join("");
  }

  /* Plaque wall. Standards by default; real award plaques replace them when
     the CMS holds plaques. Standards are commitments, never dressed as awards. */
  function plaqueHTML(head, title, text, meta, link) {
    return '<article class="plaque"><span class="screw tl"></span><span class="screw tr"></span>' +
      '<span class="screw bl"></span><span class="screw br"></span>' +
      '<p class="plaque-head">' + esc(head) + "</p><h3>" + esc(title) + "</h3><p>" + esc(text) + "</p>" +
      (meta ? '<p class="plaque-meta">' + esc(meta) + "</p>" : "") +
      (link ? '<p class="plaque-meta"><a href="' + esc(link) + '" rel="noopener" target="_blank">Verify</a></p>' : "") +
      "</article>";
  }
  function renderStandards(target) {
    if (!target || !D.standards) return;
    target.innerHTML = D.standards.map(function (s) {
      return plaqueHTML("Our Standards", s.title, s.text, "", "");
    }).join("");
  }
  var walls = document.querySelectorAll("[data-plaque-wall]");
  walls.forEach(renderStandards);

  /* Scrolling record strip with pause button. Standards until real records exist. */
  function renderStrip(items) {
    document.querySelectorAll("[data-record-strip]").forEach(function (shell) {
      var track = shell.querySelector(".strip-track");
      if (!track) return;
      var html = items.map(function (t) {
        return '<span class="strip-item">' + esc(t) + "</span>";
      }).join("");
      track.innerHTML = html + html; /* doubled for a seamless loop */
      var btn = shell.querySelector(".strip-pause");
      if (btn && !btn.dataset.bound) {
        btn.dataset.bound = "1";
        btn.addEventListener("click", function () {
          var paused = shell.classList.toggle("paused");
          btn.textContent = paused ? "Play" : "Pause";
          btn.setAttribute("aria-pressed", paused ? "true" : "false");
        });
      }
    });
  }
  if (D.standards) renderStrip(D.standards.map(function (s) { return s.title; }));

  /* Sample gallery + full screen viewer */
  function renderSamples(target, limit) {
    if (!target || !D.samples) return;
    var list = limit ? D.samples.slice(0, limit) : D.samples;
    target.innerHTML = list.map(function (s) {
      return '<button type="button" class="sample-card" data-sample="' + esc(s.file) +
        '" data-title="' + esc(s.title) + '" aria-label="Open document: ' + esc(s.title) + '">' +
        '<img src="' + base + "assets/images/" + esc(s.file) + '" alt="Finished document for a ' +
        esc(s.title) + ', details protected for confidentiality" width="900" height="1273" loading="lazy">' +
        '<span class="sample-meta"><h3>' +
        esc(s.title) + "</h3><p>" + esc(s.level) + "</p></span></button>";
    }).join("");
  }
  renderSamples(el("sample-preview"), 5);
  renderSamples(el("sample-gallery"), 0);

  var viewer = el("sample-viewer");
  if (viewer) {
    var vImg = viewer.querySelector("img"), vCap = viewer.querySelector("figcaption");
    var lastFocus = null;
    function closeViewer() {
      viewer.classList.remove("open");
      document.body.style.overflow = "";
      if (lastFocus) lastFocus.focus();
    }
    document.addEventListener("click", function (e) {
      var card = e.target.closest ? e.target.closest("[data-sample]") : null;
      if (!card) return;
      lastFocus = card;
      vImg.src = base + "assets/images/" + card.getAttribute("data-sample");
      vImg.alt = "Finished document: " + card.getAttribute("data-title") + ".";
      vCap.textContent = card.getAttribute("data-title");
      viewer.classList.add("open");
      document.body.style.overflow = "hidden";
      viewer.querySelector(".viewer-close").focus();
    });
    viewer.querySelector(".viewer-close").addEventListener("click", closeViewer);
    viewer.addEventListener("click", function (e) { if (e.target === viewer) closeViewer(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && viewer.classList.contains("open")) closeViewer();
    });
  }

  /* Services page: grouped entries, sticky filter, search */
  var servicesRoot = el("services-root");
  if (servicesRoot && D.services) {
    var flip = false;
    servicesRoot.innerHTML = (D.categories || []).map(function (cat) {
      var items = D.services.filter(function (s) { return s.category === cat.id; });
      var entries = items.map(function (s) {
        flip = !flip;
        return '<article class="service-entry service-card' + (flip ? " flip" : "") + '" id="' + s.slug +
          '" data-category="' + cat.id + '" data-search="' +
          esc((s.name + " " + s.who + " " + s.summary).toLowerCase()) + '">' +
          '<div class="service-media"><img src="' + base + "assets/images/" + esc(s.image) +
          '" alt="' + esc(s.imageAlt) + '" width="1200" height="900" loading="lazy"></div>' +
          '<div class="service-body"><p class="service-who">' + esc(cat.name) + "</p><h3>" + esc(s.name) + "</h3>" +
          "<p><strong>Who it is for:</strong> " + esc(s.who) + "</p><p>" + esc(s.summary) + "</p>" +
          '<div class="service-outcome"><p><strong>What it does for you:</strong> ' + esc(s.outcome) + "</p></div>" +
          "<h4>What is included</h4><ul class=\"inclusions\">" +
          s.inclusions.map(function (i) { return "<li>" + esc(i) + "</li>"; }).join("") + "</ul>" +
          '<p class="quote-note">Request a quote</p><div class="service-actions">' +
          '<a class="btn" href="' + base + "request/?service=" + s.slug + '">Request this document</a>' +
          "</div></div></article>";
      }).join("");
      return '<div class="service-category" data-category-block="' + cat.id + '"><p class="eyebrow">' +
        esc(cat.name) + "</p><h2>" + esc(cat.name) + "</h2>" + entries + "</div>";
    }).join("");

    var activeFilter = "all", query = "";
    function applyFilter() {
      var visible = 0;
      servicesRoot.querySelectorAll(".service-entry").forEach(function (entry) {
        var okCat = activeFilter === "all" || entry.getAttribute("data-category") === activeFilter;
        var okSearch = !query || entry.getAttribute("data-search").indexOf(query) !== -1;
        var show = okCat && okSearch;
        entry.classList.toggle("hidden", !show);
        if (show) visible++;
      });
      servicesRoot.querySelectorAll("[data-category-block]").forEach(function (block) {
        var any = block.querySelector(".service-entry:not(.hidden)");
        block.classList.toggle("hidden", !any);
      });
      var none = el("no-results");
      if (none) none.classList.toggle("hidden", visible > 0);
    }
    document.querySelectorAll("[data-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeFilter = btn.getAttribute("data-filter");
        document.querySelectorAll("[data-filter]").forEach(function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        applyFilter();
      });
    });
    var search = el("service-search");
    if (search) search.addEventListener("input", function () {
      query = search.value.trim().toLowerCase(); applyFilter();
    });
    if (window.location.hash) {
      var target = document.querySelector(window.location.hash);
      if (target) setTimeout(function () { target.scrollIntoView(); }, 60);
    }
  }

  /* Values (about page) */
  var values = el("values-list");
  if (values && D.values) {
    values.innerHTML = D.values.map(function (v) {
      return '<div class="value-item"><h3>' + esc(v.title) + "</h3><p>" + esc(v.text) +
        '</p><p class="means">' + esc(v.means) + "</p></div>";
    }).join("");
  }

  /* Counters animate once when visible */
  function animateCounters(scope) {
    var nums = scope.querySelectorAll(".counter .num[data-count]");
    if (!("IntersectionObserver" in window) || reduced) {
      nums.forEach(function (n) { n.textContent = n.getAttribute("data-count") + (n.getAttribute("data-suffix") || ""); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        var end = parseFloat(entry.target.getAttribute("data-count")) || 0;
        var suffix = entry.target.getAttribute("data-suffix") || "";
        var start = null;
        function tick(ts) {
          if (!start) start = ts;
          var p = Math.min((ts - start) / 1600, 1);
          entry.target.textContent = Math.round(end * p).toLocaleString() + suffix;
          if (p < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.4 });
    nums.forEach(function (n) { io.observe(n); });
  }


  /* Motion themes. All styling lives in assets/css/site.css.
     This only marks elements for reveal, reports scroll progress
     for the sunset pages, and drops a ripple where a visitor
     touches the home hero. */
  (function motionThemes() {
    var page = document.body.className;
    var themed = /page-(home|services|sunset)/.test(page);
    if (!themed || reduced) return;
    document.body.classList.add("motion-ready");

    var targets = document.querySelectorAll(
      "main section .wrap > *, .service-card, .plaque, .sample-card, " +
      ".highlight-row, .audience-cell, .steps li, .value-item, " +
      ".contact-card, .form-shell, .something-else");
    var seen = [];
    targets.forEach(function (node) {
      if (seen.indexOf(node) !== -1) return;
      seen.push(node);
      node.classList.add("reveal");
      node.style.setProperty("--d", ((seen.length % 4) * 0.09) + "s");
    });
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("in-view");
          io.unobserve(entry.target);
        });
      }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" });
      seen.forEach(function (node) { io.observe(node); });
    } else {
      seen.forEach(function (node) { node.classList.add("in-view"); });
    }

    setTimeout(function () { seen.forEach(function (n) { n.classList.add("in-view"); }); }, 2500);

    if (page.indexOf("page-sunset") !== -1) {
      var ticking = false;
      function sunset() {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        var progress = max > 0 ? Math.min(window.scrollY / max, 1) : 0;
        document.body.style.setProperty("--sunset", progress.toFixed(3));
        ticking = false;
      }
      window.addEventListener("scroll", function () {
        if (!ticking) { ticking = true; requestAnimationFrame(sunset); }
      }, { passive: true });
      sunset();
    }

    if (page.indexOf("page-home") !== -1) {
      var hero = document.querySelector(".hero");
      if (hero) {
        var last = 0;
        hero.addEventListener("pointerdown", function (e) {
          var now = Date.now();
          if (now - last < 350) return;
          last = now;
          var box = hero.getBoundingClientRect();
          var ripple = document.createElement("span");
          ripple.className = "pond-ripple";
          ripple.setAttribute("aria-hidden", "true");
          ripple.style.setProperty("--x", (e.clientX - box.left) + "px");
          ripple.style.setProperty("--y", (e.clientY - box.top) + "px");
          hero.appendChild(ripple);
          setTimeout(function () { ripple.remove(); }, 2500);
        });
      }
    }
  })();

  /* CMS content: only replaces defaults when real entries exist. */
  function applyCMS() {
    if (!window.GED_Firebase || !window.GED_Firebase.isConfigured()) return;
    var F = window.GED_Firebase;
    F.readCollection("plaques").then(function (plaques) {
      var real = plaques.filter(function (p) { return p.title; });
      if (!real.length) return;
      walls.forEach(function (wall) {
        wall.innerHTML = real.map(function (p) {
          var meta = [p.awardingBody, p.year].filter(Boolean).join(" · ");
          return plaqueHTML("Award", p.title, p.description || "", meta, p.verificationUrl || "");
        }).join("");
      });
      var heading = el("plaque-wall-heading");
      if (heading) heading.textContent = "The Plaque Wall";
    });
    F.readCollection("records").then(function (records) {
      var real = records.filter(function (r) { return r.label && r.number !== undefined && r.number !== ""; });
      var shell = el("counters-section");
      if (!real.length || !shell) return;
      shell.classList.remove("hidden");
      el("counters").innerHTML = real.map(function (r) {
        return '<div class="counter"><div class="num" data-count="' + esc(r.number) +
          '" data-suffix="' + esc(r.suffix || "") + '">0</div><div class="label">' + esc(r.label) + "</div></div>";
      }).join("");
      animateCounters(shell);
    });
    F.readCollection("timeline").then(function (items) {
      var real = items.filter(function (t) { return t.title; });
      if (!real.length) return;
      renderStrip(real.map(function (t) { return (t.date ? t.date + " · " : "") + t.title; }));
      var shell = el("timeline-section");
      if (shell) {
        shell.classList.remove("hidden");
        el("timeline-list").innerHTML = real.map(function (t) {
          return '<li><span class="when">' + esc(t.date || "") + "</span><h3>" + esc(t.title) +
            "</h3><p>" + esc(t.description || "") + "</p></li>";
        }).join("");
      }
    });
    F.readCollection("testimonials").then(function (items) {
      var real = items.filter(function (t) { return t.quote && t.permissionGiven; });
      var shell = el("testimonials-section");
      if (!real.length || !shell) return;
      shell.classList.remove("hidden");
      el("testimonials-list").innerHTML = real.map(function (t) {
        return '<figure class="testimonial"><blockquote>&ldquo;' + esc(t.quote) + '&rdquo;</blockquote>' +
          "<figcaption>" + esc([t.name, t.role].filter(Boolean).join(", ")) + "</figcaption></figure>";
      }).join("");
    });
    F.readSettings().then(function (settings) {
      if (!settings) return;
      document.querySelectorAll("[data-contact-email]").forEach(function (node) {
        if (settings.contactEmail) {
          node.classList.remove("hidden");
          var a = node.querySelector("a");
          if (a) { a.href = "mailto:" + settings.contactEmail; a.textContent = settings.contactEmail; }
        }
      });
      document.querySelectorAll("[data-contact-phone]").forEach(function (node) {
        if (settings.contactPhone) {
          node.classList.remove("hidden");
          var a = node.querySelector("a");
          if (a) { a.href = "tel:" + settings.contactPhone.replace(/[^+0-9]/g, ""); a.textContent = settings.contactPhone; }
        }
      });
      document.querySelectorAll("[data-contact-whatsapp]").forEach(function (node) {
        if (settings.whatsappNumber) {
          node.classList.remove("hidden");
          var a = node.querySelector("a");
          if (a) {
            a.href = "https://wa.me/" + settings.whatsappNumber.replace(/[^0-9]/g, "");
            a.textContent = settings.whatsappNumber;
          }
        }
      });
      if (settings.heroImages && settings.heroImages.length && slides.length) {
        settings.heroImages.slice(0, slides.length).forEach(function (url, i) {
          var img = slides[i].querySelector("img");
          if (img && url) img.src = url;
        });
      }
    });
  }
  applyCMS();

  window.GED_Site = { esc: esc, categoryName: categoryName, serviceBySlug: serviceBySlug };
})();
