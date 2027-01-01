// The coming-soon screen. No opening date is promised. "comingSoon" in data/features.json turns it on.
import { HERO } from "./hero.mjs";

const ART = HERO.replace(/(id="|url\(#)h-/g, "$1s-"); // The home page holds the same drawing, and an id may appear once.
const WORDS = {
  he: { text: "מקום אחד להשוואת מחירי חומרה בישראל ולהרכבת מחשב. אנחנו עובדים על זה, ונפתח בקרוב.", contact: "יצירת קשר", privacy: "פרטיות", terms: "תנאי שימוש", accessibility: "הצהרת נגישות", links: "קישורים", other: "English", team: "כניסה לצוות", code: "קוד כניסה", enter: "כניסה", wrong: "הקוד לא נכון. בדקו שהועתק במלואו.", blocked: "הדפדפן חוסם שמירה באתר הזה, ולכן אי אפשר להיכנס. נסו חלון רגיל, לא פרטי." },
  en: { text: "One place to compare hardware prices in Israel and plan a PC build. We are working on it and will open soon.", contact: "Contact", privacy: "Privacy", terms: "Terms of use", accessibility: "Accessibility statement", links: "Links", other: "עברית", team: "Team entrance", code: "Access code", enter: "Enter", wrong: "The code is not correct. Check that all of it was copied.", blocked: "This browser blocks storage for this site, so you cannot enter. Try a regular window, not a private one." },
};
// These stay open: ways to reach us, the legal pages, and the page that our price reader names to the shops.
export const PUBLIC = ["/contact/", "/privacy/", "/terms/", "/accessibility/", "/methodology/"];

export const soonScreen = (lang, path, videos) => {
  const words = WORDS[lang];
  const other = lang === "he" ? "en" : "he";
  return `<div class="soon">
<header><p class="brand"><bdi>EZ<b>PC</b></bdi></p><a href="${other === "en" ? "/en/" : "/"}" lang="${other}" hreflang="${other}">${words.other}</a></header>
<main><div class="soon-top"><div class="soon-text"><h1 lang="en" dir="ltr">Coming soon</h1><p>${words.text}</p></div>${ART}</div><section aria-labelledby="soon-videos">${videos}</section></main>
<footer><nav aria-label="${words.links}"><ul>${["contact", "privacy", "terms", "accessibility"].map((name) => `<li><a href="${path(`/${name}/`)}">${words[name]}</a></li>`).join("")}</ul></nav>
<details><summary>${words.team}</summary><form data-wrong="${words.wrong}" data-blocked="${words.blocked}"><label for="soon-code">${words.code}</label><input id="soon-code" type="password" autocomplete="current-password" dir="ltr" required><button type="submit">${words.enter}</button><p role="status"></p></form></details></footer>
</div>
`;
};
