// Writes every HTML page, the search index and sitemap.xml.   npm run build
// --check fails when a committed page is out of date.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { GUIDES } from "../content/guides.mjs";
import { LEGAL } from "../content/legal.mjs";
import { CATEGORIES, PLANNED, VIEWS } from "../js/categories.js";
import { formatDate, t } from "../js/i18n.js";
import { readStore } from "./lib/catalog.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const check = process.argv.includes("--check");
const esc = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const { products, retailers } = await readStore();
const names = Object.keys(CATEGORIES);
const inGroup = (group) => names.filter((name) => CATEGORIES[name].group === group && products.some((product) => product.category === name));
const a = (href, text, extra = "") => `<a href="${href}"${extra}>${esc(text)}</a>`;
const li = (items) => items.map((item) => `<li>${item}</li>`).join("");
const cats = (group) => inGroup(group).map((name) => a(CATEGORIES[name].path, t(`cat.${name}`)));
const svg = (path) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'";
const header = `<header class="top"><div class="top-in">
<details id="menu"><summary>${t("nav.menu")}</summary><nav class="menu-panel" aria-label="${t("nav.main")}"><div class="menu-in">
<div><h2>${t("home.help")}</h2><ul>${li([a("/builder/", t("nav.builder")), a("/recommend/", t("nav.recommend")), a("/upgrade/", t("nav.upgrade")), a("/guides/", t("nav.guides"))])}</ul></div>
<div><h2>${t("nav.components")}</h2><ul>${li(cats("parts"))}</ul></div>
<div><h2>${t("nav.devices")}</h2><ul>${li([a("/phones/", t("cat.phone")), a("/phones/iphone/", t("view.iphone")), a("/phones/android/", t("view.android")), ...cats("devices").slice(1)])}</ul></div>
<div><h2>${t("home.extras")}</h2><ul>${li(cats("extras"))}</ul></div>
</div></nav></details>
<a class="brand" href="/" aria-label="EZPC, ${t("nav.home")}"><bdi>EZ<b>PC</b></bdi></a>
<form class="find" action="/search/" method="get" role="search"><label class="sr" for="q">${t("search.label")}</label><input id="q" name="q" type="search" placeholder="${esc(t("search.placeholder"))}" autocomplete="off" maxlength="80" role="combobox" aria-expanded="false" aria-controls="suggestions" aria-autocomplete="list"><button type="submit">${t("search.submit")}</button><ul id="suggestions" role="listbox" aria-label="${t("search.suggestions")}" hidden></ul></form>
<div class="tools">
<a href="/compare/">${svg('<path d="M8 4v16M16 4v16M4 8h8M12 16h8"/>')}<span class="word">${t("nav.compare")}</span><span class="badge" id="count-compare" hidden></span></a>
<a href="/saved/">${svg('<path d="M6 4h12v16l-6-4-6 4z"/>')}<span class="word">${t("nav.saved")}</span><span class="badge" id="count-saved" hidden></span></a>
<button type="button" id="theme" aria-pressed="false" aria-label="${t("theme.dark")}">${svg('<path d="M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10z"/>')}</button>
</div></div></header>`;
const footer = `<footer class="foot"><div class="foot-in"><nav aria-label="${t("nav.footer")}"><ul>${li([a("/guides/", t("nav.guides")), a("/methodology/", t("nav.methodology")), a("/contact/", t("nav.contact")), a("/accessibility/", t("nav.accessibility")), a("/privacy/", t("nav.privacy")), a("/terms/", t("nav.terms"))])}</ul></nav><p>${t("footer.note")}</p><p>${t("footer.models")}</p></div></footer>`;

function page({ path, title, description, lead, crumbs = [], view, data = {}, body = "", app = false, heading = true, noindex = false, canonical = true }) {
  const attributes = Object.entries(data).map(([key, value]) => ` data-${key}="${esc(value)}"`).join("");
  const trail = path === "/" ? "" : `<nav class="crumbs" aria-label="${t("nav.breadcrumb")}"><ol id="crumbs"><li>${a("/", t("nav.home"))}</li>${crumbs.map(([href, text]) => `<li>${a(href, text)}</li>`).join("")}</ol></nav>`;
  return `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${esc(title)}${path === "/" ? "" : " | EZPC"}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">' : canonical ? `<link rel="canonical" href="https://ezpc.co.il${path}">` : ""}
<script src="/js/theme.js"></script>
<link rel="preload" href="/assets/fonts/ibm-plex-sans-hebrew-hebrew-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/ibm-plex-sans-hebrew-hebrew-600-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
<link rel="icon" href="/assets/icons/cpu.svg" type="image/svg+xml">
<script type="module" src="/js/main.js"></script>
</head>
<body${view ? ` data-page="${view}"` : ""}${attributes}>
<a class="skip" href="#main">${t("nav.skip")}</a>
${header}
<main id="main" tabindex="-1">
${trail}${heading ? `<div class="page-head"><h1>${esc(title)}</h1>${lead ? `<p>${esc(lead)}</p>` : ""}</div>` : ""}
<noscript><p class="notice">${t("noscript")}</p></noscript>
${body}${app ? `<div id="app" aria-busy="true"><p class="muted">${t("loading")}</p></div>` : ""}
</main>
${footer}
<div id="toast" role="status"></div>
</body>
</html>
`;
}

const tile = (name) => `<li><a class="tile" href="${CATEGORIES[name].path}"><img src="/assets/icons/${CATEGORIES[name].icon}.svg" alt="" width="40" height="40"><strong>${t(`cat.${name}`)}</strong><span data-count="${name}"></span></a></li>`;
const plannedTiles = PLANNED.map((name) => `<li><div class="tile off"><strong>${t(`cat.${name}`)}</strong><span>${t("nav.planned")}</span></div></li>`).join("");
const articleList = (items) => `<ul class="list">${items.map((guide) => `<li><a href="/guides/${guide.slug}/"><strong>${esc(guide.title)}</strong><span>${esc(guide.lead)}</span></a></li>`).join("")}</ul>`;
const start = (href, key) => `<a class="start" href="${href}"><strong>${t(key)}</strong><span>${t(`${key}.text`)}</span></a>`;

const pages = [
  { path: "/", title: `EZPC | ${t("site.tagline")}`, description: t("home.lead"), view: "home", heading: false, body: `<section class="hero"><h1>${t("home.title")}</h1><p>${t("home.lead")}</p><div class="starts">${start("/builder/", "home.build")}${start("/recommend/", "home.help")}${start("/upgrade/", "home.upgrade")}</div></section>
<section class="home-block"><h2>${t("home.parts")}</h2><ul class="tiles">${inGroup("parts").map(tile).join("")}</ul></section>
<section class="home-block"><h2>${t("home.devices")}</h2><ul class="tiles">${inGroup("devices").map(tile).join("")}</ul></section>
<section class="home-block"><h2>${t("home.extras")}</h2><ul class="tiles">${inGroup("extras").map(tile).join("")}${plannedTiles}</ul></section>
<section class="home-block"><h2>${t("home.status.title")}</h2><p id="price-status">${t("home.status.noprices", { count: "…" })}</p><p><a href="/methodology/">${t("nav.methodology")}</a></p></section>
<section class="home-block"><h2>${t("home.guides")}</h2>${articleList(GUIDES.slice(0, 3))}</section><div id="app" data-short hidden></div>` },
  { path: "/components/", title: t("nav.components"), description: t("components.lead"), lead: t("components.lead"), body: `<ul class="tiles">${inGroup("parts").map(tile).join("")}</ul><div id="app" data-short hidden></div>`, view: "home", hasStatus: true },
  ...names.filter((name) => products.some((product) => product.category === name)).map((name) => ({ path: CATEGORIES[name].path, title: t(`cat.${name}`), description: t(`lead.${name}`), lead: t(`lead.${name}`), crumbs: CATEGORIES[name].group === "parts" ? [["/components/", t("nav.components")]] : [], view: "category", data: { category: name }, app: true })),
  ...Object.entries(VIEWS).map(([view, { category, path }]) => ({ path, title: t(`view.${view}`), description: t(`lead.${view}`), lead: t(`lead.${view}`), crumbs: [["/phones/", t("cat.phone")]], view: "category", data: { category, view }, app: true })),
  { path: "/product/", title: t("product.specs"), description: t("home.lead"), view: "product", heading: false, app: true, canonical: false },
  { path: "/compare/", title: t("compare.title"), description: t("compare.lead"), lead: t("compare.lead"), view: "compare", app: true },
  { path: "/saved/", title: t("saved.title"), description: t("saved.lead"), lead: t("saved.lead"), view: "saved", app: true },
  { path: "/search/", title: t("search.title"), description: t("search.start"), view: "search", app: true, noindex: true },
  { path: "/builder/", title: t("builder.title"), description: t("builder.lead"), lead: t("builder.lead"), view: "builder", app: true },
  { path: "/recommend/", title: t("recommend.title"), description: t("recommend.lead"), lead: t("recommend.lead"), view: "recommend", app: true },
  { path: "/upgrade/", title: t("upgrade.title"), description: t("upgrade.lead"), lead: t("upgrade.lead"), view: "upgrade", app: true },
  { path: "/guides/", title: t("guides.title"), description: t("guides.lead"), lead: t("guides.lead"), body: `${[...new Set(GUIDES.map((guide) => guide.topic))].map((topic) => `<section class="home-block"><h2>${esc(topic)}</h2>${articleList(GUIDES.filter((guide) => guide.topic === topic))}</section>`).join("")}<section class="home-block"><h2>${t("guides.videos")}</h2><p>${t("guides.novideos")}</p></section>` },
  ...GUIDES.map((guide) => ({ path: `/guides/${guide.slug}/`, title: guide.title, description: guide.lead, lead: guide.lead, crumbs: [["/guides/", t("guides.title")]], body: `<article class="article">${guide.body.join("\n")}<p><a class="button primary" href="${guide.tool[0]}">${esc(guide.tool[1])}</a></p><p class="muted">${t("guides.updated", { date: formatDate(guide.updated) })}</p></article>` })),
  ...Object.entries(LEGAL).map(([name, { title, description, body }]) => ({ path: `/${name}/`, title, description, body: `<div class="article">${body}</div>` })),
  { path: "/methodology/", title: t("nav.methodology"), description: "מאיפה מגיעים המפרטים והמחירים, מה נבדק ומה לא.", body: `<div class="article">
<h2>מפרט</h2><p>ליד כל נתון בעמוד המוצר מופיע המקור. "יצרן" אומר שקראנו את הנתון באתר היצרן בתאריך שמצוין. "חנות" אומר שהנתון נלקח מהחנות ועדיין לא הושווה ליצרן. "לא אומת" אומר שהנתון הגיע מהקטלוג הישן שלנו.</p>
<h2>מחיר</h2><p>מחיר מופיע רק אם קראנו אותו בעמוד של חנות, עם שם החנות והשעה. אחרי 24 שעות הוא מסומן "נצפה" ולא משתתף במיון, בהשוואה או בתקציב. לא מציגים "מחיר קודם" בלי תצפית אמיתית קודמת. "הנמוך מבין החנויות שנבדקו" מופיע רק כשיש מחיר עדכני ועלות מלאה משתי חנויות לפחות.</p>
<h2>התאמת מוצרים</h2><p>הצעות מחנויות שונות מחוברות לאותו מוצר רק לפי ברקוד או לפי יצרן ומק״ט זהים. נפח אחסון, צבע ומצב נשמרים בנפרד. שם דומה לא מספיק.</p>
<h2>בדיקת התאמה בין רכיבים</h2><p>הבדיקה פועלת לפי כללים קבועים: תושבת, BIOS, זיכרון, מידות, חשמל, קירור וחיבורים. אם חסר נתון, התוצאה היא "חסר נתון" ולא "מתאים".</p>
<h2>המלצות</h2><p>ההמלצה מבוססת על סדר עדיפות קבוע של EZPC ועל בדיקת ההתאמה. זה לא מבחן ביצועים, ואין בה שימוש בבינה מלאכותית.</p>
<h2>${t("method.retailers")}</h2><p>אנחנו קוראים את robots.txt ואת התקנון של כל חנות, ולא עוקפים חסימות. המצב נבדק ב־${formatDate(retailers[0].access.checkedOn)}.</p>
<div class="scroll" tabindex="0" role="region" aria-label="${t("method.retailers")}"><table class="table"><thead><tr><th scope="col">${t("method.retailer")}</th><th scope="col">${t("method.state")}</th><th scope="col">${t("method.needs")}</th></tr></thead><tbody>${retailers.map((retailer) => `<tr><th scope="row"><bdi>${esc(retailer.name)}</bdi></th><td>${t(`access.${retailer.access.status}`)}</td><td>${esc(retailer.access.needs)}</td></tr>`).join("")}</tbody></table></div></div>` },
];
const moved = (path, target) => ({ path, file: path.slice(1), title: t("moved.title"), description: t("moved.text"), noindex: true, body: `<p>${t("moved.text")}</p><p><a class="button primary" href="${target}">${t("moved.link")}</a></p>` });

const files = new Map();
for (const item of pages) files.set(item.path === "/" ? "index.html" : `${item.path.slice(1)}index.html`, page(item));
files.set("404.html", page({ path: "/404.html", title: t("notfound.title"), description: t("notfound.text"), lead: t("notfound.text"), noindex: true, body: `<p class="row"><a class="button primary" href="/">${t("nav.home")}</a><a class="button" href="/components/">${t("nav.components")}</a></p>` }));
files.set("product.html", page({ ...moved("/product.html", "/components/"), view: "moved", body: `<div id="app" data-short><p>${t("moved.text")}</p><p><a class="button primary" href="/components/">${t("nav.components")}</a></p></div>` }));
for (const name of ["privacy", "terms", "accessibility"]) files.set(`${name}.html`, page(moved(`/${name}.html`, `/${name}/`)).replace(t("moved.link"), LEGAL[name].title).replace(t("moved.text"), LEGAL[name].title));

// [id, category, name, manufacturer, words that people type but the name does not hold]
const extra = (product) => {
  const value = (key) => product.specs[key]?.value;
  const resolution = { "3840x2160": "4k uhd", "2560x1440": "1440p qhd 2k", "1920x1080": "1080p fhd", "3440x1440": "uwqhd" }[String(value("resolution") ?? "").replace("×", "x")];
  return [product.mpn, product.gtin, product.category === "monitor" && value("sizeIn"), product.category === "monitor" && value("refreshHz") && `${value("refreshHz")}hz`, product.category === "monitor" && resolution, value("chip"), value("socket"), value("kind"), product.category === "phone" && "smartphone"].filter(Boolean).join(" ");
};
const counts = Object.fromEntries(names.map((name) => [name, new Set(products.filter((product) => product.category === name).map((product) => product.modelId)).size]));
files.set("data/search-index.json", `${JSON.stringify({ counts, items: products.map((product) => [product.id, product.category, product.name, product.manufacturer, extra(product)]) }).replace(/\],\[/g, "],\n[")}\n`);
files.set("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...pages.filter((item) => !item.noindex && item.canonical !== false).map((item) => item.path), ...products.map((product) => `/product/?id=${product.id}`)].map((path) => `<url><loc>https://ezpc.co.il${path}</loc></url>`).join("\n")}\n</urlset>\n`);
files.set("robots.txt", "User-agent: *\nAllow: /\nDisallow: /search/\nSitemap: https://ezpc.co.il/sitemap.xml\n");

const stale = [];
for (const [name, content] of files) {
  const path = join(root, name);
  if (check) {
    if ((await readFile(path, "utf8").catch(() => "")) !== content) stale.push(name);
  } else {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, content);
  }
}
if (stale.length) {
  console.error(`Run "npm run build". Out of date: ${stale.join(", ")}`);
  process.exit(1);
}
console.log(`${files.size} files ${check ? "are current" : "written"}; ${products.length} products.`);
