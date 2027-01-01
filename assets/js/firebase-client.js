/* Firebase client. Loads the modular SDK from the gstatic CDN only when a real
   config is present in firebase-config.js. Every function fails honestly when
   Firebase is not configured. */
(function () {
  "use strict";
  var SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
  var appPromise = null;

  function isConfigured() {
    var c = window.GED_FIREBASE_CONFIG || {};
    return Boolean(c.apiKey && c.projectId);
  }
  function storageConfigured() {
    var c = window.GED_FIREBASE_CONFIG || {};
    return Boolean(isConfigured() && c.storageBucket && window.GED_STORAGE_ENABLED);
  }

  function loadApp() {
    if (!isConfigured()) return Promise.reject(new Error("firebase-not-configured"));
    if (!appPromise) {
      appPromise = import(SDK + "firebase-app.js").then(function (mod) {
        var app = mod.initializeApp(window.GED_FIREBASE_CONFIG);
        if (window.GED_APP_CHECK_SITE_KEY) {
          return import(SDK + "firebase-app-check.js").then(function (ac) {
            ac.initializeAppCheck(app, {
              provider: new ac.ReCaptchaV3Provider(window.GED_APP_CHECK_SITE_KEY),
              isTokenAutoRefreshEnabled: true
            });
            return app;
          }).catch(function () { return app; });
        }
        return app;
      });
    }
    return appPromise;
  }

  function firestore() {
    return Promise.all([loadApp(), import(SDK + "firebase-firestore.js")]).then(function (r) {
      return { db: r[1].getFirestore(r[0]), fs: r[1] };
    });
  }
  function auth() {
    return Promise.all([loadApp(), import(SDK + "firebase-auth.js")]).then(function (r) {
      return { auth: r[1].getAuth(r[0]), fa: r[1] };
    });
  }
  function storage() {
    if (!storageConfigured()) return Promise.reject(new Error("storage-not-configured"));
    return Promise.all([loadApp(), import(SDK + "firebase-storage.js")]).then(function (r) {
      return { storage: r[1].getStorage(r[0]), st: r[1] };
    });
  }

  /* Read a public CMS collection. Resolves to [] when not configured or empty,
     so callers fall back to built in content. */
  function readCollection(name) {
    if (!isConfigured()) return Promise.resolve([]);
    return firestore().then(function (ctx) {
      return ctx.fs.getDocs(ctx.fs.collection(ctx.db, name)).then(function (snap) {
        var out = [];
        snap.forEach(function (d) { var v = d.data(); v._id = d.id; out.push(v); });
        return out;
      });
    }).catch(function () { return []; });
  }
  function readSettings() {
    if (!isConfigured()) return Promise.resolve({});
    return firestore().then(function (ctx) {
      return ctx.fs.getDoc(ctx.fs.doc(ctx.db, "settings", "site")).then(function (snap) {
        return snap.exists() ? snap.data() : {};
      });
    }).catch(function () { return {}; });
  }

  function makeReference() {
    var part = Math.random().toString(36).slice(2, 8).toUpperCase();
    return "GED-" + new Date().getFullYear() + "-" + part;
  }

  /* Save a submission. Resolves only after Firestore confirms the write.
     Uploads run first so attachment metadata is stored with the record. */
  function submitRequest(payload, files, onProgress) {
    if (!isConfigured()) return Promise.reject(new Error("firebase-not-configured"));
    if (files && files.length && !storageConfigured()) {
      return Promise.reject(new Error("storage-not-configured"));
    }
    var reference = makeReference();
    var submissionId = reference.toLowerCase() + "-" + Date.now().toString(36);
    var attachments = [];
    var uploadChain = Promise.resolve();
    if (files && files.length) {
      uploadChain = storage().then(function (ctx) {
        var total = files.reduce(function (s, f) { return s + f.size; }, 0);
        var sent = 0;
        return files.reduce(function (chain, file) {
          return chain.then(function () {
            var safeName = file.name.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120);
            var path = "submissions/" + submissionId + "/" + safeName;
            var ref = ctx.st.ref(ctx.storage, path);
            var task = ctx.st.uploadBytesResumable(ref, file, { contentType: file.type });
            return new Promise(function (resolve, reject) {
              var last = 0;
              task.on("state_changed", function (snap) {
                sent += snap.bytesTransferred - last;
                last = snap.bytesTransferred;
                if (onProgress && total > 0) onProgress(Math.round((sent / total) * 100));
              }, reject, function () {
                attachments.push({ name: safeName, path: path, size: file.size, type: file.type });
                resolve();
              });
            });
          });
        }, Promise.resolve());
      });
    }
    return uploadChain.then(function () {
      return firestore();
    }).then(function (ctx) {
      var doc = Object.assign({}, payload, {
        reference: reference,
        attachments: attachments,
        status: "New",
        read: false,
        notes: "",
        createdAt: ctx.fs.serverTimestamp()
      });
      return ctx.fs.setDoc(ctx.fs.doc(ctx.db, "submissions", submissionId), doc)
        .then(function () { return { reference: reference, id: submissionId }; });
    });
  }

  window.GED_Firebase = {
    isConfigured: isConfigured,
    storageConfigured: storageConfigured,
    readCollection: readCollection,
    readSettings: readSettings,
    submitRequest: submitRequest,
    _firestore: firestore,
    _auth: auth,
    _storage: storage
  };
})();
