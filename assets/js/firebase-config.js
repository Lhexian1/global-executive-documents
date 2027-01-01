/* Firebase configuration for Global Executive Documents.
   Project: global-executive-documents, created 1 January 2027.
   These values identify the project. They are not passwords. Security comes
   from firestore.rules and storage.rules, not from hiding this config. */
window.GED_FIREBASE_CONFIG = {
  apiKey: "AIzaSyAX5z_04nxfvEoSN9Pl-9ur-54Px5WzIZE",
  authDomain: "global-executive-documents.firebaseapp.com",
  projectId: "global-executive-documents",
  storageBucket: "global-executive-documents.firebasestorage.app",
  messagingSenderId: "99869561965",
  appId: "1:99869561965:web:a8d2f4de2daf0555c21b64"
};
/* No Cloud Storage and no Blaze plan, by owner decision. The site takes
   requests through Firestore only, so uploads stay off permanently. */
window.GED_STORAGE_ENABLED = false;
/* App Check: paste the reCAPTCHA v3 site key here after registering the app in
   Firebase console > App Check. Leave empty until then. */
window.GED_APP_CHECK_SITE_KEY = "";
