/* Admin CMS. Requires Firebase sign in AND an admins/{uid} document.
   No preview entry, no demo data. When Firebase is not configured this page
   states exactly what setup is missing. */
(function () {
  "use strict";
  var D = window.GED_DATA || {};
  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var STATUSES = ["New", "In progress", "Quoted", "Completed", "Archived"];
  var state = { user: null, submissions: [], selected: null, idleTimer: null };

  var setupBox = el("admin-setup"), loginBox = el("admin-login"),
      lockedBox = el("admin-locked"), dashBox = el("admin-dashboard");

  if (!window.GED_Firebase || !window.GED_Firebase.isConfigured()) {
    setupBox.classList.remove("hidden");
    return;
  }

  var F = window.GED_Firebase;
  var firestoreCtx = null, authCtx = null;

  function showOnly(box) {
    [setupBox, loginBox, lockedBox, dashBox].forEach(function (b) {
      b.classList.toggle("hidden", b !== box);
    });
  }
  function status(id, kind, msg) {
    var n = el(id);
    n.className = "form-status show " + kind;
    n.textContent = msg;
  }

  function resetIdle() {
    clearTimeout(state.idleTimer);
    state.idleTimer = setTimeout(function () {
      if (authCtx) authCtx.fa.signOut(authCtx.auth);
    }, 30 * 60 * 1000);
  }
  ["click", "keydown", "touchstart"].forEach(function (evt) {
    document.addEventListener(evt, function () { if (state.user) resetIdle(); }, { passive: true });
  });

  Promise.all([F._auth(), F._firestore()]).then(function (r) {
    authCtx = r[0]; firestoreCtx = r[1];
    authCtx.fa.onAuthStateChanged(authCtx.auth, function (user) {
      state.user = user;
      if (!user) { showOnly(loginBox); return; }
      /* Admin check: admins/{uid} must exist. Rules enforce the same. */
      var fs = firestoreCtx.fs;
      fs.getDoc(fs.doc(firestoreCtx.db, "admins", user.uid)).then(function (snap) {
        if (!snap.exists()) { showOnly(lockedBox); return; }
        showOnly(dashBox);
        el("admin-user").textContent = user.email;
        resetIdle();
        loadInbox();
        loadEditors();
      }).catch(function () { showOnly(lockedBox); });
    });
  }).catch(function () {
    setupBox.classList.remove("hidden");
    el("setup-detail").textContent =
      "Firebase is configured but could not be reached. Check the config values and your connection, then reload.";
  });

  el("login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var email = el("login-email").value.trim(), pass = el("login-password").value;
    authCtx.fa.signInWithEmailAndPassword(authCtx.auth, email, pass).catch(function () {
      status("login-status", "error", "Sign in failed. Check the email and password and try again.");
    });
  });
  el("reset-password").addEventListener("click", function () {
    var email = el("login-email").value.trim();
    if (!email) { status("login-status", "error", "Enter your email address first, then choose reset."); return; }
    authCtx.fa.sendPasswordResetEmail(authCtx.auth, email).then(function () {
      status("login-status", "success", "Password reset email sent to " + email + ".");
    }).catch(function () {
      status("login-status", "error", "The reset email could not be sent. Check the address and try again.");
    });
  });
  function signOut() { if (authCtx) authCtx.fa.signOut(authCtx.auth); }
  el("sign-out").addEventListener("click", signOut);
  el("locked-sign-out").addEventListener("click", signOut);

  /* Tabs */
  document.querySelectorAll("[data-tab]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll("[data-tab]").forEach(function (b) {
        b.setAttribute("aria-selected", b === btn ? "true" : "false");
      });
      ["inbox", "content", "settings"].forEach(function (name) {
        el("tab-" + name).classList.toggle("hidden", name !== btn.getAttribute("data-tab"));
      });
    });
  });

  /* Inbox */
  function fmtDate(ts) {
    if (!ts) return "";
    var d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleString();
  }
  function loadInbox() {
    var fs = firestoreCtx.fs;
    var q = fs.query(fs.collection(firestoreCtx.db, "submissions"), fs.orderBy("createdAt", "desc"));
    fs.getDocs(q).then(function (snap) {
      state.submissions = [];
      snap.forEach(function (d) { var v = d.data(); v._id = d.id; state.submissions.push(v); });
      renderInbox();
    }).catch(function () {
      status("inbox-status", "error", "Submissions could not be loaded. Check that your account is on the admin list.");
    });
  }
  function filtered() {
    var search = el("inbox-search").value.trim().toLowerCase();
    var service = el("inbox-service").value;
    var statusFilter = el("inbox-status-filter").value;
    var dateFrom = el("inbox-date").value;
    return state.submissions.filter(function (s) {
      if (service && s.service !== service) return false;
      if (statusFilter && s.status !== statusFilter) return false;
      if (dateFrom && s.createdAt && s.createdAt.toDate) {
        if (s.createdAt.toDate() < new Date(dateFrom)) return false;
      }
      if (search) {
        var hay = [s.fullName, s.email, s.reference, s.serviceName, s.projectDetails]
          .join(" ").toLowerCase();
        if (hay.indexOf(search) === -1) return false;
      }
      return true;
    });
  }
  function renderInbox() {
    var unread = state.submissions.filter(function (s) { return !s.read; }).length;
    el("unread-count").textContent = unread ? "(" + unread + " unread)" : "";
    var rows = filtered().map(function (s) {
      return '<tr class="' + (s.read ? "" : "unread") + '"><td>' + esc(fmtDate(s.createdAt)) +
        "</td><td>" + esc(s.fullName) + "<br>" + esc(s.email) + "</td><td>" + esc(s.serviceName) +
        "</td><td>" + esc(s.reference || "") + '</td><td><span class="badge' +
        (s.status === "New" ? " new" : "") + '">' + esc(s.status || "New") + "</span></td>" +
        '<td><button type="button" class="btn btn-secondary btn-small" data-open="' + esc(s._id) +
        '">Open</button></td></tr>';
    }).join("");
    el("inbox-body").innerHTML = rows ||
      '<tr><td colspan="6">No submissions match. New requests will appear here.</td></tr>';
    el("inbox-body").querySelectorAll("[data-open]").forEach(function (btn) {
      btn.addEventListener("click", function () { openMessage(btn.getAttribute("data-open")); });
    });
  }
  ["inbox-search", "inbox-service", "inbox-status-filter", "inbox-date"].forEach(function (id) {
    el(id).addEventListener("input", renderInbox);
    el(id).addEventListener("change", renderInbox);
  });
  el("refresh-inbox").addEventListener("click", loadInbox);

  function openMessage(id) {
    var s = state.submissions.filter(function (x) { return x._id === id; })[0];
    if (!s) return;
    state.selected = s;
    var fs = firestoreCtx.fs;
    if (!s.read) {
      fs.updateDoc(fs.doc(firestoreCtx.db, "submissions", id), { read: true }).then(function () {
        s.read = true; renderInbox();
      }).catch(function () {});
    }
    var answers = Object.keys(s.answers || {}).map(function (k) {
      return "<dt>" + esc(k) + "</dt><dd>" + esc(s.answers[k]) + "</dd>";
    }).join("");
    var attachments = (s.attachments || []).map(function (a, i) {
      return '<li>' + esc(a.name) + ' <button type="button" class="btn btn-secondary btn-small" data-attachment="' +
        i + '">Open file</button></li>';
    }).join("");
    var wa = (s.phone || "").replace(/[^0-9]/g, "");
    el("message-detail").innerHTML =
      "<h3>" + esc(s.serviceName) + " · " + esc(s.reference || "") + "</h3><dl>" +
      "<dt>Received</dt><dd>" + esc(fmtDate(s.createdAt)) + "</dd>" +
      "<dt>Name</dt><dd>" + esc(s.fullName) + "</dd>" +
      "<dt>Email</dt><dd>" + esc(s.email) + "</dd>" +
      "<dt>Phone / WhatsApp</dt><dd>" + esc(s.phone) + "</dd>" +
      "<dt>Country</dt><dd>" + esc(s.country) + "</dd>" +
      "<dt>Career level</dt><dd>" + esc(s.careerLevel) + "</dd>" +
      "<dt>Target role or organisation</dt><dd>" + esc(s.targetRole || "") + "</dd>" +
      "<dt>Deadline</dt><dd>" + esc(s.deadline || "") + "</dd>" +
      "<dt>Preferred contact</dt><dd>" + esc(s.preferredContact || "") + "</dd>" +
      "<dt>Project details</dt><dd>" + esc(s.projectDetails) + "</dd>" + answers + "</dl>" +
      (attachments ? "<h4>Attachments</h4><ul>" + attachments + "</ul>" : "<p>No attachments.</p>") +
      '<div class="field"><label for="detail-status">Status</label><select id="detail-status">' +
      STATUSES.map(function (st) {
        return "<option" + (st === s.status ? " selected" : "") + ">" + st + "</option>";
      }).join("") + "</select></div>" +
      '<div class="field"><label for="detail-notes">Private notes</label>' +
      '<textarea id="detail-notes" rows="4">' + esc(s.notes || "") + "</textarea></div>" +
      '<div class="admin-toolbar">' +
      '<button type="button" class="btn btn-small" id="save-detail">Save status and notes</button>' +
      '<a class="btn btn-secondary btn-small" href="mailto:' + esc(s.email) +
      "?subject=" + encodeURIComponent("Your request " + (s.reference || "")) + '">Reply by email</a>' +
      (wa ? '<a class="btn btn-secondary btn-small" target="_blank" rel="noopener" href="https://wa.me/' +
        wa + '">Reply on WhatsApp</a>' : "") +
      '<button type="button" class="btn btn-danger btn-small" id="delete-detail">Delete submission</button></div>' +
      '<div class="form-status" id="detail-status-msg" role="status"></div>';
    el("message-detail").classList.remove("hidden");
    el("message-detail").scrollIntoView({ behavior: "smooth" });

    el("message-detail").querySelectorAll("[data-attachment]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var att = s.attachments[Number(btn.getAttribute("data-attachment"))];
        F._storage().then(function (ctx) {
          return ctx.st.getDownloadURL(ctx.st.ref(ctx.storage, att.path));
        }).then(function (url) { window.open(url, "_blank", "noopener"); })
          .catch(function () {
            status("detail-status-msg", "error", "That file could not be opened. Check Storage is enabled.");
          });
      });
    });
    el("save-detail").addEventListener("click", function () {
      fs.updateDoc(fs.doc(firestoreCtx.db, "submissions", id), {
        status: el("detail-status").value,
        notes: el("detail-notes").value
      }).then(function () {
        s.status = el("detail-status").value;
        s.notes = el("detail-notes").value;
        renderInbox();
        status("detail-status-msg", "success", "Saved.");
      }).catch(function () {
        status("detail-status-msg", "error", "Could not save. Please try again.");
      });
    });
    el("delete-detail").addEventListener("click", function () {
      if (!window.confirm("Delete this submission and its files permanently?")) return;
      var deletions = (s.attachments || []).map(function (a) {
        return F._storage().then(function (ctx) {
          return ctx.st.deleteObject(ctx.st.ref(ctx.storage, a.path));
        }).catch(function () {});
      });
      Promise.all(deletions).then(function () {
        return fs.deleteDoc(fs.doc(firestoreCtx.db, "submissions", id));
      }).then(function () {
        state.submissions = state.submissions.filter(function (x) { return x._id !== id; });
        el("message-detail").classList.add("hidden");
        renderInbox();
      }).catch(function () {
        status("detail-status-msg", "error", "Delete failed. Please try again.");
      });
    });
  }

  el("export-csv").addEventListener("click", function () {
    var cols = ["reference", "createdAt", "serviceName", "fullName", "email", "phone",
      "country", "careerLevel", "targetRole", "deadline", "preferredContact", "status", "projectDetails"];
    function cell(v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }
    var lines = [cols.join(",")].concat(filtered().map(function (s) {
      return cols.map(function (c) {
        return cell(c === "createdAt" ? fmtDate(s.createdAt) : s[c]);
      }).join(",");
    }));
    var blob = new Blob([lines.join("\n")], { type: "text/csv" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "global-executive-documents-submissions.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  });

  /* Content editors */
  var EDITORS = [
    { collection: "services", title: "Services (CMS overrides)", fields: [
      ["slug", "Service slug", "text"], ["name", "Name", "text"],
      ["who", "Who it is for", "text"], ["summary", "Summary", "textarea"],
      ["outcome", "What it does for the client", "textarea"]] },
    { collection: "plaques", title: "Award plaques", fields: [
      ["title", "Award title", "text"], ["awardingBody", "Awarding body", "text"],
      ["year", "Year", "text"], ["description", "Description", "textarea"],
      ["verificationUrl", "Verification link", "text"], ["imageUrl", "Image URL", "text"]] },
    { collection: "records", title: "Record counters", fields: [
      ["label", "Label, for example Documents delivered", "text"],
      ["number", "Number", "text"], ["suffix", "Suffix, for example +", "text"]] },
    { collection: "timeline", title: "Scrolling record timeline", fields: [
      ["date", "Date", "text"], ["title", "Title", "text"],
      ["description", "Short description", "textarea"]] },
    { collection: "heroTexts", title: "Hero texts (editable, orderable, hideable)", fields: [
      ["document", "Document name", "text"], ["service", "Service slug for the request form", "text"],
      ["headline", "Headline", "textarea"], ["supporting", "Supporting line", "textarea"],
      ["order", "Order (0 first, then 1, 2, 3)", "text"],
      ["hidden", "Hidden from the site", "checkbox"]] },
    { collection: "testimonials", title: "Testimonials", fields: [
      ["quote", "Quote", "textarea"], ["name", "Name or initials", "text"],
      ["role", "Role", "text"], ["permissionGiven", "Permission given", "checkbox"]] }
  ];

  function loadEditors() {
    var root = el("content-editors");
    root.innerHTML = "";
    EDITORS.forEach(function (editor) {
      var section = document.createElement("section");
      section.className = "tight";
      section.innerHTML = "<h3>" + esc(editor.title) + '</h3><div data-items></div>' +
        '<button type="button" class="btn btn-secondary btn-small" data-add>Add entry</button> ' +
        '<span class="help">Entries appear on the public site automatically. Leave a section empty to keep it hidden.</span>';
      root.appendChild(section);
      var itemsBox = section.querySelector("[data-items]");
      function renderItem(data, docId) {
        var item = document.createElement("div");
        item.className = "editor-item";
        item.innerHTML = editor.fields.map(function (f) {
          var key = f[0], label = f[1], type = f[2];
          if (type === "checkbox") {
            return '<div class="field consent"><input type="checkbox" data-field="' + key + '"' +
              (data[key] ? " checked" : "") + '><label>' + esc(label) + "</label></div>";
          }
          if (type === "textarea") {
            return '<div class="field"><label>' + esc(label) + '</label><textarea data-field="' +
              key + '" rows="3">' + esc(data[key] || "") + "</textarea></div>";
          }
          return '<div class="field"><label>' + esc(label) + '</label><input type="text" data-field="' +
            key + '" value="' + esc(data[key] || "") + '"></div>';
        }).join("") +
          '<button type="button" class="btn btn-small" data-save>Save</button> ' +
          (docId ? '<button type="button" class="btn btn-danger btn-small" data-delete>Delete</button>' : "") +
          ' <span data-msg role="status"></span>';
        itemsBox.appendChild(item);
        item.querySelector("[data-save]").addEventListener("click", function () {
          var payload = {};
          item.querySelectorAll("[data-field]").forEach(function (input) {
            payload[input.getAttribute("data-field")] =
              input.type === "checkbox" ? input.checked : input.value.trim();
          });
          var fs = firestoreCtx.fs;
          var ref = docId ? fs.doc(firestoreCtx.db, editor.collection, docId)
                          : fs.doc(fs.collection(firestoreCtx.db, editor.collection));
          fs.setDoc(ref, payload, { merge: true }).then(function () {
            item.querySelector("[data-msg]").textContent = "Saved.";
            if (!docId) loadEditors();
          }).catch(function () {
            item.querySelector("[data-msg]").textContent = "Save failed.";
          });
        });
        var del = item.querySelector("[data-delete]");
        if (del) del.addEventListener("click", function () {
          if (!window.confirm("Delete this entry?")) return;
          var fs = firestoreCtx.fs;
          fs.deleteDoc(fs.doc(firestoreCtx.db, editor.collection, docId)).then(loadEditors);
        });
      }
      F.readCollection(editor.collection).then(function (items) {
        items.forEach(function (item) { renderItem(item, item._id); });
      });
      section.querySelector("[data-add]").addEventListener("click", function () {
        renderItem({}, null);
      });
    });
    loadSettings();
  }

  function loadSettings() {
    F.readSettings().then(function (settings) {
      el("setting-email").value = settings.contactEmail || "";
      el("setting-phone").value = settings.contactPhone || "";
      el("setting-whatsapp").value = settings.whatsappNumber || "";
      el("setting-hero").value = (settings.heroImages || []).join("\n");
    });
  }
  el("save-settings").addEventListener("click", function () {
    var fs = firestoreCtx.fs;
    fs.setDoc(fs.doc(firestoreCtx.db, "settings", "site"), {
      contactEmail: el("setting-email").value.trim(),
      contactPhone: el("setting-phone").value.trim(),
      whatsappNumber: el("setting-whatsapp").value.trim(),
      heroImages: el("setting-hero").value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean)
    }, { merge: true }).then(function () {
      status("settings-status", "success", "Settings saved. Contact blocks now show on the public site.");
    }).catch(function () {
      status("settings-status", "error", "Settings could not be saved.");
    });
  });

  /* Service filter options */
  var serviceFilter = el("inbox-service");
  serviceFilter.innerHTML = '<option value="">All services</option>' +
    (D.services || []).map(function (s) {
      return '<option value="' + s.slug + '">' + esc(s.name) + "</option>";
    }).join("") +
    '<option value="something-else">Something else</option>' +
    '<option value="general-contact">General contact</option>';
})();
