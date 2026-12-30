// Runs before first paint so the saved theme does not flash.
(() => {
  let theme = "light";
  try {
    if (localStorage.getItem("ezpc-theme") === "dark") theme = "dark";
  } catch {
    // Storage can be blocked; light stays the default.
  }
  document.documentElement.dataset.theme = theme;
})();
