// The language and the light of the page are known before anything is drawn.
(() => { const d = document.documentElement, en = /^#en(-|$)/.test(location.hash); if (en) { d.lang = "en"; d.dir = "ltr"; } try { if (sessionStorage.getItem("ezpc-pale")) d.dataset.pale = ""; } catch { /* The page works without it. */ }
  addEventListener("DOMContentLoaded", () => { document.querySelector("[data-boot]").textContent = en ? "Opening the hall" : "האולם נפתח"; document.querySelector("[data-skip]").textContent = en ? "Skip to content" : "דילוג לתוכן"; }); })();
