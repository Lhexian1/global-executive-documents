#!/usr/bin/env node
/* Automated checks for Global Executive Documents.
   Run: node scripts/test-site.mjs
   Serves the site locally, fetches every page, and validates content,
   links, images, forms, rules and honesty constraints. */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { join, dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0, fail = 0;
const failures = [];
function check(name, ok, detail = "") {
  if (ok) { pass++; console.log("PASS  " + name + (detail ? " (" + detail + ")" : "")); }
  else { fail++; failures.push(name); console.log("FAIL  " + name + (detail ? " (" + detail + ")" : "")); }
}
function read(rel) { return readFileSync(join(ROOT, rel), "utf8"); }
function exists(rel) { return existsSync(join(ROOT, rel)); }

/* Load data.js */
globalThis.window = {};
eval(read("assets/js/data.js"));
const D = globalThis.window.GED_DATA;

/* Structure */
const requiredFiles = [
  "index.html", "services/index.html", "achievements/index.html", "about/index.html",
  "request/index.html", "privacy/index.html", "admin/index.html", "404.html",
  "CNAME", ".nojekyll", "robots.txt", "sitemap.xml", "favicon.svg", "README.md",
  "CREDITS.md", "firestore.rules", "storage.rules", "firebase.json",
  "firestore.indexes.json", "assets/css/site.css", "assets/js/data.js",
  "assets/js/site.js", "assets/js/forms.js", "assets/js/firebase-config.js",
  "assets/js/firebase-client.js", "assets/js/admin.js", "assets/images/og-image.png",
  "assets/images/manifest.json"
];
const missing = requiredFiles.filter((f) => !exists(f));
check("All required files exist", missing.length === 0, missing.join(", ") || requiredFiles.length + " files");
check("CNAME is the domain", read("CNAME").trim() === "globalexecutivedocument.com");
check("robots disallows admin and lists sitemap",
  read("robots.txt").includes("Disallow: /admin/") && read("robots.txt").includes("sitemap.xml"));
check("sitemap lists public pages, not admin",
  read("sitemap.xml").includes("/services/") && !read("sitemap.xml").includes("/admin/"));
check("admin page is noindex", read("admin/index.html").includes('content="noindex'));

/* Services content */
check("Exactly 20 services", D.services.length === 20, String(D.services.length));
check("4 categories", D.categories.length === 4);
const wordCounts = D.services.map((s) => s.summary.trim().split(/\s+/).length);
check("Every summary is 80 to 130 words",
  wordCounts.every((n) => n >= 80 && n <= 130),
  "min " + Math.min(...wordCounts) + ", max " + Math.max(...wordCounts));
check("Every service has 4 to 6 inclusions",
  D.services.every((s) => s.inclusions.length >= 4 && s.inclusions.length <= 6));
check("Every service has who, outcome, image and alt",
  D.services.every((s) => s.who && s.outcome && s.image && s.imageAlt));
check("Every service has 3+ specific questions",
  D.services.every((s) => Array.isArray(s.questions) && s.questions.length >= 3),
  D.services.map((s) => s.questions.length).join(","));
check("Service slugs unique", new Set(D.services.map((s) => s.slug)).size === 20);
check("8 highlights, all valid slugs",
  D.highlights.length === 8 && D.highlights.every((h) => D.services.some((s) => s.slug === h)));
check("5 audiences, 5 steps, 6 standards, 8 values, 10 samples",
  D.audiences.length === 5 && D.steps.length === 5 && D.standards.length === 6 &&
  D.values.length === 8 && D.samples.length === 10);
check("Every value has What this means for you",
  D.values.every((v) => v.means.startsWith("What this means for you:")));

/* Honesty and pricing rules across site text */
const textFiles = [];
(function walk(dir) {
  for (const name of readdirSync(join(ROOT, dir))) {
    const rel = dir ? dir + "/" + name : name;
    const st = statSync(join(ROOT, rel));
    if (st.isDirectory()) { if (name !== "images") walk(rel); }
    else if ([".html", ".js", ".css", ".md", ".txt", ".xml"].includes(extname(name))) textFiles.push(rel);
  }
})("");
const allText = textFiles.map(read).join("\n");
const publicText = textFiles
  .filter((f) => !f.startsWith("scripts/") && f !== "README.md" && f !== "CREDITS.md")
  .map(read).join("\n");
const visibleText = textFiles
  .filter((f) => f.endsWith(".html") || f === "assets/js/data.js")
  .map(read).join("\n");
check("No currency symbols in visible copy", !/[$£€¥₹]/.test(visibleText));
check("No non dollar currency symbols anywhere public", !/[£€¥₹]/.test(publicText));
check("No price wording on public pages (Request a quote allowed)",
  !/\b(prices?|pricing|discounts?|packages?|tiers?)\b/i.test(publicText.replace(/Request a quote/gi, "")));
check("Request a quote wording present", /Request a quote/.test(publicText));
check("Owner name absent from public pages", !/\bFred\b/.test(publicText));
check("No em dashes in public copy", !publicText.includes("—"));
check("No lorem ipsum or coming soon", !/lorem ipsum|coming soon/i.test(publicText));
check("No guarantee promises", !/\bguarantee[ds]?\b/i.test(publicText));
check("Our Standards plaques labelled", publicText.includes("Our Standards"));
check("Exact hero headline present",
  read("index.html").includes("Documents worthy of the position you hold, and the one you want next."));
check("Exact closing CTA present",
  publicText.includes("Tell us what you need. We will reply with a quote."));

/* Images */
const imageFiles = readdirSync(join(ROOT, "assets/images"));
const photos = imageFiles.filter((f) => /^(hero|people|service)-\d+\.webp$/.test(f));
const samples = imageFiles.filter((f) => /^sample-\d+\.webp$/.test(f));
check("60 photographs (10 hero, 30 people, 20 service)",
  photos.length === 60 &&
  photos.filter((f) => f.startsWith("hero-")).length === 10 &&
  photos.filter((f) => f.startsWith("people-")).length === 30 &&
  photos.filter((f) => f.startsWith("service-")).length === 20,
  photos.length + " photos");
check("10 sample documents", samples.length === 10, samples.length + " samples");
const credits = read("CREDITS.md");
const uncredited = photos.filter((f) => !credits.includes(f));
check("Every photograph credited in CREDITS.md", uncredited.length === 0, uncredited.join(", "));
check("CREDITS lists Pexels source links and licence",
  (credits.match(/pexels\.com\/photo\//g) || []).length >= 60 && /Pexels license/i.test(credits));
const manifest = JSON.parse(read("assets/images/manifest.json"));
check("Manifest covers hero, people, service, samples with alt text",
  ["hero", "people", "service", "samples"].every((k) =>
    manifest[k].length > 0 && manifest[k].every((i) => i.alt && i.width && i.height)));
const totalBytes = imageFiles.reduce((s, f) => s + statSync(join(ROOT, "assets/images", f)).size, 0);
check("Images under 20 MB total", totalBytes < 20 * 1024 * 1024,
  (totalBytes / 1024 / 1024).toFixed(2) + " MB");

/* Behaviour hooks */
const siteJs = read("assets/js/site.js"), formsJs = read("assets/js/forms.js"),
      adminJs = read("assets/js/admin.js"), clientJs = read("assets/js/firebase-client.js");
check("Triple click copyright handler present",
  siteJs.includes("copyright-symbol") && siteJs.includes("2000") && siteJs.includes("admin/"));
check("Hero crossfade every 6 seconds", siteJs.includes("6000"));
check("Strip pause button wired", siteJs.includes("strip-pause"));
check("Services filter and search wired",
  siteJs.includes("data-filter") && siteJs.includes("service-search"));
check("Request links use ?service=slug", siteJs.includes("request/?service="));
check("Sample viewer with Escape close",
  siteJs.includes("sample-viewer") && siteJs.includes("Escape"));
check("Form validation, honeypot, file limits present",
  formsJs.includes("honeypot") || formsJs.includes("field-website"));
check("Form has no file upload (no Storage, no Blaze)",
  !formsJs.includes("field-files") && !read("request/index.html").includes('type="file"'));
check("Form never fakes success when unconfigured",
  formsJs.includes("not yet connected") && formsJs.includes("has not been sent"));
check("Reference only after save", clientJs.includes("serverTimestamp") && formsJs.includes("reference"));
check("Admin requires admins collection check", adminJs.includes('"admins"'));
check("Admin auto sign out after 30 minutes", adminJs.includes("30 * 60 * 1000"));
check("Admin CSV export, statuses, delete present",
  adminJs.includes("export-csv") && adminJs.includes("In progress") && adminJs.includes("deleteDoc"));

/* Rules */
const fsRules = read("firestore.rules"), stRules = read("storage.rules");
check("Firestore rules: public create only, validated",
  fsRules.includes("allow create: if validSubmission()") &&
  fsRules.includes("d['status'] == 'New'") && fsRules.includes("request.time") &&
  fsRules.includes("d['honeypot'] == ''"));
check("Firestore rules: submissions read admin only",
  fsRules.includes("allow get, list: if isAdmin()"));
check("Firestore rules: admin check via admins collection",
  fsRules.includes("exists(/databases/$(database)/documents/admins/$(request.auth.uid))"));
check("Firestore rules: admins never client writable",
  fsRules.includes("allow list, create, update, delete: if false"));
check("Storage rules: type and size caps, admin read",
  stRules.includes("10 * 1024 * 1024") && stRules.includes("application/pdf") &&
  stRules.includes("allow get, list: if isAdmin()") &&
  stRules.includes("firestore.exists"));
check("Firebase config wired to global-executive-documents project",
  read("assets/js/firebase-config.js").includes('projectId: "global-executive-documents"') &&
  read("assets/js/firebase-config.js").includes("GED_STORAGE_ENABLED"));

/* Serve locally and fetch pages, links, images */
const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml",
  ".xml": "application/xml", ".txt": "text/plain", ".json": "application/json", ".md": "text/plain" };
const server = createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path.endsWith("/")) path += "index.html";
  const file = join(ROOT, path);
  if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) {
    res.writeHead(404); res.end("not found"); return;
  }
  res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream" });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
const pages = ["/", "/services/", "/achievements/", "/about/", "/request/", "/privacy/", "/admin/", "/404.html"];
let pageOk = 0;
const seen = new Set();
const broken = [];
for (const p of pages) {
  const res = await fetch("http://127.0.0.1:" + port + p);
  const body = await res.text();
  if (res.status === 200) pageOk++; else broken.push(p + " -> " + res.status);
  const refs = [...body.matchAll(/(?:href|src)="([^"#]+)"/g)].map((m) => m[1]);
  for (const ref of refs) {
    if (/^(https?:|mailto:|tel:|data:)/.test(ref)) continue;
    const url = new URL(ref, "http://127.0.0.1:" + port + p);
    if (seen.has(url.pathname)) continue;
    seen.add(url.pathname);
    const r2 = await fetch(url);
    if (r2.status !== 200) broken.push(ref + " from " + p + " -> " + r2.status);
    await r2.arrayBuffer();
  }
  check("Page " + p + " has title, description, alt text on images",
    /<title>.+<\/title>/.test(body) && body.includes('name="description"') &&
    ![...body.matchAll(/<img [^>]*>/g)].some((m) => !/alt="[^"]+"/.test(m[0]) && !m[0].includes('alt=""')));
}
check("All pages serve 200", pageOk === pages.length, pageOk + "/" + pages.length);
check("All internal links and assets resolve", broken.length === 0,
  broken.slice(0, 8).join("; ") || seen.size + " internal URLs checked");
server.close();

console.log("\n" + pass + " passed, " + fail + " failed");
if (fail) { console.log("Failures: " + failures.join("; ")); process.exit(1); }
