// Duration of the navigation fade before changing the current page.
const NAVIGATION_FADE_DURATION_MS = 650;

const currentUrl = new URL(window.location.href);
const libraryReturn = currentUrl.searchParams.get("libraryReturn");
const isLibraryPage = currentUrl.pathname.toLowerCase().endsWith("/index.html");

if (libraryReturn && !isLibraryPage) {
  document.querySelectorAll("a[href]").forEach((link) => {
    const destinationUrl = new URL(link.href, currentUrl);
    if (!destinationUrl.pathname.toLowerCase().endsWith(".html")) {
      return;
    }

    destinationUrl.searchParams.set("libraryReturn", libraryReturn);
    if (destinationUrl.pathname.toLowerCase().endsWith("/index.html")) {
      destinationUrl.searchParams.set("view", "library");
    }
    link.href = destinationUrl.href;
  });
}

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
