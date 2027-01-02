/* Shared request and contact form system.
   One form, service specific questions from data.js. Validates on screen,
   never claims success unless Firestore confirms the save. */
(function () {
  "use strict";
  var form = document.getElementById("request-form");
  if (!form) return;
  var D = window.GED_DATA || {};
  var base = document.body.getAttribute("data-base") || "../";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function el(id) { return document.getElementById(id); }

  var serviceSelect = el("field-service");
  var specificBox = el("service-questions");
  var statusBox = el("form-status");
  var submitBtn = el("submit-btn");
  var submitting = false;

  /* Build the service picker: 20 services, Something else, general contact. */
  var options = '<option value="">Choose a document or enquiry type</option>';
  (D.categories || []).forEach(function (cat) {
    options += '<optgroup label="' + esc(cat.name) + '">';
    (D.services || []).filter(function (s) { return s.category === cat.id; }).forEach(function (s) {
      options += '<option value="' + s.slug + '">' + esc(s.name) + "</option>";
    });
    options += "</optgroup>";
  });
  options += '<option value="something-else">Something else</option>' +
    '<option value="general-contact">General contact</option>';
  serviceSelect.innerHTML = options;

  var EXTRA_QUESTIONS = {
    "something-else": [
      { id: "documentType", label: "What document do you need?", type: "text", required: true },
      { id: "documentPurpose", label: "Who will read it, and what should it help you do?", type: "textarea", required: true }
    ],
    "general-contact": [
      { id: "enquiryTopic", label: "What is your enquiry about?", type: "text", required: true }
    ]
  };

  function questionsFor(slug) {
    if (EXTRA_QUESTIONS[slug]) return EXTRA_QUESTIONS[slug];
    var s = (D.services || []).filter(function (x) { return x.slug === slug; })[0];
    return s ? s.questions : [];
  }
  function serviceName(slug) {
    if (slug === "something-else") return "Something else";
    if (slug === "general-contact") return "General contact";
    var s = (D.services || []).filter(function (x) { return x.slug === slug; })[0];
    return s ? s.name : slug;
  }

  function renderQuestions() {
    var slug = serviceSelect.value;
    var qs = questionsFor(slug);
    var legend = el("service-questions-legend");
    if (legend) legend.textContent = slug ? "About your " + serviceName(slug).toLowerCase() : "About your request";
    specificBox.innerHTML = qs.map(function (q) {
      var id = "q-" + q.id;
      var control;
      if (q.type === "textarea") {
        control = '<textarea id="' + id + '" name="' + q.id + '" rows="4"></textarea>';
      } else if (q.type === "select") {
        control = '<select id="' + id + '" name="' + q.id + '"><option value="">Choose one</option>' +
          (q.options || []).map(function (o) { return "<option>" + esc(o) + "</option>"; }).join("") + "</select>";
      } else {
        control = '<input type="text" id="' + id + '" name="' + q.id + '" autocomplete="off">';
      }
      return '<div class="field"><label for="' + id + '">' + esc(q.label) +
        (q.required ? ' <span aria-hidden="true">*</span>' : "") + "</label>" + control +
        (q.help ? '<p class="help">' + esc(q.help) + "</p>" : "") +
        '<p class="field-error" id="err-' + id + '" role="alert"></p></div>';
    }).join("");
  }
  serviceSelect.addEventListener("change", renderQuestions);

  /* Preselect from ?service=slug */
  var params = new URLSearchParams(window.location.search);
  var wanted = params.get("service");
  if (wanted && serviceSelect.querySelector('option[value="' + wanted + '"]')) {
    serviceSelect.value = wanted;
  }
  renderQuestions();
  var docName = params.get("document");
  if (docName) {
    var details = el("field-details");
    if (details && !details.value) details.value = "Document requested: " + docName + ".\n\n";
  }

  function setError(fieldId, message) {
    var input = el(fieldId), err = el("err-" + fieldId);
    if (err) { err.textContent = message || ""; err.classList.toggle("show", Boolean(message)); }
    if (input) input.setAttribute("aria-invalid", message ? "true" : "false");
    return !message;
  }
  function showStatus(kind, html) {
    statusBox.className = "form-status show " + kind;
    statusBox.innerHTML = html;
    statusBox.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function value(id) { var n = el(id); return n ? n.value.trim() : ""; }

  function validate() {
    var firstBad = null;
    function check(fieldId, message) {
      var ok = setError(fieldId, message);
      if (!ok && !firstBad) firstBad = el(fieldId);
      return ok;
    }
    var ok = true;
    ok = check("field-service", serviceSelect.value ? "" : "Please choose a document or enquiry type.") && ok;
    ok = check("field-name", value("field-name").length >= 2 ? "" : "Please enter your full name.") && ok;
    var email = value("field-email");
    ok = check("field-email", /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "" : "Please enter a valid email address.") && ok;
    ok = check("field-phone", value("field-phone").length >= 5 ? "" : "Please enter a phone or WhatsApp number.") && ok;
    ok = check("field-country", value("field-country") ? "" : "Please enter your country.") && ok;
    ok = check("field-level", value("field-level") ? "" : "Please choose your career level.") && ok;
    ok = check("field-details", value("field-details").length >= 20 ? "" :
      "Please tell us a little more, at least 20 characters, so we can quote accurately.") && ok;
    var contact = form.querySelector('input[name="preferredContact"]:checked');
    var contactErr = el("err-preferred-contact");
    if (contactErr) {
      contactErr.textContent = contact ? "" : "Please choose how we should reply.";
      contactErr.classList.toggle("show", !contact);
    }
    if (!contact) { ok = false; if (!firstBad) firstBad = form.querySelector('input[name="preferredContact"]'); }
    questionsFor(serviceSelect.value).forEach(function (q) {
      if (!q.required) return;
      var v = value("q-" + q.id);
      ok = check("q-" + q.id, v ? "" : "This answer helps us prepare your quote. Please complete it.") && ok;
    });
    var consent = el("field-consent");
    ok = check("field-consent", consent.checked ? "" :
      "Please confirm you have read the Privacy Policy so we can handle your request.") && ok;
    if (firstBad) firstBad.focus();
    return ok;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (submitting) return;
    statusBox.className = "form-status";
    if (!validate()) {
      showStatus("error", "<strong>Please check the highlighted fields.</strong> Nothing has been sent yet.");
      return;
    }
    if (value("field-website")) { /* honeypot filled: silently stop */
      showStatus("info", "Thank you. Your request has been noted.");
      return;
    }
    var answers = {};
    questionsFor(serviceSelect.value).forEach(function (q) {
      answers[q.id] = value("q-" + q.id);
    });
    var payload = {
      service: serviceSelect.value,
      serviceName: serviceName(serviceSelect.value),
      fullName: value("field-name"),
      email: value("field-email"),
      phone: value("field-phone"),
      country: value("field-country"),
      careerLevel: value("field-level"),
      targetRole: value("field-target"),
      deadline: value("field-deadline"),
      preferredContact: (form.querySelector('input[name="preferredContact"]:checked') || {}).value || "",
      projectDetails: value("field-details"),
      answers: answers,
      consent: true,
      honeypot: "",
      source: "website"
    };

    if (!window.GED_Firebase || !window.GED_Firebase.isConfigured()) {
      showStatus("info",
        "<strong>Online requests are not yet connected, so your request has not been sent.</strong> " +
        "Your answers are still on this page. Please keep them safe and try again once the request " +
        "service is switched on, or use the contact details on this page if they are shown.");
      return;
    }

    submitting = true;
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending your request...";

    window.GED_Firebase.submitRequest(payload, [], null).then(function (result) {
      showStatus("success",
        "<strong>Thank you. Your request has been received.</strong><br>" +
        "Your reference number is <strong>" + esc(result.reference) + "</strong>. " +
        "We will reply with a quote using your preferred contact method. " +
        "Please keep the reference number for any follow up.");
      form.reset();
      renderQuestions();
    }).catch(function (err) {
      var msg = "<strong>Your request could not be sent, so it has not been received.</strong> " +
        "Please check your connection and try again. Your answers are still on this page.";
      showStatus("error", msg);
    }).finally(function () {
      submitting = false;
      submitBtn.disabled = false;
      submitBtn.textContent = "Send my request";
    });
  });
})();
