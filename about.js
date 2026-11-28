const BACK_FADE_DURATION_MS = 650;

const backLink = document.querySelector(".library-ribbon");
const page = document.querySelector(".about-page");

backLink?.addEventListener("click", (event) => {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }

  event.preventDefault();
  page.classList.add("is-leaving");
  const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 0
    : BACK_FADE_DURATION_MS;
  window.setTimeout(() => {
    window.location.assign(backLink.href);
  }, duration);
});
