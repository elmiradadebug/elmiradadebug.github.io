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
  mobileScrollSupport: true,
  swipeDistance: 30,
  useMouseEvents: true,
});

pageFlip.loadFromHTML(document.querySelectorAll(".page"));

const mobileTextQuery = window.matchMedia("(max-width: 900px)");
const pageTurnHint = document.querySelector("#page-turn-hint");
const pageTurnHintText = pageTurnHint?.querySelector(".page-turn-hint__text");
const mobileHintQuery = window.matchMedia("(max-width: 900px), (pointer: coarse)");
let pageTurnHintWaited = false;
let pageTurnHintTurned = false;

function updatePageTurnHint() {
  if (!pageTurnHintText) return;
  pageTurnHintText.textContent = mobileHintQuery.matches
    ? "Swipe sideways to turn the pages"
    : "Click or drag a page corner to turn the pages";
}

updatePageTurnHint();
mobileHintQuery.addEventListener("change", updatePageTurnHint);
// BEGIN About page turn hint duration
window.setTimeout(() => {
  pageTurnHintWaited = true;
  if (pageTurnHintTurned) {
    pageTurnHint?.classList.add("is-hidden");
  } else {
    pageTurnHint?.classList.add("is-dimmed");
  }
}, 20000);
// END About page turn hint duration

function updateMobileTextFades() {
  const mobileTextAreas = document.querySelectorAll(".biography, .future-story");
  if (!mobileTextQuery.matches) {
    mobileTextAreas.forEach((textArea) => {
      textArea.parentElement.classList.remove("has-more-content", "is-at-bottom");
    });
    return;
  }

  mobileTextAreas.forEach((textArea) => {
    const pageContent = textArea.parentElement;
    if (!textArea.clientHeight) {
      pageContent.classList.remove("has-more-content", "is-at-bottom");
      return;
    }

    const hasMoreContent = textArea.scrollHeight > textArea.clientHeight + 1;
    const isAtBottom =
      textArea.scrollHeight - textArea.clientHeight - textArea.scrollTop <= 2;
    pageContent.classList.toggle("has-more-content", hasMoreContent);
    pageContent.classList.toggle("is-at-bottom", isAtBottom);
  });
}

document.addEventListener("scroll", updateMobileTextFades, {
  capture: true,
  passive: true,
});
window.addEventListener("resize", updateMobileTextFades);
window.requestAnimationFrame(updateMobileTextFades);
pageFlip.on("flip", () => {
  pageTurnHintTurned = true;
  if (pageTurnHintWaited) {
    pageTurnHint?.classList.add("is-hidden");
  }
  window.requestAnimationFrame(updateMobileTextFades);
});
pageFlip.on("changeState", (event) => {
  if (event.data === "read") {
    window.setTimeout(updateMobileTextFades, 100);
  }
});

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
