// The coming-soon screen. A page is closed until this browser holds the key, and only then does the site start.
// It hides the site, it does not protect it: the pages, the data and this file are public. See docs/OPERATIONS.md.
(() => {
  const root = document.documentElement;
  const { key } = document.currentScript.dataset;
  const hash = async (code) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code.trim())))].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  const stored = (name, value) => { try { if (value) localStorage.setItem(name, value); return localStorage.getItem(name); } catch { return null; } };

  // The local preview at 127.0.0.1, which the tests use, is open. http://localhost shows the screen.
  const open = location.hostname === "127.0.0.1" || stored("ezpc-soon") === key;
  root.toggleAttribute("data-open", open);

  // A link that ends with #code=... opens the site. The code leaves the address bar at once.
  const code = new URLSearchParams(location.hash.slice(1)).get("code");
  if (code !== null) history.replaceState(history.state, "", location.pathname + location.search);
  const enter = async (text) => {
    if ((await hash(text)) !== key) return "wrong";
    if (stored("ezpc-soon", key) !== key) return "blocked";
    location.reload();
    return null;
  };

  // The computer opens and closes again and again, over a picture that is its first moment. A button stops it. The picture stays
  // when the visitor asked for less movement or less data, and when the film cannot play.
  const film = (room, lang, stop) => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || "still" in root.dataset || root.dataset.graphics === "performance" || navigator.connection?.saveData) return;
    const video = Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, disableRemotePlayback: true, src: `/assets/soon/${matchMedia("(max-width: 61.99rem) and (orientation: portrait), (max-width: 40rem)").matches ? "phone" : `${lang}${innerWidth * devicePixelRatio > 2000 ? "-2k" : ""}`}.mp4?v=${root.dataset.pictures}` });
    video.setAttribute("aria-hidden", "true");
    video.tabIndex = -1;
    let stopped = false;
    const gone = () => { stop.hidden = true; video.remove(); };
    const face = () => { stop.classList.toggle("off", stopped); stop.setAttribute("aria-label", stop.dataset[stopped ? "play" : "stop"]); };
    stop.addEventListener("click", () => { stopped = !stopped; face(); if (stopped) video.pause(); else video.play().catch(() => {}); });
    new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) video.pause(); else if (!stopped) video.play().catch(() => {}); }).observe(room);
    video.addEventListener("playing", () => { video.classList.add("on"); stop.hidden = false; face(); }, { once: true });
    video.addEventListener("error", gone);
    room.append(video);
    video.play().catch((error) => { if (error.name !== "AbortError") gone(); });
  };

  addEventListener("DOMContentLoaded", () => {
    if (open || "public" in document.body.dataset) {
      const main = document.createElement("script");
      main.type = "module";
      main.src = "/js/main.js";
      document.head.append(main);
    }
    const screen = document.querySelector(".soon");
    if (open) screen?.remove(); // One heading and one language link on the page again.
    if (open || !screen) {
      if (code !== null && !open) enter(code);
      return;
    }
    document.title = "EZPC | Coming soon";
    const form = screen.querySelector("form");
    const status = screen.querySelector("[role=status]");
    const attempt = async (text) => {
      const problem = await enter(text).catch(() => "blocked");
      if (!problem) return;
      form.closest("details").open = true;
      status.textContent = form.dataset[problem];
    };
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      status.textContent = "";
      attempt(form.querySelector("input").value);
    });
    const videos = [...screen.querySelectorAll(".video video")];
    film(screen.querySelector(".soon-room"), root.lang, screen.querySelector(".soon-stop"));
    for (const video of videos) video.addEventListener("play", () => { for (const item of videos) if (item !== video) item.pause(); });
    const other = screen.querySelector("[hreflang]");
    other.addEventListener("click", () => stored("ezpc-lang", other.lang));
    if (code !== null) attempt(code);
  });
})();
