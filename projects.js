// Intrinsic dimensions of the unchanged Projects background image.
const PROJECT_ART_SIZE = { width: 1672, height: 941 };
// Cursor distance from the hardware hotspot required to activate the LEDs.
const LED_PROXIMITY_PX = 120;
const CHICKEN_CLICK_ANIMATION_MS = 595;
const logicMap = document.querySelector("#projects-art-map");
const logicHotspot = document.querySelector("#logic-gates-hotspot");
const chicken = document.querySelector("#projects-chicken");
const chickenSound = document.querySelector("#chicken-sound");
const chickenStatus = document.querySelector("#chicken-status");
let pointerPosition = null;
let pointerActive = false;
let touchActive = false;
let resizeFrame = 0;
let proximityFrame = 0;
let chickenAnimating = false;

function updateArtMapBounds() {
  resizeFrame = 0;
  const page = document.querySelector(".projects-page");
  const pageBounds = page.getBoundingClientRect();
  const coverScale = Math.max(
    pageBounds.width / PROJECT_ART_SIZE.width,
    pageBounds.height / PROJECT_ART_SIZE.height,
  );
  const artWidth = PROJECT_ART_SIZE.width * coverScale;
  const artHeight = PROJECT_ART_SIZE.height * coverScale;
  const horizontalPosition =
    Number.parseFloat(
      getComputedStyle(page).getPropertyValue("--projects-art-align-x"),
    ) / 100;
  logicMap.style.setProperty(
    "--art-left",
    `${(pageBounds.width - artWidth) * horizontalPosition}px`,
  );
  logicMap.style.setProperty("--art-top", `${(pageBounds.height - artHeight) / 2}px`);
  logicMap.style.setProperty("--art-width", `${artWidth}px`);
  logicMap.style.setProperty("--art-height", `${artHeight}px`);
}

function setHotspotActive() {
  const isActive = pointerActive || touchActive;
  logicHotspot.classList.toggle("is-active", isActive);
  logicHotspot.setAttribute("aria-pressed", String(isActive));
}

function updatePointerProximity() {
  proximityFrame = 0;
  if (!pointerPosition) {
    pointerActive = false;
    setHotspotActive();
    return;
  }

  const bounds = logicHotspot.getBoundingClientRect();
  const nearestX = Math.max(bounds.left, Math.min(pointerPosition.x, bounds.right));
  const nearestY = Math.max(bounds.top, Math.min(pointerPosition.y, bounds.bottom));
  pointerActive =
    Math.hypot(pointerPosition.x - nearestX, pointerPosition.y - nearestY) <=
    LED_PROXIMITY_PX;
  setHotspotActive();
}

function scheduleProximityUpdate() {
  if (!proximityFrame) {
    proximityFrame = window.requestAnimationFrame(updatePointerProximity);
  }
}

window.addEventListener(
  "pointermove",
  (event) => {
    if (event.pointerType === "touch") {
      return;
    }

    pointerPosition = { x: event.clientX, y: event.clientY };
    scheduleProximityUpdate();
  },
  { passive: true },
);

logicHotspot.addEventListener("focus", () => {
  pointerActive = true;
  setHotspotActive();
});

logicHotspot.addEventListener("blur", scheduleProximityUpdate);

window.addEventListener("pointerout", (event) => {
  if (event.relatedTarget === null) {
    pointerPosition = null;
    scheduleProximityUpdate();
  }
});

document.addEventListener(
  "pointerdown",
  (event) => {
    if (event.pointerType !== "touch") {
      return;
    }

    if (logicHotspot.contains(event.target)) {
      touchActive = !touchActive;
    } else {
      touchActive = false;
    }
    setHotspotActive();
  },
  true,
);

window.addEventListener("blur", () => {
  pointerPosition = null;
  pointerActive = false;
  touchActive = false;
  setHotspotActive();
});

window.addEventListener(
  "resize",
  () => {
    if (!resizeFrame) {
      resizeFrame = window.requestAnimationFrame(updateArtMapBounds);
    }
    scheduleProximityUpdate();
  },
  { passive: true },
);

updateArtMapBounds();

chicken.addEventListener("pointerenter", () => {
  chicken.classList.add("is-hovered");
});

chicken.addEventListener("pointerleave", () => {
  chicken.classList.remove("is-hovered");
  chicken.classList.remove("is-cursor-hidden");
});

chickenSound.addEventListener("error", () => {
  chickenStatus.textContent =
    "Chicken sound unavailable. Add the provided file at images/chicken.mp3.";
});

chicken.addEventListener("click", () => {
  if (chickenAnimating) {
    return;
  }

  chickenAnimating = true;
  chicken.classList.add("is-animating");
  chicken.classList.add("is-cursor-hidden");
  const isGroup = !chicken.classList.contains("is-group");
  chicken.classList.toggle("is-group", isGroup);
  chicken.classList.toggle("is-returning", !isGroup);
  chicken.setAttribute("aria-pressed", String(isGroup));
  chicken.setAttribute(
    "aria-label",
    isGroup
      ? "Chicken holding the Group 35 sign. Click to return to the original pose."
      : "Chicken character. Click to show the Group 35 sign.",
  );

  chickenSound.currentTime = 0;
  chickenSound.play().catch(() => {
    chickenStatus.textContent =
      "Chicken sound unavailable. Add the provided file at images/chicken.mp3.";
  });

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  window.setTimeout(
    () => {
      chickenAnimating = false;
      chicken.classList.remove("is-animating");
    },
    reducedMotion ? 0 : CHICKEN_CLICK_ANIMATION_MS,
  );
});
