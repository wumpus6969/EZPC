// A link to "Upgrade" that already names the part opens wide, so the page does not jump when the options come.
document.documentElement.toggleAttribute("data-options", new URLSearchParams(location.search).has("part"));
// Runs before first paint so the saved theme does not flash.
(() => {
  let theme = "light";
  try {
    if (localStorage.getItem("ezpc-theme") === "dark") theme = "dark";
  } catch {
    // Storage can be blocked; light stays the default.
  }
  document.documentElement.dataset.theme = theme;
  // Someone who chose English and opens the bare address gets English. Links inside the site are never redirected.
  try {
    if (location.pathname === "/" && localStorage.getItem("ezpc-lang") === "en" && !document.referrer.startsWith(location.origin)) location.replace(`/en/${location.hash}`);
  } catch {
    // Without storage there is no saved choice.
  }
})();
// A link to "Help me choose" that already holds the request opens wide, so the page does not jump when the answer comes.
document.documentElement.toggleAttribute("data-answer", new URLSearchParams(location.search).has("type"));
