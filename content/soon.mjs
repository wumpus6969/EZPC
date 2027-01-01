// The coming-soon screen. Its title and text are those of the home page. No opening date is promised. "comingSoon" in data/features.json turns it on.
const WORDS = {
  he: { stop: "עצירת הסרטון", play: "הפעלת הסרטון", contact: "יצירת קשר", privacy: "פרטיות", terms: "תנאי שימוש", accessibility: "הצהרת נגישות", links: "קישורים", other: "English", team: "כניסה לצוות", code: "קוד כניסה", enter: "כניסה", wrong: "הקוד לא נכון. בדקו שהועתק במלואו.", blocked: "הדפדפן חוסם שמירה באתר הזה, ולכן אי אפשר להיכנס. נסו חלון רגיל, לא פרטי." },
  en: { stop: "Stop the film", play: "Play the film", contact: "Contact", privacy: "Privacy", terms: "Terms of use", accessibility: "Accessibility statement", links: "Links", other: "עברית", team: "Team entrance", code: "Access code", enter: "Enter", wrong: "The code is not correct. Check that all of it was copied.", blocked: "This browser blocks storage for this site, so you cannot enter. Try a regular window, not a private one." },
};
// These stay open: ways to reach us, the legal pages, and the page that our price reader names to the shops.
export const PUBLIC = ["/contact/", "/privacy/", "/terms/", "/accessibility/", "/methodology/"];

export const soonScreen = (lang, path, { title, text, mark, videos }) => {
  const words = WORDS[lang];
  const other = lang === "he" ? "en" : "he";
  return `<div class="soon">
<header><p class="brand">${mark}<bdi>EZPC</bdi></p><a href="${other === "en" ? "/en/" : "/"}" lang="${other}" hreflang="${other}">${words.other}</a></header>
<main><div class="soon-top"><picture class="soon-room"><source media="(max-width: 61.99rem) and (orientation: portrait), (max-width: 40rem)" srcset="/assets/soon/phone.webp"><img src="/assets/soon/${lang}.webp" alt="" width="1600" height="900" fetchpriority="high"></picture>
<div class="soon-text"><p class="soon-when" lang="en" dir="ltr">Coming soon</p><h1>${title}</h1><p>${text}</p></div><button class="soon-stop" type="button" data-stop="${words.stop}" data-play="${words.play}" aria-label="${words.stop}" hidden></button></div><section aria-labelledby="soon-videos">${videos}</section></main>
<footer><nav aria-label="${words.links}"><ul>${["contact", "privacy", "terms", "accessibility"].map((name) => `<li><a href="${path(`/${name}/`)}">${words[name]}</a></li>`).join("")}</ul></nav>
<details><summary>${words.team}</summary><form data-wrong="${words.wrong}" data-blocked="${words.blocked}"><label for="soon-code">${words.code}</label><input id="soon-code" type="password" autocomplete="current-password" dir="ltr" required><button type="submit">${words.enter}</button><p role="status"></p></form></details></footer>
</div>
`;
};
