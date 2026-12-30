// The menu drawer, and the search row that steps aside while the page scrolls down on a phone.
import { $ } from "./ui.js";

export function initMenu() {
  const menu = $("#menu");
  const opener = $("#menu-open");
  const root = document.documentElement;
  const { body } = document;
  let scrolled = 0;

  // Safari on iPhone scrolls the page behind a dialog, also with overflow hidden. A fixed body cannot scroll.
  const lock = () => {
    scrolled = window.scrollY;
    const bar = window.innerWidth - root.clientWidth;
    body.style.top = `${-scrolled}px`;
    if (bar) body.style.paddingInlineEnd = `${bar}px`;
    root.classList.add("menu-on");
  };
  const unlock = () => {
    root.classList.remove("menu-on");
    body.style.top = "";
    body.style.paddingInlineEnd = "";
    window.scrollTo({ top: scrolled, behavior: "instant" });
  };

  opener.addEventListener("click", () => {
    if (menu.open) return;
    lock();
    menu.showModal();
    opener.setAttribute("aria-expanded", "true");
    $(".menu-close", menu).focus({ preventScroll: true });
  });
  // Runs for the button, the backdrop, Escape and the Back gesture alike.
  menu.addEventListener("close", () => {
    opener.setAttribute("aria-expanded", "false");
    unlock();
    opener.focus({ preventScroll: true });
  });
  $(".menu-close", menu).addEventListener("click", () => menu.close());
  menu.addEventListener("click", (event) => {
    const box = menu.getBoundingClientRect();
    const outside = event.clientX < box.left || event.clientX > box.right;
    if (event.target === menu && outside) menu.close();
  });
  // A page restored by Back must not come back with an open menu.
  window.addEventListener("pagehide", () => { if (menu.open) menu.close(); });

  const find = $(".top .find");
  if (!find) return;
  let last = window.scrollY;
  window.addEventListener("scroll", () => {
    if (menu.open) return;
    const now = Math.max(0, window.scrollY);
    if (Math.abs(now - last) < 12) return;
    root.classList.toggle("find-off", now > last && now > 160 && !find.contains(document.activeElement));
    last = now;
  }, { passive: true });
}
