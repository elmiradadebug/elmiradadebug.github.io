// Duration of the navigation fade before changing the current page.
const NAVIGATION_FADE_DURATION_MS = 650;

document.querySelectorAll("[data-page-link]").forEach((link) => {
  link.addEventListener("click", (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();
    document
      .querySelector(".navigation-overlay.is-open, .site-page")
      ?.classList.add("is-leaving");

    const requestedFadeDuration = Number(link.dataset.fadeDurationMs);
    const fadeDuration = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches
      ? 0
      : Number.isFinite(requestedFadeDuration) && requestedFadeDuration >= 0
        ? requestedFadeDuration
        : NAVIGATION_FADE_DURATION_MS;
    window.setTimeout(() => {
      window.location.assign(link.href);
    }, fadeDuration);
  });
});
