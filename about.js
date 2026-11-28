const BACK_FADE_DURATION_MS = 650;
const PAGE_WIDTH = 383;
const PAGE_HEIGHT = 428;

const aboutPage = document.querySelector(".about-page");
const bookFrame = document.querySelector("#book-frame");
const flipbookElement = document.querySelector("#flipbook");
const backLink = document.querySelector(".library-ribbon");

if (typeof St === "undefined" || typeof St.PageFlip !== "function") {
  throw new Error("StPageFlip did not load. Check the page-flip CDN script.");
}

const pageFlip = new St.PageFlip(flipbookElement, {
  width: PAGE_WIDTH,
  height: PAGE_HEIGHT,
  startPage: 0,
  minWidth: 80,
  maxWidth: 2000,
  minHeight: 80,
  maxHeight: 1200,
  size: "stretch",
  showCover: false,
  usePortrait: false,
  drawShadow: true,
  maxShadowOpacity: 0.25,
  flippingTime: 1000,
  mobileScrollSupport: false,
  useMouseEvents: true,
});

pageFlip.loadFromHTML(document.querySelectorAll(".page"));

window.addEventListener("keydown", (event) => {
  if (
    event.key !== "ArrowRight" &&
    event.key !== "ArrowLeft"
  ) {
    return;
  }

  if (
    event.target instanceof Element &&
    event.target.closest("a, button, input, textarea, select, [contenteditable='true']")
  ) {
    return;
  }

  event.preventDefault();
  if (event.key === "ArrowRight") {
    pageFlip.flipNext();
  } else {
    pageFlip.flipPrev();
  }
});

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
  aboutPage.classList.add("is-leaving");
  const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 0
    : BACK_FADE_DURATION_MS;
  window.setTimeout(() => {
    window.location.assign(backLink.href);
  }, duration);
});
