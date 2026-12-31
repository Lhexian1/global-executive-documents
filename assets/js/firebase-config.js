/* Firebase configuration for Global Executive Documents.
   Paste the web app config from the Firebase console here.
   Firebase console > Project settings > Your apps > Web app > SDK setup and configuration.
   These values identify the project. They are not passwords. Security comes from
   firestore.rules and storage.rules, not from hiding this config.
   Until apiKey and projectId are filled in, the public site runs on its built in
   content, the request form explains that online requests are not yet connected,
   and the admin page explains what setup is missing. Nothing is faked. */
window.GED_FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};
/* App Check: paste the reCAPTCHA v3 site key here after registering the app in
   Firebase console > App Check. Leave empty until then. */
window.GED_APP_CHECK_SITE_KEY = "";
