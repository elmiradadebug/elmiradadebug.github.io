const SKILL_AREAS = [
  {
    id: "mathematics",
    label: "MATHEMATICS",
    page: "left",
    x: 24,
    y: 24,
    mobile: { x: 33, y: 26 },
    panelSide: "left",
    skills: ["Analytical Thinking", "Logical Reasoning", "Problem-Solving"],
  },
  {
    id: "technology",
    label: "TECHNOLOGY",
    page: "left",
    x: 75,
    y: 22,
    mobile: { x: 69, y: 38 },
    panelSide: "right",
    skills: ["Python", "JavaScript", "HTML & CSS", "Web Development", "GitHub & VS Code"],
  },
  {
    id: "english",
    label: "ENGLISH",
    page: "left",
    x: 40,
    y: 78,
    mobile: { x: 38, y: 57.5 },
    panelSide: "center",
    skills: [
      "English Communication",
      "Speaking Practice",
      "Pronunciation",
      "Vocabulary Development",
    ],
  },
  {
    id: "teaching",
    label: "TEACHING",
    page: "right",
    x: 23,
    y: 78,
    mobile: { x: 23, y: 55 },
    panelSide: "left",
    skills: [
      "English Speaking Coach",
      "Explaining Complex Topics",
      "Creating Learning Activities",
      "Helping Learners Build Speaking Confidence",
    ],
  },
  {
    id: "communication",
    label: "COMMUNICATION",
    page: "right",
    x: 68,
    y: 22,
    mobile: { x: 59, y: 26 },
    panelSide: "right",
    skills: ["Public Speaking", "Presentation Skills", "Academic Writing"],
  },
  {
    id: "creativity",
    label: "CREATIVITY",
    page: "right",
    x: 65,
    y: 78,
    mobile: { x: 73.5, y: 57.5 },
    panelSide: "right",
    skills: ["Creative Thinking", "Storytelling", "Visual Design", "Content Creation"],
  },
];

const skillMaps = [...document.querySelectorAll(".skill-map[data-skill-page]")];
const allSkillNodes = [];
const mobileLayoutQuery = window.matchMedia("(max-width: 900px)");
const mobileSkillBackdrop = document.createElement("button");
let activeSkillEntry = null;
let previousMobileLayout = mobileLayoutQuery.matches;

mobileSkillBackdrop.className = "skill-map__backdrop";
mobileSkillBackdrop.type = "button";
mobileSkillBackdrop.setAttribute("aria-label", "Close skill details");
mobileSkillBackdrop.hidden = true;
document.body.append(mobileSkillBackdrop);

const DESKTOP_THREADS = {
  left: [
    "M24 24 C40 12 60 11 75 22",
    "M75 22 C77 43 57 66 40 78",
    "M40 78 C18 69 11 45 24 24",
    "M75 22 C88 28 95 43 100 52",
    "M40 78 C66 82 88 68 100 52",
  ],
  right: [
    "M0 52 C7 60 15 73 23 78",
    "M23 78 C42 72 54 39 68 22",
    "M68 22 C88 31 91 59 65 78",
    "M65 78 C43 79 28 80 23 78",
    "M0 52 C24 44 47 62 65 78",
  ],
};
const MOBILE_THREADS = {
  left: [
    "M33 26 C44 21 57 29 69 38",
    "M69 38 C62 46 51 55 38 57.5",
    "M38 57.5 C22 55 19 39 33 26",
    "M69 38 C84 44 94 49 100 52",
    "M38 57.5 C63 60 84 54 100 52",
  ],
  right: [
    "M0 52 C7 53 15 54 23 55",
    "M23 55 C37 42 48 24 59 26",
    "M59 26 C77 30 88 53 73.5 57.5",
    "M73.5 57.5 C52 63 35 59 23 55",
    "M0 52 C24 44 50 54 73.5 57.5",
  ],
};

function stopPageTurn(event) {
  event.stopPropagation();
}

function closeSkillPanels(focusTrigger) {
  for (const entry of allSkillNodes) {
    entry.node.classList.remove("is-open");
    entry.trigger.setAttribute("aria-expanded", "false");
    entry.panel.hidden = true;
    if (entry.panel.dataset.mobilePortal === "true") {
      delete entry.panel.dataset.mobilePortal;
      entry.panel.classList.remove("is-mobile-open");
      entry.panel.removeAttribute("aria-modal");
      entry.panel.setAttribute("role", "region");
      entry.panel.style.left = "";
      entry.panel.style.top = "";
      entry.map.append(entry.panel);
    }
  }
  skillMaps.forEach((skillMap) => skillMap.classList.remove("has-open-panel"));
  mobileSkillBackdrop.hidden = true;
  activeSkillEntry = null;
  focusTrigger?.focus();
}

function positionSkillPanel(entry) {
  const mapBounds = entry.map.getBoundingClientRect();
  if (!mapBounds.width || !mapBounds.height) {
    return;
  }

  const nodeBounds = entry.node.getBoundingClientRect();
  const panelWidth = entry.panel.offsetWidth;
  const panelHeight = entry.panel.offsetHeight;
  const nodeLeft = nodeBounds.left - mapBounds.left;
  const nodeRight = nodeBounds.right - mapBounds.left;
  let left = nodeLeft;

  if (entry.area.panelSide === "right") {
    left = nodeRight - panelWidth;
  } else if (entry.area.panelSide === "center") {
    left = (nodeLeft + nodeRight - panelWidth) / 2;
  }

  left = Math.max(0, Math.min(left, mapBounds.width - panelWidth));
  const nodeTop = nodeBounds.top - mapBounds.top;
  const nodeY = Number.parseFloat(entry.node.style.getPropertyValue("--node-y"));
  const preferredTop = nodeY >= 50
    ? nodeTop - panelHeight - 8
    : nodeBounds.bottom - mapBounds.top + 8;
  const top = Math.max(0, Math.min(preferredTop, mapBounds.height - panelHeight));

  entry.panel.style.left = `${left}px`;
  entry.panel.style.top = `${top}px`;
}

function applySkillLayout() {
  const isCompact = window.matchMedia("(max-width: 600px)").matches;
  for (const entry of allSkillNodes) {
    const position = isCompact ? entry.area.mobile : entry.area;
    entry.node.style.setProperty("--node-x", `${position.x}%`);
    entry.node.style.setProperty("--node-y", `${position.y}%`);
  }

  for (const map of skillMaps) {
    const paths = map.querySelectorAll(".skill-map__thread");
    const pathData = isCompact
      ? MOBILE_THREADS[map.dataset.skillPage]
      : DESKTOP_THREADS[map.dataset.skillPage];
    paths.forEach((path, index) => {
      path.setAttribute("d", pathData[index]);
    });
  }
}

for (const area of SKILL_AREAS) {
  const map = skillMaps.find((candidate) => candidate.dataset.skillPage === area.page);
  if (!map) {
    throw new Error(`Missing Skill Constellation page: ${area.page}`);
  }

  const nodes = map.querySelector(".skill-map__nodes");
  if (!nodes) {
    throw new Error(`Missing star-node container for ${area.page} page`);
  }

  const node = document.createElement("div");
  node.className = "skill-map__node";
  node.dataset.skillArea = area.id;
  node.style.setProperty("--node-x", `${area.x}%`);
  node.style.setProperty("--node-y", `${area.y}%`);

  const trigger = document.createElement("button");
  trigger.className = "skill-map__trigger";
  trigger.type = "button";
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-controls", `skills-${area.id}`);

  const star = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  star.setAttribute("viewBox", "0 0 36 36");
  star.setAttribute("aria-hidden", "true");
  const starShape = document.createElementNS("http://www.w3.org/2000/svg", "path");
  starShape.setAttribute(
    "d",
    "M18 1.8 22.4 12.7 34.2 13.6 25.2 21.3 28.1 33 18 26.8 7.9 33 10.8 21.3 1.8 13.6 13.6 12.7Z",
  );
  star.append(starShape);

  const label = document.createElement("span");
  label.textContent = area.label;
  trigger.append(star, label);

  const panel = document.createElement("div");
  panel.className = "skill-map__panel";
  panel.id = `skills-${area.id}`;
  panel.setAttribute("role", "region");
  panel.setAttribute("aria-label", `${area.label} skills`);
  panel.hidden = true;

  const heading = document.createElement("h2");
  heading.className = "skill-map__panel-heading";
  heading.textContent = area.label[0] + area.label.slice(1).toLowerCase();

  const closeButton = document.createElement("button");
  closeButton.className = "skill-map__panel-close";
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", `Close ${heading.textContent} skills`);
  closeButton.textContent = "×";

  const panelHeader = document.createElement("div");
  panelHeader.className = "skill-map__panel-header";
  panelHeader.append(heading, closeButton);

  const list = document.createElement("ul");
  for (const skill of area.skills) {
    const item = document.createElement("li");
    item.textContent = skill;
    list.append(item);
  }
  panel.append(panelHeader, list);
  node.append(trigger);
  nodes.append(node);
  map.append(panel);
  const entry = { area, map, node, trigger, panel };
  allSkillNodes.push(entry);

  trigger.addEventListener("pointerdown", stopPageTurn);
  trigger.addEventListener("mousedown", stopPageTurn);
  trigger.addEventListener("touchstart", stopPageTurn, { passive: true });
  panel.addEventListener("pointerdown", stopPageTurn);
  panel.addEventListener("mousedown", stopPageTurn);
  panel.addEventListener("touchstart", stopPageTurn, { passive: true });
  panel.addEventListener("click", stopPageTurn);
  closeButton.addEventListener("pointerdown", stopPageTurn);
  closeButton.addEventListener("mousedown", stopPageTurn);
  closeButton.addEventListener("touchstart", stopPageTurn, { passive: true });

  trigger.addEventListener("click", (event) => {
    event.stopPropagation();
    const shouldOpen = trigger.getAttribute("aria-expanded") !== "true";

    closeSkillPanels();

    if (shouldOpen) {
      node.classList.add("is-open");
      trigger.setAttribute("aria-expanded", "true");
      panel.hidden = false;
      skillMaps.forEach((skillMap) => skillMap.classList.add("has-open-panel"));
      if (mobileLayoutQuery.matches) {
        activeSkillEntry = entry;
        panel.classList.add("is-mobile-open");
        panel.dataset.mobilePortal = "true";
        panel.setAttribute("role", "dialog");
        panel.setAttribute("aria-modal", "true");
        panel.style.left = "";
        panel.style.top = "";
        mobileSkillBackdrop.hidden = false;
        document.body.append(panel);
        closeButton.focus();
      } else {
        positionSkillPanel(entry);
      }
    }
  });

  closeButton.addEventListener("click", (event) => {
    event.stopPropagation();
    closeSkillPanels(trigger);
  });

  trigger.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || panel.hidden) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    closeSkillPanels(trigger);
  });
}

mobileSkillBackdrop.addEventListener("pointerdown", stopPageTurn);
mobileSkillBackdrop.addEventListener("click", () => {
  closeSkillPanels(activeSkillEntry?.trigger);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && activeSkillEntry) {
    event.preventDefault();
    closeSkillPanels(activeSkillEntry.trigger);
  }
});

applySkillLayout();

window.addEventListener("resize", () => {
  const isMobileLayout = mobileLayoutQuery.matches;
  if (isMobileLayout !== previousMobileLayout) {
    closeSkillPanels();
    previousMobileLayout = isMobileLayout;
  }

  applySkillLayout();
  for (const entry of allSkillNodes) {
    if (!entry.panel.hidden && !entry.panel.classList.contains("is-mobile-open")) {
      positionSkillPanel(entry);
    }
  }
});
