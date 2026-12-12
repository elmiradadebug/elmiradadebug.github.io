// Intrinsic dimensions of the unchanged Projects background image.
const PROJECT_ART_SIZE = { width: 1672, height: 941 };
// Cursor distance from the hardware hotspot required to activate the LEDs.
const LED_PROXIMITY_PX = 120;
const CHICKEN_CLICK_ANIMATION_MS = 595;
const logicMap = document.querySelector("#projects-art-map");
const sceneViewport = document.querySelector("#projects-scene-viewport");
const scene = document.querySelector("#projects-scene");
const swipeHint = document.querySelector("#projects-swipe-hint");
const logicArea = document.querySelector("#logic-gates-area");
const logicHotspot = document.querySelector("#logic-gates-hotspot");
const logicPopup = document.querySelector("#logic-gates-popup");
const logicPopupClose = document.querySelector("#logic-gates-popup-close");
const logicPopupButton = document.querySelector(
  '[data-project-popup="logic-gates"]',
);
const chicken = document.querySelector("#projects-chicken");
const chickenSound = document.querySelector("#chicken-sound");
const chickenStatus = document.querySelector("#chicken-status");
const projectPopupControls = [
  {
    trigger: document.querySelector("#hour-ai-hotspot"),
    button: document.querySelector('[data-project-popup="hour-ai"]'),
    popup: document.querySelector("#hour-ai-popup"),
    closeButton: document.querySelector("#hour-ai-popup-close"),
  },
  {
    trigger: document.querySelector("#robotics-hotspot"),
    button: document.querySelector('[data-project-popup="robotics"]'),
    popup: document.querySelector("#robotics-popup"),
    closeButton: document.querySelector("#robotics-popup-close"),
  },
];
let pointerPosition = null;
let pointerActive = false;
let touchActive = false;
let resizeFrame = 0;
let proximityFrame = 0;
let chickenAnimating = false;
let chickenEggArmed = false;
let chickenEggTimer = 0;
let popupPointerInside = false;
let popupFocusInside = false;
let popupPinned = false;
let dismissPopupPointer = false;
let dismissPopupFocus = false;
let popupPointerCloseTimer = 0;
let openProjectPopup = null;
let logicPopupReturnFocus = logicHotspot;
const mobileProjectsQuery = window.matchMedia("(max-width: 900px)");

if (mobileProjectsQuery.matches) {
  for (const popup of document.querySelectorAll(".logic-gates-popup")) {
    const header = document.createElement("div");
    header.className = "projects-popup-header";
    const content = document.createElement("div");
    content.className = "projects-popup-content";
    for (const child of [...popup.children]) {
      if (child.matches(".logic-gates-popup__close, .logic-gates-popup__eyebrow, h2")) {
        header.append(child);
      } else {
        content.append(child);
      }
    }
    popup.replaceChildren(header, content);
  }
  for (const popup of document.querySelectorAll(".logic-gates-popup")) {
    document.querySelector(".projects-page").append(popup);
  }
}

function scrollToProject(target) {
  if (!mobileProjectsQuery.matches) return Promise.resolve();
  const targetElement = document.querySelector(`#${target}`);
  const viewportBounds = sceneViewport.getBoundingClientRect();
  const targetBounds = targetElement.getBoundingClientRect();
  const left = sceneViewport.scrollLeft + targetBounds.left - viewportBounds.left + targetBounds.width / 2 - sceneViewport.clientWidth / 2;
  if (Math.abs(left - sceneViewport.scrollLeft) < 2) return Promise.resolve();
  return new Promise((resolve) => {
    const finish = () => {
      window.clearTimeout(fallback);
      resolve();
    };
    const fallback = window.setTimeout(finish, 500);
    sceneViewport.addEventListener("scrollend", finish, { once: true });
    sceneViewport.scrollTo({ left, behavior: "smooth" });
  });
}

function updateArtMapBounds() {
  resizeFrame = 0;
  if (mobileProjectsQuery.matches) {
    logicMap.style.setProperty("--art-left", "0px");
    logicMap.style.setProperty("--art-top", "0px");
    logicMap.style.setProperty("--art-width", "100%");
    logicMap.style.setProperty("--art-height", "100%");
    return;
  }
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

function updateLogicPopupPosition() {
  const hotspotBounds = logicHotspot.getBoundingClientRect();
  const popupWidth = logicPopup.offsetWidth;
  const popupHeight = logicPopup.offsetHeight;
  const viewportWidth = document.documentElement.clientWidth;
  const viewportHeight = window.innerHeight;
  const margin = 12;
  const gap = 24;
  const rightSide = hotspotBounds.right + gap;
  const leftSide = hotspotBounds.left - popupWidth - gap;
  let left =
    rightSide + popupWidth <= viewportWidth - margin ? rightSide : leftSide;
  left = Math.max(
    margin,
    Math.min(left, viewportWidth - margin - popupWidth),
  );

  const preferredTop =
    hotspotBounds.top + (hotspotBounds.height - popupHeight) / 2;
  const maxTop = Math.max(margin, viewportHeight - margin - popupHeight);
  const top = Math.max(margin, Math.min(preferredTop, maxTop));

  logicPopup.style.setProperty("--logic-popup-left", `${Math.round(left)}px`);
  logicPopup.style.setProperty("--logic-popup-top", `${Math.round(top)}px`);
}

function updateLogicPopupState() {
  const isOpen =
    popupPinned ||
    (popupPointerInside && !dismissPopupPointer) ||
    (popupFocusInside && !dismissPopupFocus);

  logicArea.classList.toggle("is-popup-open", isOpen);
  logicPopup.classList.toggle("is-open", isOpen);
  logicHotspot.setAttribute("aria-expanded", String(isOpen));
  logicPopupButton.setAttribute("aria-expanded", String(isOpen));
  logicPopup.setAttribute("aria-hidden", String(!isOpen));
  if (isOpen) {
    updateLogicPopupPosition();
  }
}

function closeProjectPopup(returnFocus = false) {
  if (!openProjectPopup) {
    return;
  }

  openProjectPopup.popup.classList.remove("is-open");
  openProjectPopup.popup.setAttribute("aria-hidden", "true");
  openProjectPopup.trigger.setAttribute("aria-expanded", "false");
  const previousPopup = openProjectPopup;
  openProjectPopup = null;
  if (returnFocus) {
    previousPopup.trigger.focus({ preventScroll: true });
  }
}

function showProjectPopup(control) {
  closeProjectPopup();
  window.clearTimeout(popupPointerCloseTimer);
  popupPointerInside = false;
  popupFocusInside = false;
  popupPinned = false;
  dismissPopupPointer = false;
  dismissPopupFocus = false;
  logicArea.classList.remove("is-popup-open");
  logicHotspot.setAttribute("aria-expanded", "false");
  logicPopup.setAttribute("aria-hidden", "true");
  control.popup.classList.add("is-open");
  control.popup.setAttribute("aria-hidden", "false");
  control.trigger.setAttribute("aria-expanded", "true");
  openProjectPopup = control;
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
  window.clearTimeout(popupPointerCloseTimer);
  popupPointerInside = false;
  popupFocusInside = false;
  popupPinned = false;
  dismissPopupPointer = false;
  dismissPopupFocus = false;
  updateLogicPopupState();
});

window.addEventListener(
  "resize",
  () => {
    if (!resizeFrame) {
      resizeFrame = window.requestAnimationFrame(updateArtMapBounds);
    }
    scheduleProximityUpdate();
    if (logicArea.classList.contains("is-popup-open")) {
      window.requestAnimationFrame(updateLogicPopupPosition);
    }
  },
  { passive: true },
);

updateArtMapBounds();

if (mobileProjectsQuery.matches) {
  const logicBounds = logicHotspot.getBoundingClientRect();
  sceneViewport.scrollLeft = Math.max(0, logicBounds.left - sceneViewport.clientWidth / 2 + logicBounds.width / 2);
}
// BEGIN Projects mobile swipe hint behavior
let swipeHintInteracted = false;
let swipeHintWaited = false;
const swipeHintStartScrollLeft = sceneViewport.scrollLeft;
const markSwipeHintInteraction = () => {
  swipeHintInteracted = true;
  if (swipeHintWaited) swipeHint.classList.add("is-hidden");
};

window.setTimeout(() => {
  swipeHintWaited = true;
  if (swipeHintInteracted) {
    swipeHint.classList.add("is-hidden");
  } else {
    swipeHint.classList.add("is-dimmed");
  }
}, 8000);

sceneViewport.addEventListener("scroll", () => {
  if (Math.abs(sceneViewport.scrollLeft - swipeHintStartScrollLeft) > 60) {
    markSwipeHintInteraction();
  }
}, { passive: true });
sceneViewport.addEventListener("click", (event) => {
  if (event.target instanceof Element && event.target.closest(".projects-object-hotspot, .logic-gates-hotspot, .projects-chicken")) {
    markSwipeHintInteraction();
  }
});
document.querySelector(".projects-project-buttons")?.addEventListener("click", markSwipeHintInteraction);
// END Projects mobile swipe hint behavior

for (const control of projectPopupControls) {
  control.trigger.addEventListener("click", () => {
    if (openProjectPopup === control) {
      closeProjectPopup(true);
      return;
    }
    showProjectPopup(control);
  });
  control.closeButton.addEventListener("click", () => {
    closeProjectPopup(true);
  });
  control.button.addEventListener("click", async () => {
    await scrollToProject(control.trigger.id);
    showProjectPopup(control);
  });
}

logicPopupButton.addEventListener("click", async () => {
  await scrollToProject("logic-gates-hotspot");
  closeProjectPopup();
  logicPopupReturnFocus = logicPopupButton;
  popupPinned = true;
  dismissPopupPointer = false;
  dismissPopupFocus = false;
  updateLogicPopupState();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && openProjectPopup) {
    event.preventDefault();
    closeProjectPopup(true);
  } else if (
    event.key === "Escape" &&
    logicArea.classList.contains("is-popup-open")
  ) {
    event.preventDefault();
    popupPinned = false;
    dismissPopupPointer = popupPointerInside;
    dismissPopupFocus = popupFocusInside;
    updateLogicPopupState();
    logicPopupReturnFocus.focus({ preventScroll: true });
  }
});

document.addEventListener("pointerdown", (event) => {
  if (
    openProjectPopup &&
    !openProjectPopup.popup.contains(event.target) &&
    !openProjectPopup.trigger.contains(event.target)
  ) {
    closeProjectPopup();
  }
});

logicArea.addEventListener("pointerenter", (event) => {
  if (event.pointerType === "touch") {
    return;
  }
  closeProjectPopup();
  window.clearTimeout(popupPointerCloseTimer);
  popupPointerInside = true;
  dismissPopupPointer = false;
  updateLogicPopupState();
});

logicArea.addEventListener("pointerleave", (event) => {
  if (logicArea.contains(event.relatedTarget)) {
    return;
  }
  popupPointerCloseTimer = window.setTimeout(() => {
    popupPointerInside = false;
    dismissPopupPointer = false;
    updateLogicPopupState();
  }, 280);
});

logicPopup.addEventListener("pointerenter", () => {
  window.clearTimeout(popupPointerCloseTimer);
});

logicArea.addEventListener("focusin", () => {
  if (!popupFocusInside) {
    dismissPopupFocus = false;
  }
  popupFocusInside = true;
  updateLogicPopupState();
});

logicArea.addEventListener("focusout", (event) => {
  if (logicArea.contains(event.relatedTarget)) {
    return;
  }
  popupFocusInside = false;
  dismissPopupFocus = false;
  updateLogicPopupState();
});

logicHotspot.addEventListener("click", () => {
  logicPopupReturnFocus = logicHotspot;
  popupPinned = !popupPinned;
  dismissPopupPointer = false;
  dismissPopupFocus = false;
  updateLogicPopupState();
});

logicPopupClose.addEventListener("click", () => {
  popupPinned = false;
  dismissPopupPointer = popupPointerInside;
  dismissPopupFocus = popupFocusInside;
  updateLogicPopupState();
  logicPopupReturnFocus.focus({ preventScroll: true });
});

logicArea.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !logicArea.classList.contains("is-popup-open")) {
    return;
  }
  event.preventDefault();
  popupPinned = false;
  dismissPopupPointer = popupPointerInside;
  dismissPopupFocus = popupFocusInside;
  updateLogicPopupState();
  logicHotspot.focus({ preventScroll: true });
});

document.addEventListener("pointerdown", (event) => {
  if (!logicArea.contains(event.target) && (popupPinned || popupPointerInside)) {
    window.clearTimeout(popupPointerCloseTimer);
    popupPinned = false;
    popupPointerInside = false;
    dismissPopupPointer = false;
    updateLogicPopupState();
  }
});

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
  if (chickenEggArmed) {
    window.clearTimeout(chickenEggTimer);
    chickenEggArmed = false;
    chicken.dispatchEvent(new Event("mafia-open"));
    return;
  }
  chickenEggArmed = true;
  window.clearTimeout(chickenEggTimer);
  chickenEggTimer = window.setTimeout(() => { chickenEggArmed = false; }, 1400);
  if (chickenAnimating) return;
  chickenAnimating = true;
  chicken.classList.add("is-animating", "is-cursor-hidden", "is-egg-revealed");
  chicken.classList.add("is-group");
  chicken.classList.remove("is-returning");
  chicken.setAttribute("aria-pressed", "true");
  chicken.setAttribute("aria-label", "GROUP 35 chicken. Click again quickly to open Mafia Chase.");
  chickenSound.currentTime = 0;
  chickenSound.play().catch(() => {
    chickenStatus.textContent = "Chicken sound unavailable. Add the provided file at images/chicken.mp3.";
  });
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.setTimeout(() => {
    chickenAnimating = false;
    chicken.classList.remove("is-animating");
  }, reducedMotion ? 0 : CHICKEN_CLICK_ANIMATION_MS);
});
