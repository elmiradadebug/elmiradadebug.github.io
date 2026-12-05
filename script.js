const intro = document.querySelector("#intro");
const introBackdrop = document.querySelector("#intro-backdrop");
const character = document.querySelector("#character");
const worldHint = document.querySelector("#world-hint");
const fallingPose = document.querySelector(".character__falling");
const gameIdlePose = document.querySelector(".character__game-idle");
const gameWalkPoses = [
  document.querySelector(".character__game-walk--1"),
  document.querySelector(".character__game-walk--2"),
];
const library = document.querySelector("#library");
const world = document.querySelector("#world");
const experience = document.querySelector(".experience");
const navigationOverlay = document.querySelector("#navigation-overlay");
const teleportPoses = [
  document.querySelector(".character__teleport--1"),
  document.querySelector(".character__teleport--2"),
];
const openingMask = document.querySelector("#opening-mask");
const openingShadow = document.querySelector("#opening-shadow");
const openingEdge = document.querySelector("#opening-edge");
const instruction = document.querySelector("#instruction");
const progress = document.querySelector("#progress");
const status = document.querySelector("#status");

// Full-scene art and the scale used to make the home world freely explorable.
const NAVIGATION_IMAGE = "images/Main%20page%20of%20the%20website.jpeg";
const LIBRARY_IMAGE = "images/library%20image.jpeg";
const WORLD_SCALE = 1.05;
// Keep the fall easing and keyframes; the previous duration was 4.5 seconds.
const FALL_DURATION_MS = 2700;
// Walking speed in scene coordinates, including diagonal movement.
const WALK_SPEED = 300;
const JOURNEY_EASE_DISTANCE = 120;
const MIN_APPROACH_SPEED = 75;
// Time between walk frames; frame selection is still based on distance.
const WALK_FRAME_DURATION_MS = 150;
// The library landing and homepage artwork form one continuous horizontal world.
const SCENES = [
  { background: LIBRARY_IMAGE, length: 1 },
  { background: NAVIGATION_IMAGE, length: 1 },
];
const MAIN_PAGE_SCENE_INDEX = 1;
// Start the reveal after 340ms, about 45% sooner than the former 620ms delay.
const FINAL_HIT_REVEAL_DELAY_MS = 340;
// Halve the pauses between landing poses without changing the pose artwork.
const POSE_SEQUENCE_SPEED = 2;
const FINAL_POSE_PAUSE_MS = 150;
// Character stop positions inside the three visible illustrated doorways.
const PAGE_DESTINATIONS = {
  about: { x: 0.29, y: 0.77 },
  projects: { x: 0.5, y: 0.77 },
  flashbacks: { x: 0.72, y: 0.77 },
};
// Fade timing for the two uploaded teleport poses.
const TELEPORT_POSE_DELAY_MS = 560;
const TELEPORT_TOTAL_MS = 1650;
// Shared source rectangles for the two walking poses on the supplied sheet.
const WALK_FRAME_CROPS = [
  { x: 150, y: 0, width: 560, height: 900 },
  { x: 860, y: 0, width: 560, height: 900 },
];
// Interior white gaps between the legs in the corresponding source crops.
const WALK_INTERLEG_SEEDS = [
  { x: 255, y: 760 },
  { x: 292, y: 771 },
];
const WALK_SPRITE_WIDTH = 680;
const WALK_SPRITE_HEIGHT = 700;
const MAX_SPRITE_WIDTH = 590;
const MAX_SPRITE_HEIGHT = 680;
const IDLE_SWAY_DISTANCE = 3;
const FOREGROUND_PARALLAX_FACTOR = 0.56;

const totalTears = 5;
const openingCenter = { x: 300, y: 350 };
const openingSizes = [
  { x: 5, y: 18 },
  { x: 34, y: 54 },
  { x: 70, y: 98 },
  { x: 111, y: 143 },
  { x: 149, y: 181 },
];
let tearCount = 0;
let isFalling = false;
let animationFrame = 0;
let openingProgress = 0;
let poseSprites;
let movementAssets;
let sceneLayers = [];
let worldX = 0;
let worldY = 0;
let cameraX = 0;
let cameraY = 0;
let worldWidth = 0;
let worldHeight = 0;
let walkedDistance = 0;
let movementFrame = 0;
let previousFrameTime = 0;
let isGameReady = false;
let isWalking = false;
let travelTarget = null;
let pendingPageUrl = "";
let isTeleporting = false;
let activePointerId = null;
let isTouchWalking = false;
let spaceHeld = false;
let pointerTarget = null;
const pressedDirections = new Set();
let previousWalkFrame = -1;

function makeOpeningPath(progressValue) {
  if (progressValue <= 0) {
    return "";
  }

  const scaledStep = progressValue * (openingSizes.length - 1);
  const lowerIndex = Math.floor(scaledStep);
  const upperIndex = Math.min(lowerIndex + 1, openingSizes.length - 1);
  const fraction = scaledStep - lowerIndex;
  const start = openingSizes[lowerIndex];
  const end = openingSizes[upperIndex];
  const radiusX = start.x + (end.x - start.x) * fraction;
  const radiusY = start.y + (end.y - start.y) * fraction;
  const pointCount = 42;
  const points = [];

  for (let index = 0; index < pointCount; index += 1) {
    const angle = (index / pointCount) * Math.PI * 2;
    const grain =
      Math.sin(index * 2.31 + 1.4) * 2.1 +
      Math.sin(index * 4.77) * 1.15 +
      Math.cos(index * 1.37 + 0.8) * 1.5;
    const x = openingCenter.x + Math.cos(angle) * (radiusX + grain);
    const y =
      openingCenter.y +
      Math.sin(angle) * (radiusY + grain * 0.78);
    points.push(`${x.toFixed(2)} ${y.toFixed(2)}`);
  }

  return `M${points.join(" L")} Z`;
}

function renderOpening(progressValue) {
  const path = makeOpeningPath(progressValue);
  openingMask.setAttribute("d", path);
  openingShadow.setAttribute("d", path);
  openingEdge.setAttribute("d", path);
}

function animateOpening(target) {
  if (animationFrame) {
    cancelAnimationFrame(animationFrame);
  }

  const start = openingProgress;
  const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 1
    : 560;
  const startTime = performance.now();

  function frame(now) {
    const elapsed = Math.min((now - startTime) / duration, 1);
    const eased = 1 - (1 - elapsed) ** 3;
    openingProgress = start + (target - start) * eased;
    renderOpening(openingProgress);

    if (elapsed < 1) {
      animationFrame = requestAnimationFrame(frame);
    } else {
      animationFrame = 0;
    }
  }

  animationFrame = requestAnimationFrame(frame);
}

function revealLibrary() {
  library.classList.add("is-visible");
  library.setAttribute("aria-hidden", "false");
  introBackdrop.classList.add("is-revealing");
  intro.classList.add("is-transitioning");
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image), { once: true });
    image.addEventListener(
      "error",
      () => reject(new Error(`Unable to load character pose: ${source}`)),
      { once: true },
    );
    image.src = source;
  });
}

function removeWhiteBackdrop(context, width, height) {
  const image = context.getImageData(0, 0, width, height);
  const { data } = image;
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  function isBackdrop(pixel) {
    const red = data[pixel * 4];
    const green = data[pixel * 4 + 1];
    const blue = data[pixel * 4 + 2];
    return (
      Math.min(red, green, blue) > 226 &&
      Math.max(red, green, blue) - Math.min(red, green, blue) < 38
    );
  }

  function addBackdropPixel(x, y) {
    const pixel = y * width + x;
    if (data[pixel * 4 + 3] && isBackdrop(pixel)) {
      data[pixel * 4 + 3] = 0;
      queue[tail] = pixel;
      tail += 1;
    }
  }

  for (let x = 0; x < width; x += 1) {
    addBackdropPixel(x, 0);
    addBackdropPixel(x, height - 1);
  }
  for (let y = 1; y < height - 1; y += 1) {
    addBackdropPixel(0, y);
    addBackdropPixel(width - 1, y);
  }

  while (head < tail) {
    const pixel = queue[head];
    head += 1;
    const x = pixel % width;
    const y = Math.floor(pixel / width);

    if (x > 0) addBackdropPixel(x - 1, y);
    if (x < width - 1) addBackdropPixel(x + 1, y);
    if (y > 0) addBackdropPixel(x, y - 1);
    if (y < height - 1) addBackdropPixel(x, y + 1);
  }

  context.putImageData(image, 0, 0);
}

function removeEnclosedBackdrop(context, width, height, seed) {
  const image = context.getImageData(0, 0, width, height);
  const { data } = image;
  const queue = new Int32Array(width * height);
  const seedPixel = seed.y * width + seed.x;
  let head = 0;
  let tail = 0;

  function isNearWhite(pixel) {
    const red = data[pixel * 4];
    const green = data[pixel * 4 + 1];
    const blue = data[pixel * 4 + 2];
    return (
      Math.min(red, green, blue) > 218 &&
      Math.max(red, green, blue) - Math.min(red, green, blue) < 38
    );
  }

  function addPixel(pixel) {
    if (data[pixel * 4 + 3] && isNearWhite(pixel)) {
      data[pixel * 4 + 3] = 0;
      queue[tail] = pixel;
      tail += 1;
    }
  }

  addPixel(seedPixel);
  while (head < tail) {
    const pixel = queue[head];
    head += 1;
    const x = pixel % width;
    const y = Math.floor(pixel / width);

    if (x > 0) addPixel(pixel - 1);
    if (x < width - 1) addPixel(pixel + 1);
    if (y > 0) addPixel(pixel - width);
    if (y < height - 1) addPixel(pixel + width);
  }

  context.putImageData(image, 0, 0);
}

function removeDetachedMarks(context, width, height) {
  const image = context.getImageData(0, 0, width, height);
  const { data } = image;
  const pixelCount = width * height;
  const visited = new Uint8Array(pixelCount);
  const queue = new Int32Array(pixelCount);
  const componentPixels = new Int32Array(pixelCount);
  const components = [];
  let storedPixels = 0;
  let largestComponent = null;

  for (let seed = 0; seed < pixelCount; seed += 1) {
    if (visited[seed] || data[seed * 4 + 3] === 0) {
      continue;
    }

    let head = 0;
    let tail = 0;
    const start = storedPixels;
    queue[tail] = seed;
    tail += 1;
    visited[seed] = 1;

    while (head < tail) {
      const pixel = queue[head];
      head += 1;
      componentPixels[storedPixels] = pixel;
      storedPixels += 1;
      const x = pixel % width;
      const y = Math.floor(pixel / width);

      for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
        for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
          if (offsetX === 0 && offsetY === 0) {
            continue;
          }

          const nextX = x + offsetX;
          const nextY = y + offsetY;
          if (
            nextX < 0 ||
            nextX >= width ||
            nextY < 0 ||
            nextY >= height
          ) {
            continue;
          }

          const nextPixel = nextY * width + nextX;
          if (!visited[nextPixel] && data[nextPixel * 4 + 3] > 0) {
            visited[nextPixel] = 1;
            queue[tail] = nextPixel;
            tail += 1;
          }
        }
      }
    }

    const component = { start, length: storedPixels - start };
    components.push(component);
    if (!largestComponent || component.length > largestComponent.length) {
      largestComponent = component;
    }
  }

  if (!largestComponent) {
    return;
  }

  const distance = new Uint8Array(pixelCount);
  distance.fill(255);
  let head = 0;
  let tail = 0;

  for (
    let index = largestComponent.start;
    index < largestComponent.start + largestComponent.length;
    index += 1
  ) {
    const pixel = componentPixels[index];
    distance[pixel] = 0;
    queue[tail] = pixel;
    tail += 1;
  }

  while (head < tail) {
    const pixel = queue[head];
    head += 1;
    const nextDistance = distance[pixel] + 1;
    if (nextDistance > 14) {
      continue;
    }
    const x = pixel % width;
    const y = Math.floor(pixel / width);

    for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
      for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
        const nextX = x + offsetX;
        const nextY = y + offsetY;
        if (
          nextX < 0 ||
          nextX >= width ||
          nextY < 0 ||
          nextY >= height
        ) {
          continue;
        }

        const nextPixel = nextY * width + nextX;
        if (distance[nextPixel] === 255) {
          distance[nextPixel] = nextDistance;
          queue[tail] = nextPixel;
          tail += 1;
        }
      }
    }
  }

  for (const component of components) {
    if (
      component === largestComponent ||
      component.length >= largestComponent.length * 0.035
    ) {
      continue;
    }

    let closeToCharacter = false;
    for (
      let index = component.start;
      index < component.start + component.length;
      index += 1
    ) {
      if (distance[componentPixels[index]] <= 14) {
        closeToCharacter = true;
        break;
      }
    }

    if (!closeToCharacter) {
      for (
        let index = component.start;
        index < component.start + component.length;
        index += 1
      ) {
        data[componentPixels[index] * 4 + 3] = 0;
      }
    }
  }

  context.putImageData(image, 0, 0);
}

function createPoseSprite(image, crop, enclosedBackdropSeed = null) {
  const width = 680;
  const height = 700;
  const cutout = document.createElement("canvas");
  cutout.width = crop.width;
  cutout.height = crop.height;
  const cutoutContext = cutout.getContext("2d", { willReadFrequently: true });
  if (!cutoutContext) {
    throw new Error("Unable to prepare the character pose sprites.");
  }
  cutoutContext.drawImage(
    image,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    0,
    0,
    crop.width,
    crop.height,
  );
  removeWhiteBackdrop(cutoutContext, crop.width, crop.height);
  if (enclosedBackdropSeed) {
    removeEnclosedBackdrop(
      cutoutContext,
      crop.width,
      crop.height,
      enclosedBackdropSeed,
    );
  }
  removeDetachedMarks(cutoutContext, crop.width, crop.height);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Unable to prepare the character pose sprites.");
  }

  const scale = Math.min(650 / crop.height, 650 / crop.width);
  const drawWidth = crop.width * scale;
  const drawHeight = crop.height * scale;
  context.drawImage(
    cutout,
    (width - drawWidth) / 2,
    height - drawHeight - 12,
    drawWidth,
    drawHeight,
  );

  return canvas.toDataURL("image/png");
}

async function preparePoseSprites() {
  if (!poseSprites) {
    poseSprites = Promise.all([
      loadImage("images/falling-pose.png"),
      loadImage("images/image%20after%20fall.jpeg"),
    ]).then(([fallingImage, seatedImage]) => ({
      falling: fallingImage.src,
      seated: [
        { x: 16, y: 12, width: 520, height: 490 },
        { x: 520, y: 18, width: 520, height: 495 },
        { x: 1068, y: 12, width: 462, height: 500 },
        { x: 246, y: 500, width: 470, height: 518 },
        { x: 774, y: 500, width: 530, height: 518 },
      ].map((crop) => createPoseSprite(seatedImage, crop)),
    }));
  }

  const sprites = await poseSprites;
  fallingPose.src = sprites.falling;
  character.querySelectorAll(".character__seated").forEach((pose, index) => {
    pose.src = sprites.seated[index];
  });
}

function createIdleSprite(image) {
  const sourceCanvas = document.createElement("canvas");
  sourceCanvas.width = image.naturalWidth;
  sourceCanvas.height = image.naturalHeight;
  const sourceContext = sourceCanvas.getContext("2d", {
    willReadFrequently: true,
  });
  if (!sourceContext) {
    throw new Error("Unable to prepare the idle character sprite.");
  }
  sourceContext.drawImage(image, 0, 0);

  const pixels = sourceContext.getImageData(
    0,
    0,
    image.naturalWidth,
    image.naturalHeight,
  ).data;
  let left = image.naturalWidth;
  let top = image.naturalHeight;
  let right = 0;
  let bottom = 0;
  for (let y = 0; y < image.naturalHeight; y += 1) {
    for (let x = 0; x < image.naturalWidth; x += 1) {
      if (pixels[(y * image.naturalWidth + x) * 4 + 3] < 16) {
        continue;
      }
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }

  if (right <= left || bottom <= top) {
    throw new Error("The idle character image has no visible pixels.");
  }

  const width = right - left + 1;
  const height = bottom - top + 1;
  const sprite = document.createElement("canvas");
  sprite.width = WALK_SPRITE_WIDTH;
  sprite.height = WALK_SPRITE_HEIGHT;
  const context = sprite.getContext("2d");
  if (!context) {
    throw new Error("Unable to prepare the idle character sprite.");
  }

  const scale = Math.min(MAX_SPRITE_WIDTH / width, MAX_SPRITE_HEIGHT / height);
  const drawWidth = width * scale;
  const drawHeight = height * scale;
  context.drawImage(
    image,
    left,
    top,
    width,
    height,
    (WALK_SPRITE_WIDTH - drawWidth) / 2,
    WALK_SPRITE_HEIGHT - drawHeight,
    drawWidth,
    drawHeight,
  );
  return sprite.toDataURL("image/png");
}

function prepareWorldLayers(sceneImages) {
  const layers = [];

  for (const [index, scene] of SCENES.entries()) {
    const sceneElement = document.createElement("div");
    sceneElement.className = "world__scene";
    sceneElement.setAttribute("aria-hidden", "true");
    sceneElement.style.backgroundImage = `url("${scene.background}")`;
    world.append(sceneElement);

    const foregroundElement = scene.foreground
      ? document.createElement("div")
      : null;
    if (foregroundElement) {
      foregroundElement.className = "world__scene world__foreground";
      foregroundElement.setAttribute("aria-hidden", "true");
      foregroundElement.style.backgroundImage = `url("${scene.foreground}")`;
      world.append(foregroundElement);
    }

    layers.push({
      index,
      start: 0,
      length: 0,
      aspectRatio:
        sceneImages[index].background.naturalWidth /
        sceneImages[index].background.naturalHeight,
      image: sceneImages[index].background,
      foregroundImage: sceneImages[index].foreground,
      element: sceneElement,
      foregroundElement,
    });
  }

  sceneLayers = layers;
  resizeWorldLayers();
}

function resizeWorldLayers() {
  if (!sceneLayers.length) {
    return;
  }

  const previousWidth = worldWidth;
  const previousHeight = worldHeight;
  worldHeight =
    Math.max(
      window.innerHeight,
      window.innerWidth / sceneLayers[0].aspectRatio,
    ) * WORLD_SCALE;
  worldWidth = 0;
  for (const layer of sceneLayers) {
    layer.start = worldWidth;
    layer.length = worldHeight * layer.aspectRatio;
    worldWidth += layer.length;
  }

  if (previousWidth && previousHeight) {
    worldX = (worldX / previousWidth) * worldWidth;
    worldY = (worldY / previousHeight) * worldHeight;
  } else {
    worldX = worldWidth * 0.5;
    worldY = worldHeight * 0.78;
  }

  for (const layer of sceneLayers) {
    layer.element.style.height = `${worldHeight}px`;
    layer.element.style.width = `${layer.length}px`;
    layer.element.style.backgroundSize = `${layer.length}px ${worldHeight}px`;

    if (layer.foregroundElement && layer.foregroundImage) {
      layer.foregroundElement.style.left = `${layer.start}px`;
      layer.foregroundElement.style.width = `${layer.length}px`;
      layer.foregroundElement.style.height = `${worldHeight}px`;
      layer.foregroundElement.style.backgroundSize = `${layer.length}px ${worldHeight}px`;
    }
  }

  const mainPageLayer = sceneLayers[MAIN_PAGE_SCENE_INDEX];
  navigationOverlay.style.setProperty("--world-width", `${mainPageLayer.length}px`);
  navigationOverlay.style.setProperty("--world-height", `${worldHeight}px`);
  updateWorldLayers();
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function updateWorldLayers() {
  world.dataset.worldX = worldX.toFixed(1);
  world.dataset.worldY = worldY.toFixed(1);
  cameraX = clamp(worldX - window.innerWidth / 2, 0, worldWidth - window.innerWidth);
  cameraY = clamp(worldY - window.innerHeight / 2, 0, worldHeight - window.innerHeight);

  for (const layer of sceneLayers) {
    layer.element.style.opacity = "1";
    layer.element.style.left = `${layer.start}px`;
    layer.element.style.transform = `translate3d(${-cameraX}px, ${-cameraY}px, 0)`;

    if (layer.foregroundElement) {
      layer.foregroundElement.style.opacity = "1";
      layer.foregroundElement.style.transform = `translate3d(${
        -cameraX * FOREGROUND_PARALLAX_FACTOR
      }px, ${-cameraY * FOREGROUND_PARALLAX_FACTOR}px, 0)`;
    }
  }

  if (navigationOverlay.classList.contains("is-play-world")) {
    const mainPageLayer = sceneLayers[MAIN_PAGE_SCENE_INDEX];
    if (window.matchMedia("(max-width: 600px)").matches) {
      navigationOverlay.style.width = `${window.innerWidth}px`;
      navigationOverlay.style.height = `${window.innerHeight}px`;
      navigationOverlay.style.left = "0px";
      navigationOverlay.style.transform = "none";
    } else {
      navigationOverlay.style.width = `${mainPageLayer.length}px`;
      navigationOverlay.style.height = `${worldHeight}px`;
      navigationOverlay.style.left = `${mainPageLayer.start}px`;
      navigationOverlay.style.transform = `translate3d(${-cameraX}px, ${-cameraY}px, 0)`;
    }
  }

  character.style.left = `${worldX - cameraX}px`;
  character.style.top = `${worldY - cameraY}px`;
  const heroHeight = character.classList.contains("is-game-ready")
    ? character.offsetHeight
    : 0;
  worldHint.style.left = `${worldX - cameraX}px`;
  worldHint.style.top = `${worldY - cameraY - heroHeight - 16}px`;
  experience.style.setProperty(
    "--hero-x",
    `${worldX - cameraX}px`,
  );
  experience.style.setProperty(
    "--hero-y",
    `${worldY - cameraY}px`,
  );
}

async function prepareMovementAssets() {
  if (!movementAssets) {
    movementAssets = Promise.all([
      loadImage("images/character.png"),
      loadImage("images/walking%201%20and%202.jpeg"),
      loadImage("images/disappearing%20image%201.jpeg"),
      loadImage("images/disappearing%20image%202.jpeg"),
      ...SCENES.flatMap((scene) => [
        loadImage(scene.background),
        ...(scene.foreground ? [loadImage(scene.foreground)] : []),
      ]),
    ]).then(([idleImage, walkSheet, teleportImage1, teleportImage2, ...sceneImages]) => {
      const walkFrames = WALK_FRAME_CROPS.map((crop, index) =>
        createPoseSprite(walkSheet, crop, WALK_INTERLEG_SEEDS[index]),
      );
      const teleportFrames = [teleportImage1, teleportImage2].map((image) =>
        createPoseSprite(image, {
          x: 0,
          y: 0,
          width: image.naturalWidth,
          height: image.naturalHeight,
        }),
      );
      const backgroundImages = [];
      let nextImage = 0;
      for (const scene of SCENES) {
        const background = sceneImages[nextImage];
        nextImage += 1;
        const foreground = scene.foreground ? sceneImages[nextImage++] : null;
        backgroundImages.push({ background, foreground });
      }

      return {
        idle: createIdleSprite(idleImage),
        walkFrames,
        teleportFrames,
        backgroundImages,
      };
    });
  }

  const assets = await movementAssets;
  gameIdlePose.src = assets.idle;
  gameWalkPoses.forEach((pose, index) => {
    pose.src = assets.walkFrames[index];
  });
  teleportPoses.forEach((pose, index) => {
    pose.src = assets.teleportFrames[index];
  });
  prepareWorldLayers(assets.backgroundImages);
  return assets;
}

async function enterGameMode(restoreState = null) {
  if (isGameReady) {
    return;
  }

  try {
    await prepareMovementAssets();
  } catch (error) {
    status.textContent = "The movement sprites could not be prepared.";
    console.error(error);
    return;
  }

  isGameReady = true;
  experience.classList.add("is-game-ready");
  gameIdlePose.style.setProperty("--idle-sway", `${IDLE_SWAY_DISTANCE}px`);
  character.classList.remove("is-seated", "is-settling");
  character.classList.add("is-game-ready");
  library.classList.add("is-playing");
  world.style.opacity = "1";
  world.setAttribute("aria-hidden", "false");
  navigationOverlay.classList.add("is-play-world");
  navigationOverlay.setAttribute("aria-hidden", "false");
  worldX = restoreState
    ? restoreState.x * worldWidth
    : sceneLayers[0].length * 0.5;
  worldY = restoreState ? restoreState.y * worldHeight : worldHeight * 0.8;
  if (restoreState) {
    character.classList.add("is-visible", "is-restored");
    character.classList.toggle("is-facing-left", restoreState.facingLeft);
    character.dataset.walkFrame = String(restoreState.walkFrame);
    walkedDistance = restoreState.walkedDistance;
    previousWalkFrame = restoreState.walkFrame;
    pressedDirections.clear();
    restoreState.pressedDirections.forEach((direction) => {
      pressedDirections.add(direction);
    });
    spaceHeld = restoreState.spaceHeld;
    isTouchWalking = restoreState.isTouchWalking;
    pointerTarget = restoreState.pointerTarget
      ? {
          x: restoreState.pointerTarget.x * worldWidth,
          y: restoreState.pointerTarget.y * worldHeight,
        }
      : null;
  }
  worldHint.classList.toggle(
    "is-visible",
    !restoreState || restoreState.hintVisible,
  );
  worldHint.setAttribute(
    "aria-hidden",
    String(Boolean(restoreState && !restoreState.hintVisible)),
  );
  updateWorldLayers();
  if (restoreState && !restoreState.isWalking) {
    const idleAnimation = gameIdlePose
      .getAnimations()
      .find((animation) => animation.animationName === "character-idle");
    if (idleAnimation) {
      idleAnimation.currentTime = restoreState.idleAnimationTime;
    }
  }
  if (restoreState && restoreState.isWalking) {
    setWalking(true);
  }
  status.textContent =
    "Hold Space or touch and hold to walk right; use WASD or arrow keys to explore.";
}

function setWalking(nextState) {
  if (!isGameReady || isTeleporting || isWalking === nextState) {
    return;
  }

  isWalking = nextState;
  character.classList.toggle("is-game-walking", isWalking);
  if (isWalking) {
    worldHint.classList.remove("is-visible");
    worldHint.setAttribute("aria-hidden", "true");
    previousFrameTime = 0;
    movementFrame = requestAnimationFrame(animateWorld);
  } else {
    cancelAnimationFrame(movementFrame);
    movementFrame = 0;
    previousFrameTime = 0;
    previousWalkFrame = -1;
    character.dataset.walkFrame = "0";
  }
}

function animateWorld(timestamp) {
  if (!isWalking) {
    movementFrame = 0;
    return;
  }

  const elapsed = previousFrameTime
    ? Math.min((timestamp - previousFrameTime) / 1000, 0.05)
    : 0;
  previousFrameTime = timestamp;
  if (elapsed === 0) {
    movementFrame = requestAnimationFrame(animateWorld);
    return;
  }
  let directionX =
    Number(
      pressedDirections.has("right") || spaceHeld || isTouchWalking,
    ) -
    Number(pressedDirections.has("left"));
  let directionY =
    Number(pressedDirections.has("down")) -
    Number(pressedDirections.has("up"));

  const activeTarget = travelTarget || pointerTarget;
  const targetDistance = activeTarget
    ? Math.hypot(activeTarget.x - worldX, activeTarget.y - worldY)
    : 0;
  const movementSpeed = activeTarget
    ? Math.max(
        MIN_APPROACH_SPEED,
        WALK_SPEED * Math.min(targetDistance / JOURNEY_EASE_DISTANCE, 1),
      )
    : WALK_SPEED;
  if (activeTarget) {
    directionX = activeTarget.x - worldX;
    directionY = activeTarget.y - worldY;
    if (targetDistance <= movementSpeed * elapsed + 4) {
      worldX = activeTarget.x;
      worldY = activeTarget.y;
      updateWorldLayers();
      if (travelTarget) {
        beginTeleport();
      } else {
        pointerTarget = null;
        setWalking(false);
      }
      return;
    }
  }

  const directionLength = Math.hypot(directionX, directionY);
  if (directionLength === 0) {
    setWalking(false);
    return;
  }

  directionX /= directionLength;
  directionY /= directionLength;
  const previousX = worldX;
  const previousY = worldY;
  worldX = clamp(
    worldX + directionX * movementSpeed * elapsed,
    30,
    worldWidth - 30,
  );
  worldY = clamp(
    worldY + directionY * movementSpeed * elapsed,
    30,
    worldHeight - 30,
  );
  const distanceMoved = Math.hypot(worldX - previousX, worldY - previousY);
  if (distanceMoved === 0) {
    setWalking(false);
    return;
  }
  walkedDistance += distanceMoved;
  character.classList.toggle("is-facing-left", directionX < 0);

  const distancePerFrame = (WALK_SPEED * WALK_FRAME_DURATION_MS) / 1000;
  const nextWalkFrame =
    Math.floor(walkedDistance / distancePerFrame) % gameWalkPoses.length;
  if (nextWalkFrame !== previousWalkFrame) {
    character.dataset.walkFrame = String(nextWalkFrame);
    previousWalkFrame = nextWalkFrame;
  }
  updateWorldLayers();
  movementFrame = requestAnimationFrame(animateWorld);
}

function beginJourney(link) {
  const page = new URL(link.href).pathname.split("/").pop().replace(".html", "");
  const destination = PAGE_DESTINATIONS[page];
  if (!destination || isTeleporting) {
    return;
  }

  const idleAnimation = gameIdlePose
    .getAnimations()
    .find((animation) => animation.animationName === "character-idle");
  const returnState = {
    x: worldX / worldWidth,
    y: worldY / worldHeight,
    facingLeft: character.classList.contains("is-facing-left"),
    walkFrame: Number(character.dataset.walkFrame || 0),
    hintVisible: worldHint.classList.contains("is-visible"),
    isWalking,
    walkedDistance,
    pressedDirections: [...pressedDirections],
    spaceHeld,
    isTouchWalking,
    pointerTarget: pointerTarget
      ? {
          x: pointerTarget.x / worldWidth,
          y: pointerTarget.y / worldHeight,
        }
      : null,
    idleAnimationTime:
      idleAnimation && Number.isFinite(idleAnimation.currentTime)
        ? idleAnimation.currentTime
        : 0,
  };
  const destinationUrl = new URL(link.href);
  destinationUrl.searchParams.set("libraryReturn", JSON.stringify(returnState));
  setWalking(false);
  pressedDirections.clear();
  pointerTarget = null;
  const mainPageLayer = sceneLayers[MAIN_PAGE_SCENE_INDEX];
  travelTarget = {
    x: mainPageLayer.start + destination.x * mainPageLayer.length,
    y: destination.y * worldHeight,
  };
  pendingPageUrl = destinationUrl.href;
  link.classList.add("is-selected");
  status.textContent = `The explorer is walking to the ${page} doorway.`;
  setWalking(true);
}

function beginTeleport() {
  if (isTeleporting) {
    return;
  }

  setWalking(false);
  isTeleporting = true;
  pressedDirections.clear();
  travelTarget = null;
  pointerTarget = null;
  character.dataset.teleportFrame = "1";
  character.classList.add("is-teleporting");
  experience.classList.add("is-teleporting");
  status.textContent = "The explorer steps into the glowing doorway.";

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const poseDelay = reducedMotion ? 140 : TELEPORT_POSE_DELAY_MS;
  const totalDuration = reducedMotion ? 500 : TELEPORT_TOTAL_MS;
  window.setTimeout(() => {
    character.dataset.teleportFrame = "2";
  }, poseDelay);
  window.setTimeout(() => {
    window.location.assign(pendingPageUrl);
  }, totalDuration);
}

async function letCharacterFall() {
  if (isFalling) {
    return;
  }

  isFalling = true;
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  intro.setAttribute("aria-disabled", "true");
  intro.setAttribute("aria-label", "The explorer is falling into the library.");
  instruction.textContent = "The story begins";
  progress.textContent = "";
  status.textContent = "The explorer slips through the opening.";

  try {
    await preparePoseSprites();
  } catch (error) {
    isFalling = false;
    intro.setAttribute("aria-disabled", "false");
    status.textContent = "The character poses could not be prepared.";
    console.error(error);
    return;
  }

  character.classList.add("is-visible", "is-falling");
  character.style.setProperty("--fall-duration", `${FALL_DURATION_MS}ms`);

  window.setTimeout(
    () => {
      revealLibrary();
    },
    reducedMotion ? 10 : 500,
  );

  window.setTimeout(
    () => {
      intro.classList.add("is-leaving");
      intro.setAttribute("aria-hidden", "true");
    },
    reducedMotion ? 40 : 3300,
  );
}

function tearPaper() {
  if (isFalling || tearCount >= totalTears) {
    return;
  }

  tearCount += 1;
  animateOpening(tearCount / totalTears);
  progress.textContent = `A small tear · ${tearCount} / ${totalTears}`;
  status.textContent = `The paper opens a little more. ${totalTears - tearCount} ${
    totalTears - tearCount === 1 ? "tear" : "tears"
  } remain.`;

  if (tearCount === 1) {
    instruction.textContent = "Again, a little further";
  }

  if (tearCount === totalTears) {
    instruction.textContent = "Something stirs beyond";
    window.setTimeout(() => {
      void letCharacterFall();
    }, FINAL_HIT_REVEAL_DELAY_MS);
  }
}

character.addEventListener("animationend", (event) => {
  if (event.target !== character) {
    return;
  }

  if (event.animationName === "fall-through") {
    character.classList.remove("is-falling");
    character.classList.add("is-seated", "is-settling");
    character.dataset.pose = "1";
    library.classList.add("is-character-ready");
    status.textContent = "The explorer lands, startled and looking around.";
    playSeatedPerformance();
    return;
  }

  if (event.animationName === "landing-recoil") {
    character.classList.remove("is-settling");
  }
});

function playSeatedPerformance() {
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const finalPoseDelay = (reducedMotion ? 3600 : 10500) / POSE_SEQUENCE_SPEED;
  const poses = [
    {
      number: 2,
      delay: (reducedMotion ? 900 : 2500) / POSE_SEQUENCE_SPEED,
    },
    {
      number: 3,
      delay: (reducedMotion ? 1800 : 5100) / POSE_SEQUENCE_SPEED,
    },
    {
      number: 4,
      delay: (reducedMotion ? 2700 : 7800) / POSE_SEQUENCE_SPEED,
    },
    {
      number: 5,
      delay: finalPoseDelay,
    },
  ];

  for (const pose of poses) {
    window.setTimeout(() => {
      character.dataset.pose = String(pose.number);
      status.textContent = `The explorer shifts into seated pose ${pose.number} of 5.`;
    }, pose.delay);
  }

  window.setTimeout(
    () => {
      void enterGameMode();
    },
    finalPoseDelay + FINAL_POSE_PAUSE_MS,
  );
}

navigationOverlay.addEventListener(
  "click",
  (event) => {
    const link = event.target.closest("[data-page-link]");
    if (!link || !navigationOverlay.classList.contains("is-play-world")) {
      return;
    }

    const page = new URL(link.href).pathname.split("/").pop().replace(".html", "");
    if (page === "index") {
      event.preventDefault();
      return;
    }

    if (!PAGE_DESTINATIONS[page]) {
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();
    beginJourney(link);
  },
  true,
);

intro.addEventListener("click", tearPaper);
intro.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    tearPaper();
  }
});

window.addEventListener(
  "keydown",
  (event) => {
    if (!isGameReady || isTeleporting) {
      return;
    }

    if (event.code === "Space") {
      event.preventDefault();
      spaceHeld = true;
      pointerTarget = null;
      setWalking(true);
      return;
    }

    const directions = {
      ArrowLeft: "left",
      KeyA: "left",
      ArrowRight: "right",
      KeyD: "right",
      ArrowUp: "up",
      KeyW: "up",
      ArrowDown: "down",
      KeyS: "down",
    };
    const direction = directions[event.code];
    if (!direction) {
      return;
    }

    event.preventDefault();
    pressedDirections.add(direction);
    pointerTarget = null;
    setWalking(true);
  },
  { passive: false },
);

window.addEventListener("keyup", (event) => {
  if (event.code === "Space") {
    event.preventDefault();
    spaceHeld = false;
    if (
      !pressedDirections.size &&
      !isTouchWalking &&
      !pointerTarget &&
      !travelTarget
    ) {
      setWalking(false);
    }
    return;
  }

  const directions = {
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right",
    ArrowUp: "up",
    KeyW: "up",
    ArrowDown: "down",
    KeyS: "down",
  };
  const direction = directions[event.code];
  if (direction) {
    event.preventDefault();
    pressedDirections.delete(direction);
    if (
      pressedDirections.size === 0 &&
      !spaceHeld &&
      !isTouchWalking &&
      !travelTarget &&
      !pointerTarget
    ) {
      setWalking(false);
    }
  }
});

experience.addEventListener(
  "pointerdown",
  (event) => {
    if (
      !isGameReady ||
      isTeleporting ||
      !event.isPrimary ||
      event.target.closest("[data-page-link]")
    ) {
      return;
    }

    event.preventDefault();
    activePointerId = event.pointerId;
    experience.setPointerCapture(event.pointerId);
    isTouchWalking = event.pointerType === "touch";
    pointerTarget = isTouchWalking
      ? null
      : {
          x: event.clientX + cameraX,
          y: event.clientY + cameraY,
        };
    pressedDirections.clear();
    setWalking(true);
  },
  { passive: false },
);

experience.addEventListener(
  "pointermove",
  (event) => {
    if (event.pointerId !== activePointerId || !pointerTarget) {
      return;
    }

    pointerTarget = {
      x: event.clientX + cameraX,
      y: event.clientY + cameraY,
    };
  },
  { passive: true },
);

function releasePointerWalk(event) {
  if (event.pointerId !== activePointerId) {
    return;
  }

  activePointerId = null;
  if (isTouchWalking) {
    isTouchWalking = false;
    if (!pressedDirections.size && !spaceHeld && !travelTarget) {
      setWalking(false);
    }
  }
}

experience.addEventListener("pointerup", releasePointerWalk);
experience.addEventListener("pointercancel", (event) => {
  if (event.pointerId !== activePointerId) {
    return;
  }
  activePointerId = null;
  isTouchWalking = false;
  pointerTarget = null;
  if (!pressedDirections.size && !spaceHeld && !travelTarget) {
    setWalking(false);
  }
});
experience.addEventListener("lostpointercapture", releasePointerWalk);
window.addEventListener("blur", () => {
  pressedDirections.clear();
  activePointerId = null;
  isTouchWalking = false;
  spaceHeld = false;
  pointerTarget = null;
  if (!travelTarget) {
    setWalking(false);
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    pressedDirections.clear();
    activePointerId = null;
    isTouchWalking = false;
    spaceHeld = false;
    pointerTarget = null;
    if (!travelTarget) {
      setWalking(false);
    }
  }
});
window.addEventListener("resize", resizeWorldLayers);

const libraryImage = document.querySelector(".library__image");

function reportImageError(image, message) {
  image.addEventListener("error", () => {
    status.textContent = message;
  });

  if (image.complete && image.naturalWidth === 0) {
    status.textContent = message;
  }
}

reportImageError(libraryImage, "The library image could not be loaded.");

renderOpening(0);

if (new URLSearchParams(window.location.search).get("view") === "library") {
  intro.classList.add("is-leaving");
  intro.setAttribute("aria-hidden", "true");
  intro.setAttribute("aria-disabled", "true");
  introBackdrop.classList.add("is-revealing");
  library.classList.add("is-visible");
  library.setAttribute("aria-hidden", "false");
  worldHint.setAttribute("aria-hidden", "true");
  document.querySelector(".library__caption").setAttribute("aria-hidden", "true");
  document.querySelector(".game-instructions").setAttribute("aria-hidden", "true");
  world.style.opacity = "1";
  world.style.zIndex = "5";
  world.style.pointerEvents = "auto";
  world.setAttribute("aria-hidden", "false");
  navigationOverlay.classList.add("is-open");
  navigationOverlay.setAttribute("aria-hidden", "false");

  const serializedReturnState = new URLSearchParams(window.location.search).get(
    "libraryReturn",
  );
  if (serializedReturnState) {
    try {
      const savedState = JSON.parse(serializedReturnState);
      const directions = ["left", "right", "up", "down"];
      const savedPointerTarget = savedState.pointerTarget;
      if (
        Number.isFinite(savedState.x) &&
        Number.isFinite(savedState.y) &&
        savedState.x >= 0 &&
        savedState.x <= 1 &&
        savedState.y >= 0 &&
        savedState.y <= 1 &&
        typeof savedState.facingLeft === "boolean" &&
        (savedState.walkFrame === 0 || savedState.walkFrame === 1) &&
        typeof savedState.hintVisible === "boolean" &&
        (savedState.isWalking === undefined ||
          typeof savedState.isWalking === "boolean") &&
        (savedState.walkedDistance === undefined ||
          (Number.isFinite(savedState.walkedDistance) &&
            savedState.walkedDistance >= 0)) &&
        (savedState.pressedDirections === undefined ||
          (Array.isArray(savedState.pressedDirections) &&
            savedState.pressedDirections.every((direction) =>
              directions.includes(direction),
            ))) &&
        (savedState.pointerTarget === undefined ||
          savedPointerTarget === null ||
          (Number.isFinite(savedPointerTarget.x) &&
            savedPointerTarget.x >= 0 &&
            savedPointerTarget.x <= 1 &&
            Number.isFinite(savedPointerTarget.y) &&
            savedPointerTarget.y >= 0 &&
            savedPointerTarget.y <= 1)) &&
        (savedState.idleAnimationTime === undefined ||
          (Number.isFinite(savedState.idleAnimationTime) &&
            savedState.idleAnimationTime >= 0)) &&
        (savedState.spaceHeld === undefined ||
          typeof savedState.spaceHeld === "boolean") &&
        (savedState.isTouchWalking === undefined ||
          typeof savedState.isTouchWalking === "boolean")
      ) {
        const returnState = {
          ...savedState,
          isWalking: savedState.isWalking === true,
          walkedDistance: savedState.walkedDistance || 0,
          pressedDirections: savedState.pressedDirections || [],
          spaceHeld: savedState.spaceHeld === true,
          isTouchWalking: savedState.isTouchWalking === true,
          pointerTarget: savedPointerTarget || null,
          idleAnimationTime: savedState.idleAnimationTime || 0,
        };
        void enterGameMode(returnState);
      } else {
        throw new Error("The saved Library return state is invalid.");
      }
    } catch (error) {
      console.error("Could not restore the previous Library state.", error);
      status.textContent = "The previous Library position could not be restored.";
    }
  }
}
