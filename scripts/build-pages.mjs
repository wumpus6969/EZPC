// Writes every HTML page in Hebrew and English, the files the shop pages read, the search index and sitemap.xml.   npm run build
// --check fails when a committed file is out of date.
import { sellerOf } from "../js/pricing.js";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { appendFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { GUIDES as GUIDES_HE } from "../content/guides.mjs";
import { GUIDES as GUIDES_EN } from "../content/guides.en.mjs";
import { info } from "../content/info.mjs";
import { ASSISTANT as ASSISTANT_HE, LEGAL as LEGAL_HE } from "../content/legal.mjs";
import { ASSISTANT as ASSISTANT_EN, LEGAL as LEGAL_EN } from "../content/legal.en.mjs";
import { methodology } from "../content/methodology.mjs";
import { PUBLIC, soonScreen } from "../content/soon.mjs";
import { SEND_ORIGINS, SEND_TO } from "../js/contact.js";
import { VIDEOS } from "../content/videos.mjs";
import { CATEGORIES, VIEWS } from "../js/categories.js";
import { DIR, formatDate, formatMoney, LANG, LANGS, path, plural, setLang, t } from "../js/i18n.js";
import { dataDir, readJson, readStore } from "./lib/catalog.mjs";
import { report } from "./lib/quality.mjs";
import { shopFiles, shopText } from "./lib/shop.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const check = process.argv.includes("--check");
const SITE = "https://ezpc.co.il";
const esc = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const store = await readStore();
const { products, retailers } = store;
const { shop, home } = shopFiles({ ...store, history: await readJson("price-history") });
const names = Object.keys(CATEGORIES).filter((name) => products.some((product) => product.category === name));
const onSale = new Set(Object.values(shop).flatMap((file) => file.offers.map((offer) => offer.p)));
const files = new Map();
// Browsers keep a picture for as long as its address stays the same. This stamp changes with any of our own pictures, so a new one is seen at once.
const OWN = ["hall", "products", "soon", "spin"];
const PICTURES = await (async () => {
  const hash = createHash("sha256");
  for (const folder of OWN) for (const name of (await readdir(join(root, "assets", folder), { recursive: true })).filter((file) => /\.(webp|mp4)$/.test(file)).sort()) hash.update(name).update(await readFile(join(root, "assets", folder, name)));
  return hash.digest("hex").slice(0, 8);
})();
const stamped = (html) => html.replace(new RegExp(`(/assets/(?:${OWN.join("|")})/[\\w/-]+\\.(?:webp|mp4))(?=["\\s])`, "g"), `$1?v=${PICTURES}`);
// false, true (the server that sends the pages also answers questions), or the https address of the assistant's server.
const { assistant = false, comingSoon = false } = await readJson("features", {});
// comingSoon is false, or the SHA-256 of the code that opens the site. Search engines then get only the home page and the public pages.
if (comingSoon && !/^[0-9a-f]{64}$/.test(comingSoon)) throw new Error("comingSoon in data/features.json must be false or a SHA-256");
const closed = (address) => comingSoon && !PUBLIC.includes(address);
const unlisted = (address) => closed(address) && address !== "/";
if (typeof assistant === "string" ? !/^https:\/\/[a-z0-9.-]+$/.test(assistant) : typeof assistant !== "boolean") throw new Error("data/features.json: assistant is true, false or an https address without a path");

// The guide that helps most in each category.
const GUIDE_FOR = { cpu: "bios-version", motherboard: "bios-version", gpu: "power-supply", psu: "power-supply", memory: "common-mistakes", case: "common-mistakes", cooler: "common-mistakes", accessories: "first-build", storage: "storage-choice", monitor: "monitor", laptop: "laptop-care", phone: "importer", tablet: "importer", desktop: "windows-checks", headphones: "importer" };

const inGroup = (group) => names.filter((name) => CATEGORIES[name].group === group);
const a = (href, text, extra = "") => `<a href="${path(href)}"${extra}>${esc(text)}</a>`;
const li = (items) => items.map((item) => `<li>${item}</li>`).join("");
const cats = (group) => inGroup(group).map((name) => a(CATEGORIES[name].path, t(`cat.${name}`)));
const svg = (shape) => `<svg class="sign" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${shape}</svg>`;
const other = () => (LANG === "he" ? "en" : "he");
const CSP = `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; media-src 'self'; connect-src 'self'${typeof assistant === "string" ? ` ${assistant}` : ""}; base-uri 'none'; form-action 'self'`;
// Privacy and terms describe the assistant only while it is part of the site. A passage that is not found stops the build.
const legalFor = (legal, passages) => Object.fromEntries(Object.entries(legal).map(([name, item]) => [name, { ...item, body: assistant ? passages.reduce((body, [before, after]) => body.replace(before, () => after), item.body) : item.body }]));
for (const [legal, passages] of [[LEGAL_HE, ASSISTANT_HE], [LEGAL_EN, ASSISTANT_EN]]) for (const [before] of passages) if (!Object.values(legal).some(({ body }) => body.includes(before))) throw new Error(`The legal text about the assistant changed: ${before.slice(0, 60)}`);

const searchForm = (extra = "") => `<form class="find${extra}" action="${path("/search/")}" method="get" role="search"><label class="sr" for="q">${t("search.label")}</label><input id="q" name="q" type="search" placeholder="${esc(t("search.placeholder"))}" autocomplete="off" maxlength="80" role="combobox" aria-expanded="false" aria-controls="suggestions" aria-autocomplete="list"><button type="submit">${svg('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>')}<span>${t("search.submit")}</span></button><ul id="suggestions" role="listbox" aria-label="${t("search.suggestions")}" hidden></ul></form>`;

// The menu is a modal dialog: the browser keeps it above the page, anchored to the screen and with the focus inside.
const drawer = (address) => {
  const group = (key, items) => `<details name="menu"${items.some(([href]) => href === address) ? " open" : ""}><summary>${t(`nav.${key}`)}${svg('<path d="m6 9 6 6 6-6"/>')}</summary><ul>${li(items.map(([href, text]) => a(href, text, href === address ? ' aria-current="page"' : "")))}</ul></details>`;
  const of = (name) => inGroup(name).map((item) => [CATEGORIES[item].path, t(`cat.${item}`)]);
  return `<dialog id="menu" aria-labelledby="menu-title"><div class="menu-head"><h2 id="menu-title">${t("nav.menu")}</h2><button type="button" class="menu-close" aria-label="${t("nav.menu.close")}">${svg('<path d="M6 6l12 12M18 6 6 18"/>')}</button></div>
<nav class="menu-body" aria-label="${t("nav.main")}"><ul class="menu-main">${li([...(assistant ? [a("/assistant/", t("nav.assistant"))] : []), a("/recommend/", t("nav.recommend")), a("/builder/", t("nav.builder")), a("/upgrade/", t("nav.upgrade"))])}</ul>
${group("devices", [["/phones/", t("cat.phone")], ["/phones/iphone/", t("view.iphone")], ["/phones/android/", t("view.android")], ...of("devices").slice(1)])}
${group("components", [["/components/", t("nav.components.all")], ...of("parts")])}
${group("extras", of("extras"))}
<ul class="menu-main">${li([a("/compare/", t("nav.compare")), a("/saved/", t("nav.saved")), a("/guides/", t("nav.guides")), a("/contact/", t("nav.contact")), `<button type="button" data-view>${t("view.title")}</button>`])}</ul></nav></dialog>`;
};
// The mark: three gates of light, one inside the other. It is the same shape as the hall on the home page.
const mark = '<svg class="mark" viewBox="0 0 47 32" fill="none" aria-hidden="true" focusable="false"><rect x="1.5" y="1.5" width="44" height="29" rx="9"/><rect x="9" y="7" width="29" height="18" rx="6"/><rect x="16.5" y="12.5" width="14" height="7" rx="3"/></svg>';
const dial = '<path d="M4 7h9m5 0h2M4 17h3m5 0h8"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="9.5" cy="17" r="2.5"/>';
const header = (address, isHome) => `<header class="top"><div class="top-in">
<button type="button" id="menu-open" aria-haspopup="dialog" aria-expanded="false" aria-controls="menu">${svg('<path d="M4 7h16M4 12h16M4 17h16"/>')}<span>${t("nav.menu")}</span></button>
<a class="brand" href="${path("/")}" aria-label="EZPC, ${t("nav.home")}">${mark}<bdi>EZPC</bdi></a>
${isHome ? '<span class="find-space"></span>' : searchForm()}
<div class="tools">
<a href="${path("/compare/")}">${svg('<path d="M4 4h6v16H4zM14 4h6v16h-6z"/>')}<span class="word">${t("nav.compare")}</span><span class="badge" id="count-compare" data-count="compare" hidden></span></a>
<a href="${path("/saved/")}">${svg('<path d="M6.5 4h11v16l-5.5-4-5.5 4z"/>')}<span class="word">${t("nav.saved")}</span><span class="badge" id="count-saved" data-count="saved" hidden></span></a>
<a id="lang" href="${LANGS[other()].base}${address}" lang="${other()}" hreflang="${other()}" aria-label="${t("lang.switch.label")}">${t("lang.switch")}</a>
<button type="button" id="theme" aria-pressed="false" aria-label="${t("theme.dark")}">${svg('<path d="M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10z"/>')}</button>
</div></div>
<nav class="quick" aria-label="${t("nav.categories")}"><ul>${li([a("/components/", t("nav.components")), ...["phone", "laptop", "desktop", "monitor"].filter((name) => names.includes(name)).map((name) => a(CATEGORIES[name].path, t(`cat.${name}`))), a("/builder/", t("nav.builder")), ...(assistant ? [a("/assistant/", t("nav.assistant"))] : []), a("/recommend/", t("nav.recommend")), a("/guides/", t("nav.guides"))])}</ul></nav></header>
${drawer(address)}`;
const footer = () => {
  const column = (title, items) => `<div><p class="foot-title">${title}</p><ul>${li(items.map((item) => (Array.isArray(item) ? a(...item) : item)))}</ul></div>`;
  return `<footer class="foot"><div class="foot-in"><p class="brand">${mark}<bdi>EZPC</bdi></p><nav aria-label="${t("nav.categories.all")}">${[["devices", "devices"], ["components", "parts"], ["extras", "extras"]].map(([key, group]) => `<div><p class="foot-title">${t(`nav.${key}`)}</p><ul>${li(cats(group))}</ul></div>`).join("")}</nav><nav class="foot-site" aria-label="${t("nav.footer")}">${column(t("foot.tools"), [["/builder/", t("nav.builder")], ["/recommend/", t("nav.recommend")], ["/upgrade/", t("nav.upgrade")], ["/compare/", t("nav.compare")], ...(assistant ? [["/assistant/", t("nav.assistant")]] : [])])}${column(t("foot.learn"), [["/guides/", t("nav.guides")], ["/faq/", t("nav.faq")], ["/glossary/", t("nav.glossary")], ["/methodology/", t("nav.methodology")]])}${column(t("foot.about"), [["/about/", t("nav.about")], ["/contact/", t("nav.contact")], ["/contact/?topic=mistake", t("nav.report")], ["/contact/?topic=store", t("nav.partners")], `<button type="button" data-view>${t("view.title")}</button>`])}${column(t("foot.legal"), [["/privacy/", t("nav.privacy")], ["/terms/", t("nav.terms")], ["/accessibility/", t("nav.accessibility")], ["/methodology/#order", t("nav.ranking")]])}</nav><p>${t("footer.note")} ${t("footer.models")}</p></div></footer>`;
};

// The places people return to, within reach of a thumb. Only on a phone, where the header has no room for words.
const SHAPES = { home: '<path d="M4 11 12 4l8 7v9h-5.5v-6h-5v6H4z"/>', builder: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9.5 2.5V6m5-3.5V6m-5 12v3.5m5-3.5v3.5M2.5 9.5H6m-3.5 5H6m12-5h3.5m-3.5 5h3.5"/>', assistant: '<path d="M4 5h16v11h-8l-5 4v-4H4z"/>', compare: '<path d="M4 4h6v16H4zM14 4h6v16h-6z"/>', saved: '<path d="M6.5 4h11v16l-5.5-4-5.5 4z"/>' };
const bar = (address) => `<nav class="bar" aria-label="${t("bar.label")}"><ul>${li([["home", "/"], ["builder", "/builder/"], ...(assistant ? [["assistant", "/assistant/"]] : []), ["compare", "/compare/"], ["saved", "/saved/"]].map(([key, href]) => `<a href="${path(href)}"${href === address ? ' aria-current="page"' : ""}><span class="bar-sign">${svg(SHAPES[key])}${["compare", "saved"].includes(key) ? `<span class="badge" data-count="${key}" hidden></span>` : ""}</span><span>${t(`bar.${key}`)}</span></a>`))}</ul></nav>`;

// How rich the picture is, and a switch that stops movement (js/graphics.js).
const viewDialog = () => `<dialog id="view" aria-labelledby="view-title"><form method="dialog"><h2 id="view-title">${t("view.title")}</h2><p class="muted">${t("view.text")}</p><fieldset><legend class="sr">${t("view.title")}</legend>${["auto", "cinematic", "balanced", "performance"].map((key) => `<label class="view-mode"><input type="radio" name="graphics" value="${key}"${key === "auto" ? " checked" : ""}><span><strong>${t(`view.${key}`)}</strong><small>${t(`view.${key}.text`)}</small></span></label>`).join("")}</fieldset><label class="check"><input type="checkbox" name="still">${t("view.still")}</label><button class="button primary">${t("view.close")}</button></form></dialog>`;

// Everything that the code of a page imports, so that the browser asks for all of it at once and not file after file.
const imports = (file, found = new Set()) => {
  if (found.has(file)) return found;
  found.add(file);
  for (const [, next] of readFileSync(new URL(`..${file}`, import.meta.url), "utf8").matchAll(/^(?:import|export) .*?from "(\.[^"]+)";$/gm)) imports(new URL(next, `file://${file}`).pathname, found);
  return found;
};
const needed = new Map();
const needs = (view) => {
  const key = `${LANG} ${view}`;
  if (!needed.has(key)) needed.set(key, [...imports(view ? `/js/pages/${view}.js` : "/js/main.js", imports("/js/main.js")), `/js/strings.${LANG}.js`].map((file) => file.slice(4, -3)).join(" "));
  return needed.get(key);
};

const FONTS = { he: ["hebrew", "latin"], en: ["latin"] };
function page({ path: address, title, description, lead, crumbs = [], view, data = {}, body = "", app = false, heading = true, noindex = false, canonical = true, single = false }) {
  noindex ||= unlisted(address);
  const attributes = Object.entries(data).map(([key, value]) => ` data-${key}="${esc(value)}"`).join("");
  const isHome = address === "/";
  const trail = isHome ? "" : `<nav class="crumbs" aria-label="${t("nav.breadcrumb")}"><ol id="crumbs"><li>${a("/", t("nav.home"))}</li>${crumbs.map(([href, text]) => `<li>${a(href, text)}</li>`).join("")}</ol></nav>`;
  const languages = single || noindex || !canonical ? "" : `${Object.entries(LANGS).map(([lang, { base }]) => `<link rel="alternate" hreflang="${lang}" href="${SITE}${base}${address}">`).join("\n")}\n<link rel="alternate" hreflang="x-default" href="${SITE}${address}">\n`;
  return `<!doctype html>
<html lang="${LANG}" dir="${DIR}" data-pictures="${PICTURES}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${view === "contact" && SEND_TO ? CSP.replace("connect-src 'self'", `connect-src 'self' ${SEND_ORIGINS.join(" ")}`) : CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="theme-color" content="#f8fafc">
<title>${esc(title)}${isHome ? "" : " | EZPC"}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">' : canonical ? `<link rel="canonical" href="${SITE}${path(address)}">` : ""}
${languages}${comingSoon ? `<script src="/js/soon.js" data-key="${comingSoon}"></script>\n` : ""}<script src="/js/theme.js" data-load="${needs(view)}"></script>
${FONTS[LANG].map((name) => `<link rel="preload" href="/assets/fonts/google-sans-${name}-wght-normal.woff2" as="font" type="font/woff2" crossorigin>`).join("\n")}${view === "builder" ? '\n<link rel="preload" href="/assets/hall/desktop.webp" as="image">' : ""}
<link rel="stylesheet" href="/assets/site.css">${comingSoon ? '\n<link rel="stylesheet" href="/assets/soon.css">' : ""}
<link rel="icon" href="/assets/icons/cpu.svg" type="image/svg+xml">${comingSoon ? "" : '\n<script type="module" src="/js/main.js"></script>'}
</head>
<body${view ? ` data-page="${view}"` : ""}${attributes}${comingSoon && !closed(address) ? " data-public" : ""}>
${closed(address) ? soonScreen(LANG, path, { title: t("home.title"), text: t("home.lead"), mark, videos: `<h2 id="soon-videos">${t("videos.title")}</h2><div class="rail videos" tabindex="0" role="group" aria-labelledby="soon-videos">${VIDEOS.map(video).join("")}</div>` }) : ""}<a class="skip" href="#main">${t("nav.skip")}</a>
${header(single ? "/" : address, isHome)}
<main id="main" tabindex="-1">
${trail}${heading ? `<div class="page-head${view === "category" ? ` stage-head art-${data.category}` : ""}"><div><h1>${esc(title)}</h1>${lead ? `<p>${esc(lead)}</p>` : ""}</div>${view === "category" ? picture(data.category) : ""}</div>` : ""}
<noscript><p class="notice">${t("noscript")}</p></noscript>
${body}${app ? `<div id="app" aria-busy="true"><p class="muted">${t("loading")}</p></div>` : ""}
</main>
${footer()}
${bar(single ? "" : address)}
${viewDialog()}
<div id="toast" role="status"></div>
</body>
</html>
`;
}

// A render of a typical product of each kind (assets/hall), not a specific one.
const picture = (name) => `<img class="art" src="/assets/hall/${name}.webp" alt="" width="560" height="420" decoding="async">`;
// From the card of each part to the part itself, in hundredths of assets/hall/tour-open-*.webp. Cards stand in four rows on both sides.
const TOUR_LINES = `<svg class="tour-lines" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">${[[18, 14, 43.5, 16.6], [18, 38, 23.3, 32.6], [18, 62, 26.2, 50.5], [18, 86, 20.8, 74], [82, 14, 77.4, 30], [82, 38, 70.8, 55], [82, 62, 79, 62.6], [82, 86, 78, 86]].map(([x, y, a, b]) => `<path d="M${x} ${y}L${a} ${b}"/><path class="dot" d="M${a} ${b}h.01"/>`).join("")}</svg>`;
const amount = (name) => (home.categories[name] ? `<span>${plural("home.count", home.categories[name].products)}</span>` : "");
const tile = (name, big = false) => `<li${big ? ' class="big"' : ["gpu", "keyboards"].includes(name) ? ' class="broad"' : ""}><a class="tile art-${name}" href="${path(CATEGORIES[name].path)}">${picture(name).replace("<img", '<img loading="lazy"')}<strong>${t(`cat.${name}`)}</strong>${amount(name)}</a></li>`;
const tiles = (list, big = []) => `<ul class="tiles">${list.map((name) => tile(name, big.includes(name))).join("")}</ul>`;
const guideItem = (guide) => `<li><a href="${path(`/guides/${guide.slug}/`)}"><small>${esc(guide.topic)}</small><strong>${esc(guide.title)}</strong><span>${esc(guide.lead)}</span></a></li>`;
const articleList = (items) => `<ul class="list">${items.map(guideItem).join("")}</ul>`;
const options = (keys, prefix) => keys.map((key) => `<option value="${key}">${t(`${prefix}.${key}`)}</option>`).join("");
const TRY = ["RTX 5070", "Ryzen 7 9800X3D", "iPhone 18", "DDR5 32GB"];

// The files are on this site, so no video service learns who visits. Nothing is loaded before a visitor presses play.
// Under a video only its title, as the owner decided. The words are on the picture itself.
const video = ({ id, partner, ...words }) => {
  const title = esc(words[LANG]);
  return `<article class="video"><video controls playsinline preload="none" width="720" height="1280" poster="/assets/videos/${id}.webp" aria-label="${title}" src="/assets/videos/${id}.mp4"></video><h3>${title}</h3>${partner?.url ? `<p><a href="${partner.url}" rel="noopener external">${t("videos.partner.link", { name: partner[LANG] })}</a></p>` : ""}</article>`;
};

// The showroom: a link lies over each product of the picture (the places are in site.css, .at-…). On a phone the same links are a row to swipe.
const HALL = ["headphones", "desktop", "phone", "monitor", "keyboards", "tablet", "laptop", "gpu"].filter((name) => names.includes(name)); // From left to right.
const hall = () => `<div class="hall-view"><ul class="hall-items" aria-label="${t("home.hall")}">${(DIR === "rtl" ? [...HALL].reverse() : ["desktop", ...HALL.filter((name) => name !== "desktop")]).map((name) => `<li class="at-${name} art-${name}"><a class="hall-item" data-item="${name}" href="${path(CATEGORIES[name].path)}">${picture(name).replace("<img", '<img loading="lazy"')}<strong>${t(`cat.${name}`)}</strong>${amount(name)}</a></li>`).join("")}</ul><p class="hall-marks" aria-hidden="true">${"<i></i>".repeat(HALL.length)}</p></div><button type="button" class="hall-mode" data-view>${svg(dial)}<span>${t("view.title")}</span></button>`;
// The wall of categories: each has its own light, and the big ones stand where the eye starts.
const ROOMS = [["laptop", "a"], ["monitor", "b"], ["phone", "d"], ["headphones", "d"], ["gpu", "c"], ["keyboards", "c"], ["desktop", "c"], ["cpu", "d"], ["motherboard", "d"], ["memory", "d"], ["storage", "d"], ["case", "b"], ["cooler", "d"], ["psu", "d"], ["tablet", "b"], ["networking", "e"], ["accessories", "d"]];
const radios = (name, values, prefix) => `<fieldset class="choices plan-${name}"><legend>${t(prefix)}</legend>${values.map((value, index) => `<label class="chip"><input type="radio" name="${name}" value="${value}"${index === (name === "resolution" ? 1 : 0) ? " checked" : ""}><span>${t(`${prefix}.${value}`)}</span></label>`).join("")}</fieldset>`;
const homeBody = (guides) => `<div class="hero" id="hall"><div class="hero-text"><h1>${t("home.title")}</h1><p>${t("home.lead")}</p>${searchForm(" find-big")}
<p class="try"><span>${t("home.try")}:</span> ${TRY.map((words) => `<a href="${path(`/search/?q=${encodeURIComponent(words)}`)}"><bdi>${words}</bdi></a>`).join(" ")}</p></div>${hall()}</div>
<ul class="facts-line" id="facts"><li>${t("nav.methodology")}</li></ul>
<section class="tour" id="tour" aria-labelledby="h-tour"><div class="tour-in"><div class="tour-view" aria-hidden="true">${["closed", "open"].map((name) => ["dark", "light"].map((theme) => `<img class="tour-${name} only-${theme}" src="/assets/hall/tour-${name}-${theme}.webp" alt="" width="1920" height="950" loading="lazy" decoding="async">`).join("")).join("")}${TOUR_LINES}</div>
<div class="beat"><h2 id="h-tour">${t("home.tour")}</h2><p>${t("home.tour.text")}</p></div>
<div class="beat"><p class="sample">${t("home.tour.sample")}</p><h2>${t("home.tour.prices")}</h2><p id="tour-sum">${t("home.tour.part")}</p></div><button class="button tour-more" id="tour-more" type="button" aria-expanded="false" aria-controls="tour-tags" hidden>${t("home.tour.more")}</button><ul class="tags shut" id="tour-tags" aria-label="${t("home.tour.prices")}"></ul>
<div class="beat budget"><h2 id="h-plan">${t("home.plan")}</h2>
<form data-plan action="${path("/recommend/")}" method="get" aria-labelledby="h-plan"><input type="hidden" name="type" value="pc">${radios("use", ["gaming", "study", "content"], "home.plan.use")}${radios("resolution", ["1080p", "1440p", "4k"], "home.plan.resolution")}
<div class="budget-line"><label for="plan-budget">${t("recommend.budget")}</label><output for="plan-budget">${formatMoney(8500, "ILS")}</output></div><input id="plan-budget" name="budget" type="range" min="2500" max="20000" step="250" value="8500">
<p class="budget-sum" id="plan-sum"></p><div class="gauge" aria-hidden="true"><i></i></div><p role="status"></p>
<p class="row"><a class="button primary" id="plan-open" href="${path("/builder/")}" hidden>${t("home.plan.open")}</a><noscript><button class="button primary" type="submit">${t("home.plan.submit")}</button></noscript></p><p class="muted" id="plan-note" hidden>${t("recommend.replaces")}</p></form>
<p class="plan-for" id="plan-for"></p><ul class="bill" id="plan-parts" aria-label="${t("home.plan.parts")}"></ul></div></div></section>
<section class="home-block wall" aria-labelledby="h-categories"><div class="block-head"><h2 id="h-categories">${t("home.rooms")}</h2><p class="muted">${t("home.rooms.text")}</p></div><ul class="rooms">${ROOMS.filter(([name]) => home.categories[name]).map(([name, shape]) => `<li class="room-${shape}"><a class="room art-${name}" data-room="${name}" href="${path(CATEGORIES[name].path)}"><span class="room-art">${picture(name).replace("<img", '<img loading="lazy"')}</span><strong>${t(`cat.${name}`)}</strong>${amount(name)}<span class="room-low" data-low="${name}"></span></a></li>`).join("")}</ul></section>
<section class="home-block" id="across-block" aria-labelledby="h-across" hidden><div class="block-head"><h2 id="h-across">${t("home.across")}</h2><p class="muted">${t("home.across.note")}</p></div><ul class="gaps" id="across"></ul></section>
<section class="home-block" id="picks-block" aria-labelledby="h-picks" hidden><div class="rail-head"><div><h2 id="h-picks">${t("home.checked")}</h2><p class="muted">${t("home.checked.note")}</p></div><div class="rail-moves"><button type="button" class="icon-button" data-move="-1" aria-controls="picks" aria-label="${t("rail.back")}">${svg('<path d="m15 5-7 7 7 7"/>')}</button><button type="button" class="icon-button" data-move="1" aria-controls="picks" aria-label="${t("rail.on")}">${svg('<path d="m9 5 7 7-7 7"/>')}</button></div></div><div class="rail" id="picks" tabindex="0" role="group" aria-labelledby="h-picks"></div></section>
${assistant ? `<section class="home-block talk" aria-labelledby="h-talk"><div><h2 id="h-talk">${t("home.talk")}</h2><p class="muted">${t("home.talk.text")}</p></div><ul>${["build", "laptop", "monitor"].map((name) => `<li><a href="${path(`/assistant/?ask=${name}`)}">${t(`home.talk.${name}`)}</a></li>`).join("")}</ul></section>` : ""}
<section class="duo">${["build", "upgrade"].map((key) => `<a class="duo-${key}" href="${path(key === "build" ? "/builder/" : "/upgrade/")}"><strong>${t(`home.${key}`)}</strong><span>${t(`home.${key}.text`)}</span>${picture(key === "build" ? "desktop" : "gpu").replace("<img", '<img loading="lazy"')}</a>`).join("")}</section>
<section class="home-block" id="shops-block" aria-labelledby="h-shops" hidden><h2 id="h-shops">${t("home.shops")}</h2><p class="muted">${t("home.shops.note")}</p><ul class="shops" id="shops"></ul></section>

<section class="home-block" aria-labelledby="h-videos"><h2 id="h-videos">${t("videos.title")}</h2><div class="rail videos" tabindex="0" role="group" aria-labelledby="h-videos">${VIDEOS.map(video).join("")}</div></section>
<section class="home-block" aria-labelledby="h-guides"><h2 id="h-guides">${t("home.guides")}</h2><ul class="editorial">${["importer", "common-mistakes", "monitor", "power-supply"].map((slug) => guideItem(guides.find((guide) => guide.slug === slug))).join("")}</ul><p>${a("/guides/", t("home.guides.all"))}</p></section><div id="app" data-short hidden></div>`;

function pages() {
  const [guides, legal] = LANG === "he" ? [GUIDES_HE, legalFor(LEGAL_HE, ASSISTANT_HE)] : [GUIDES_EN, legalFor(LEGAL_EN, ASSISTANT_EN)];
  const guideLink = (name) => { const guide = guides.find((item) => item.slug === GUIDE_FOR[name]); return guide ? `<section class="cross"><h2>${t("home.guides")}</h2><ul class="list">${guideItem(guide)}</ul></section>` : ""; };
  const guideMap = Object.fromEntries(Object.entries(GUIDE_FOR).map(([name, slug]) => { const guide = guides.find((item) => item.slug === slug); return [name, [slug, guide.title, guide.lead]]; }));
  const partsCrumb = [["/components/", t("nav.components")]];
  const simple = (name, extra = {}) => ({ path: `/${name}/`, title: t(`${name}.title`), description: t(`${name}.lead`), lead: t(`${name}.lead`), view: name, app: true, ...extra });
  return [
    { path: "/", title: `EZPC | ${t("site.tagline")}`, description: t("home.lead"), view: "home", heading: false, body: homeBody(guides) },
    { path: "/components/", title: t("nav.components"), description: t("components.lead"), lead: t("components.lead"), body: `${tiles(inGroup("parts"))}<section class="cross"><h2>${t("nav.tools")}</h2><p class="row"><a class="button primary" href="${path("/builder/")}">${t("nav.builder")}</a><a class="button" href="${path("/recommend/")}">${t("nav.recommend")}</a></p></section>` },
    ...names.map((name) => ({ path: CATEGORIES[name].path, title: t(`cat.${name}`), description: t(`lead.${name}`), lead: t(`lead.${name}`), crumbs: CATEGORIES[name].group === "parts" ? partsCrumb : [], view: "category", data: { category: name }, app: true, after: guideLink(name) })),
    ...Object.entries(VIEWS).map(([view, { category, path: address }]) => ({ path: address, title: t(`view.${view}`), description: t(`lead.${view}`), lead: t(`lead.${view}`), crumbs: [["/phones/", t("cat.phone")]], view: "category", data: { category, view }, app: true, after: guideLink(category) })),
    { path: "/product/", title: t("product.specs"), description: t("home.lead"), view: "product", data: { guides: JSON.stringify(guideMap), ...(assistant ? { assistant: "on" } : {}) }, heading: false, app: true, canonical: false },
    simple("compare"), simple("saved"), { path: "/search/", title: t("search.title"), description: t("search.start"), view: "search", app: true, noindex: true }, simple("builder"), simple("recommend"), simple("upgrade"), simple("assistant", { noindex: !assistant }),
    { path: "/guides/", title: t("guides.title"), description: t("guides.lead"), lead: t("guides.lead"), body: `<p class="row">${a("/faq/", t("nav.faq"), ' class="button"')}${a("/glossary/", t("nav.glossary"), ' class="button"')}</p>${[...new Set(guides.map((guide) => guide.topic))].map((topic) => `<section class="home-block"><h2>${esc(topic)}</h2>${articleList(guides.filter((guide) => guide.topic === topic))}</section>`).join("")}` },
    ...guides.map((guide) => ({ path: `/guides/${guide.slug}/`, title: guide.title, description: guide.lead, lead: guide.lead, crumbs: [["/guides/", t("guides.title")]], body: `<article class="article">${guide.body.join("\n")}<p><a class="button primary" href="${path(guide.tool[0])}">${esc(guide.tool[1])}</a></p><p class="muted">${t("guides.updated", { date: formatDate(guide.updated) })}</p></article>` })),
    ...Object.entries(legal).map(([name, { title, description, body }]) => ({ path: `/${name}/`, title, description, ...(name === "contact" ? { lead: description, view: "contact" } : {}), body: `<div class="article">${body}</div>` })),
    ...info(LANG),
    { path: "/methodology/", title: t("nav.methodology"), description: t("method.description"), body: `<div class="article">${methodology(retailers, esc)}</div>` },
  ];
}

const addresses = [];
const moved = (address, target, label) => ({ path: address, title: t("moved.title"), description: t("moved.text"), noindex: true, single: true, body: `<p>${label}</p><p><a class="button primary" href="${target}">${label}</a></p>` });
for (const lang of Object.keys(LANGS)) {
  await setLang(lang);
  for (const item of pages()) {
    const html = page(item);
    files.set(`${path(item.path).slice(1)}index.html`, item.after ? html.replace("\n</main>", `\n${item.after}</main>`) : html);
    if (!item.noindex && item.canonical !== false && !unlisted(item.path)) addresses.push(path(item.path));
  }
  // A category that has nothing to show keeps its address and leads on, until products return.
  for (const name of Object.keys(CATEGORIES)) if (!names.includes(name)) files.set(`${path(CATEGORIES[name].path).slice(1)}index.html`, page(moved(CATEGORIES[name].path, path("/components/"), t("nav.components"))));
  if (!comingSoon) addresses.push(...[...onSale].sort().map((id) => path(`/product/?id=${id}`)));
}
// Hebrew only: the error page, which a static host serves for every address, and the addresses of the old site.
await setLang("he");
files.set("404.html", page({ path: "/404.html", title: t("notfound.title"), description: t("notfound.text"), lead: t("notfound.text"), noindex: true, single: true, body: `<p class="row"><a class="button primary" href="/">${t("nav.home")}</a><a class="button" href="/components/">${t("nav.components")}</a></p><p lang="en" dir="ltr"><a class="button" href="/en/">Page not found. Go to the English home page.</a></p>` }));
files.set("product.html", page({ ...moved("/product.html", "/components/", t("nav.components")), view: "moved", body: `<div id="app" data-short><p>${t("moved.text")}</p><p><a class="button primary" href="/components/">${t("nav.components")}</a></p></div>` }));
for (const name of ["privacy", "terms", "accessibility"]) files.set(`${name}.html`, page(moved(`/${name}.html`, `/${name}/`, LEGAL_HE[name].title)));

// [id, category, name, manufacturer, words that people type but the name does not hold, 1 when a shop offers it]
const extra = (product) => {
  const value = (key) => product.specs[key]?.value;
  const resolution = { "3840x2160": "4k uhd", "2560x1440": "1440p qhd 2k", "1920x1080": "1080p fhd", "3440x1440": "uwqhd" }[String(value("resolution") ?? "").replace("×", "x")];
  const words = [product.mpn, product.gtin, product.category === "monitor" && value("sizeIn"), product.category === "monitor" && value("refreshHz") && `${value("refreshHz")}hz`, product.category === "monitor" && resolution, value("chip"), value("socket"), value("kind"), value("memoryType"), product.category === "memory" && value("capacityGb") && `${value("capacityGb")}gb`, value("color"), product.category === "phone" && "smartphone"];
  return words.filter((word) => word && !product.name.toLowerCase().includes(String(word).toLowerCase())).join(" ");
};
const quality = report(store.all, store.quality, store.held);
files.set("data/quality.json", `${JSON.stringify(quality, null, 1)}\n`);
files.set("data/search-index.json", `${JSON.stringify({ moved: store.moved, items: products.map((product) => [product.id, product.category, product.name, product.manufacturer, extra(product), onSale.has(product.id) ? new Set(product.offers.filter((offer) => offer.record && !offer.record.missingSince && offer.record.availability !== "out-of-stock").map((offer) => sellerOf(offer.retailer))).size || 1 : 0]) }).replace(/\],\[/g, "],\n[")}\n`);
for (const [category, file] of Object.entries(shop)) files.set(`data/shop/${category}.json`, shopText(file));
files.set("data/home.json", `${JSON.stringify(home)}\n`);
files.set("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${addresses.map((address) => `<url><loc>${SITE}${address}</loc></url>`).join("\n")}\n</urlset>\n`);
files.set("robots.txt", "User-agent: *\nAllow: /\nDisallow: /search/\nDisallow: /en/search/\nSitemap: https://ezpc.co.il/sitemap.xml\n");

// --data-only: only the files under data/, in the data folder. A server uses it after each scan.
const dataOnly = process.argv.includes("--data-only");
if (dataOnly) for (const name of files.keys()) if (!name.startsWith("data/")) files.delete(name);
for (const [name, content] of files) if (name.endsWith(".html")) files.set(name, stamped(content));
const stale = [];
for (const [name, content] of files) {
  const file = name.startsWith("data/") ? join(dataDir(), name.slice(5)) : join(root, name);
  if (check) {
    if ((await readFile(file, "utf8").catch(() => "")) !== content) stale.push(name);
  } else {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content);
  }
}
if (stale.length) {
  console.error(`Run "npm run build". Out of date: ${stale.slice(0, 12).join(", ")}${stale.length > 12 ? ` and ${stale.length - 12} more` : ""}`);
  process.exit(1);
}
console.log(`${files.size} files ${check ? "are current" : "written"}; ${products.length} products, ${onSale.size} on sale.`);
const summary = `Catalogue quality: ${quality.onSale} products on sale, ${quality.severalShops} of them in at least two shops. ${quality.left.length} of ${quality.total} are left out: ${Object.entries(quality.reasons).map(([reason, number]) => `${reason} ${number}`).join(", ")}. ${store.held.size} offers are held for their price.`;
console.log(summary);
if (!check && process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `\n${summary}\n`);
