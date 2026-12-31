# Global Executive Documents

Static website for **globalexecutivedocument.com**. Plain HTML, CSS and JavaScript with no build step, so GitHub Pages serves it directly from the repository root. Firebase provides form submissions (Firestore), file uploads (Storage), administrator sign in (Authentication) and a small content CMS.

Pages: Home, Services (20 services), Achievements, About & Values, Request a Service / Contact, Privacy Policy, and a hidden Admin area. There are no prices anywhere on the site. Every service says "Request a quote".

## Project structure

```
index.html                  Home
services/index.html         All 20 services, filter and search
achievements/index.html     Plaque Wall, records, samples
about/index.html            Story, approach, 8 values
request/index.html          Shared request and contact form system
privacy/index.html          Privacy Policy
admin/index.html            Hidden admin CMS (noindex)
404.html                    Not found page
assets/css/site.css         Design system
assets/js/data.js           All services, copy, questions, standards, values
assets/js/site.js           Hero, plaque wall, strip, filter, viewer, triple click
assets/js/forms.js          Form validation and submission
assets/js/firebase-config.js  Paste Firebase config here (empty by default)
assets/js/firebase-client.js  Lazy Firebase SDK loader
assets/js/admin.js          Admin dashboard
assets/images/              60 photographs, 10 samples, og image, manifest
firestore.rules             Firestore security rules
storage.rules               Storage security rules
firebase.json               Firebase CLI config
firestore.indexes.json      Firestore indexes
CNAME                       globalexecutivedocument.com
CREDITS.md                  Image sources and licences
scripts/test-site.mjs       Automated checks (node scripts/test-site.mjs)
```

## How the site behaves before Firebase is connected

The public site is complete with built in content. The Plaque Wall shows "Our Standards" commitments, clearly labelled, because no verified awards have been added yet. Award plaques, record counters, the record timeline and testimonials stay hidden until real entries exist in the CMS. Contact email, phone and WhatsApp blocks stay hidden until set in the CMS. No contact details, awards, numbers or testimonials have been invented.

If Firebase config is empty, the request form still validates, then honestly tells the visitor that online requests are not yet connected and nothing has been sent. It never shows a fake success or reference number. The admin page explains exactly what setup is missing instead of showing a demo dashboard.

## Firebase setup, click by click

You need a Google account. The steps below take about 20 minutes.

### 1. Create the project

1. Go to https://console.firebase.google.com and sign in.
2. Click **Create a project** (or **Add project**).
3. Name it, for example `global-executive-documents`. Click **Continue**.
4. Google Analytics is optional. You may disable it to keep things simple. Click **Create project**, wait, then **Continue**.

### 2. Register the web app and copy the config

1. On the project overview page, click the **web icon** (`</>`) to add a web app.
2. Nickname it `Global Executive Documents website`. Do **not** tick Firebase Hosting. Click **Register app**.
3. Firebase shows a `firebaseConfig` object. Copy the values into `assets/js/firebase-config.js` in this repository, keeping the same field names: `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`.
4. Commit and push that change. These values identify the project and are safe to publish. Security comes from the rules files, not from hiding the config. Never paste a service account key or private token into the repository.

### 3. Enable Firestore

1. In the left menu, click **Build > Firestore Database**.
2. Click **Create database**.
3. Choose a location near your clients, then **Next**.
4. Choose **Start in production mode**, then **Create**. The rules in this repository replace the defaults in step 6.

### 4. Enable Authentication

1. Click **Build > Authentication**, then **Get started**.
2. Open the **Sign-in method** tab.
3. Click **Email/Password**, switch **Enable** on, leave "Email link" off, click **Save**.
4. Open the **Settings** tab, then **Authorized domains**. Click **Add domain** and add `globalexecutivedocument.com` and `www.globalexecutivedocument.com`. The default `*.firebaseapp.com` domain stays.
5. There is no public sign up page on the site, and a new account gets no admin rights. Admin access also requires an `admins/{uid}` document (step 7).

### 5. Enable Storage and upgrade to Blaze

Cloud Storage for Firebase requires the pay as you go **Blaze** plan. Without it, the form works but file uploads stay switched off, and the form tells visitors so plainly.

1. Click **Build > Storage**, then **Get started**.
2. If prompted to upgrade, click **Upgrade project** and choose **Blaze**. Add a billing account and card.
3. Set a budget alert straight away: open Google Cloud Console > **Billing > Budgets & alerts** for this project, click **Create budget**, set a small monthly amount you are comfortable with, and add your email for alerts at 50, 90 and 100 percent. A budget alert warns you. It does not cap spending automatically, so also check **Usage and billing** in the Firebase console monthly.
4. Back in Firebase, finish Storage setup with the default bucket location. Note the bucket name. It must match `storageBucket` in `firebase-config.js`.

Typical small site usage, a modest number of submissions with attachments, usually costs very little, but Blaze has no hard spending cap, which is why the budget alert matters.

### 6. Deploy the security rules

Install the Firebase CLI once: `npm install -g firebase-tools`, then `firebase login`.

From this repository root:

```
firebase use --add        # choose your project, alias it "default"
firebase deploy --only firestore:rules,firestore:indexes,storage
```

Alternatively paste the contents of `firestore.rules` into **Firestore Database > Rules** and `storage.rules` into **Storage > Rules** in the console, then click **Publish** in each place.

What the rules enforce:

- Public visitors may only create a submission with validated fields, status `New`, a server timestamp, an empty spam trap and at most 3 attachment records.
- Public visitors can never read, list, edit or delete submissions or uploaded files.
- Uploads are limited to PDF, DOC, DOCX, JPG and PNG, 10 MB each, under `submissions/{submissionId}/`.
- Public content collections (`services`, `plaques`, `records`, `timeline`, `testimonials`, `images`, `settings`) are read only for visitors and writable only by admins.
- The `admins` collection can never be written from the website. Only you can change it in the console.

Test it: sign out of the admin, then try to open a submission document URL or list the `submissions` collection from a signed out browser session. It must be refused. In the Firebase console, **Firestore > Rules > Rules playground** can simulate a signed out read of `submissions/anything`, which must be denied, and a valid create, which must be allowed.

### 7. Add the first admin

1. Firebase console > **Authentication > Users** > **Add user**. Enter the admin email and a strong password. Click **Add user**.
2. Copy the new user's **User UID** from the users table.
3. Go to **Firestore Database > Data** > **Start collection**. Collection ID: `admins`. Document ID: paste the UID exactly. Add one field, for example `email` with the admin email as a string. Click **Save**.
4. Visit the site, triple click the copyright symbol in the footer (or open `/admin/` directly), and sign in. The dashboard opens only when sign in succeeds **and** the `admins/{uid}` document exists.
5. To add another admin, repeat steps 1 to 3. To remove one, delete their `admins/{uid}` document and disable or delete their Authentication user.

### 8. App Check with reCAPTCHA v3 (recommended)

App Check helps block automated abuse of Firestore and Storage.

1. Go to https://www.google.com/recaptcha/admin and register a new site. Type: **reCAPTCHA v3**. Domains: `globalexecutivedocument.com` and `www.globalexecutivedocument.com`. Submit and copy the **site key** and **secret key**.
2. Firebase console > **Build > App Check** > **Apps** tab > select the web app > **Register**. Choose **reCAPTCHA v3**, paste the secret key, save.
3. Paste the site key into `window.GED_APP_CHECK_SITE_KEY` in `assets/js/firebase-config.js`. Commit and push.
4. Watch App Check metrics for a few days. Only switch **Enforce** on for Firestore and Storage once legitimate traffic shows as verified, otherwise real visitors could be blocked.

## GitHub Pages and DNS

1. Create the GitHub repository `global-executive-documents` and push this folder to the `main` branch.
2. Repository > **Settings > Pages**. Source: **Deploy from a branch**. Branch: `main`, folder: `/ (root)`. Save.
3. Under **Custom domain**, enter `globalexecutivedocument.com` and save. The `CNAME` file in this repository already contains that domain. Keep it.
4. At your domain registrar, create these DNS records:

   | Type | Host | Value |
   |---|---|---|
   | A | @ | 185.199.108.153 |
   | A | @ | 185.199.109.153 |
   | A | @ | 185.199.110.153 |
   | A | @ | 185.199.111.153 |
   | CNAME | www | Lhexian1.github.io |

   Remove any conflicting A, AAAA or CNAME records for `@` and `www` first. DNS can take from minutes to a few hours.
5. Back in **Settings > Pages**, wait for the DNS check to pass, then tick **Enforce HTTPS**. The certificate can take a little while to issue.
6. Page refreshes and direct links work because each page is a real folder with an `index.html`, for example `/admin/`, `/services/` and `/request/?service=executive-resume`.

## Editing content

Day to day content is edited in the admin CMS, no code needed:

- **Messages**: every submission, newest first, unread count, search, filter by service, date and status (New, In progress, Quoted, Completed, Archived), private notes, reply by email or WhatsApp, attachment download, delete with confirmation (files are deleted too), CSV export. The dashboard signs out automatically after 30 minutes of inactivity.
- **Content**: services, award plaques, record counters, timeline entries and testimonials. Testimonials appear only when the permission box is ticked. Add only real, verifiable entries.
- **Settings**: contact email, phone, WhatsApp number and hero image URLs. Contact blocks appear on the public site as soon as they are set.

Built in copy lives in `assets/js/data.js`. Edit service names, summaries, inclusions and form questions there if you ever need to change the defaults.

The hidden door: clicking or tapping the copyright symbol in the footer 3 times within 2 seconds opens `/admin/`. It works on phones. There is no visible admin link, the admin page is marked `noindex`, and `robots.txt` disallows it. The triple click only reveals the sign in screen. Security is the Firebase login plus the admin list.

## Design and accessibility notes

Colours: Oxford navy `#0C2340`, paper white `#FBFCFE`, brass `#B08D3F`, darker brass `#7A5E24` for small text on white, claret `#6E1F2F` for primary buttons, slate `#4A5568` for secondary text. Type: Libre Caslon Display for headlines, Public Sans for body and forms. Body text is 17px with line length under 75 characters.

Contrast ratios measured for the pairs used (WCAG AA needs 4.5 to 1 for normal text):

| Pair | Ratio |
|---|---|
| Navy `#0C2340` on paper `#FBFCFE` | 15.38 to 1 |
| Slate `#4A5568` on paper | 7.33 to 1 |
| Dark brass `#7A5E24` on paper | 5.92 to 1 |
| Paper on claret `#6E1F2F` (buttons) | 10.77 to 1 |
| Paper on navy (header, footer, hero) | 15.38 to 1 |
| Brass `#B08D3F` on navy (large accents, plaques) | 5.06 to 1 |
| Light brass `#D9BE7A` on navy (small text on dark) | 8.72 to 1 |
| Claret on paper (links and quote note) | 10.77 to 1 |

Plain brass on paper is 3.04 to 1, so it is used only for rules, borders and large decorative elements, never for small text.

Motion is restrained: hero photographs crossfade every 6 seconds, the record strip scrolls gently with a pause button, counters count up once, and plaques have a soft light sweep on hover. `prefers-reduced-motion` disables these. Every image has alt text, fields are labelled, focus is visible, and there is a skip link.

## Images

About 70 images: 10 hero photographs, 30 people and consultation photographs, 20 service photographs, and 10 original illustrative sample documents. Photographs are licensed Pexels images stored in the repository as WebP, never hotlinked. `CREDITS.md` lists every file, its source page and licence. The people in stock photographs are not clients, and no names or quotes appear beside their faces.

Sample documents are original fictional specimens. The name, photograph and contact block in each one is covered by square mosaic pixelation baked into the exported image, so it cannot be removed. Each is labelled "Illustrative sample".

## Testing

Run the automated checks with Node:

```
node scripts/test-site.mjs
```

It serves the site locally and checks that every page returns 200, internal links and images resolve, all 20 services have 80 to 130 words of copy, 4 to 6 inclusions, service specific questions and a request link, no currency symbols or price wording appear, no invented awards or testimonials are present, the admin page is `noindex`, the triple click handler exists, form validation is present, the rules files contain the required restrictions, and about 70 images are present and credited.

Manual checks still needed after Firebase and DNS setup: submit a test request with an attachment and open it in the CMS, confirm a signed out visitor is refused, triple click the copyright symbol on a phone, and confirm the live site loads over HTTPS on the custom domain.

## Owner review list

Before public launch, the owner should confirm:

1. Legal business name and address for the Privacy Policy.
2. Data protection contact email, and the contact email, phone and WhatsApp number to publish in CMS Settings.
3. Exact retention period for submissions and uploaded files.
4. Countries or regions served, and whether a specific data protection law should be named.
5. Whether any analytics or cookie tools will be added (the Privacy Policy currently says none).
6. Firebase project creation, Blaze upgrade with budget alert, rules deployment, first admin, App Check keys.
7. GitHub repository, Pages custom domain, DNS records and Enforce HTTPS.
8. Any real award plaques, counters, timeline entries or testimonials to add through the CMS. Until then the honest defaults stay.
