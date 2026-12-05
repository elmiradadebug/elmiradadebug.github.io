// GIF timing and layer speeds are easy to tune here.
const BASE_DURATION = 18;
const REFERENCE_FPS = 7.14;
const SPEED_MULTIPLIER = 1;
const MANUAL_GIF_FPS_OVERRIDE = null;
const INCORRECT_CARD_DURATION_MS = 850;
const SUCCESS_TRANSITION_MS = 1850;
const GIF_SOURCE =
  "images/Q%C4%B1rm%C4%B1z%C4%B1sa%C3%A7l%C4%B1%20q%C4%B1z%C4%B1n%20d%C3%BC%C5%9Fm%C9%99%20animasiyas%C4%B1.gif";
const MEMORY_CARDS = [
  {
    image: "images/memory-card-1.png",
    alt: "A Polaroid of a sunset over the sea",
    x: 15,
    y: 31,
    tilt: -12,
    delay: 0.15,
    drift: -9,
    duration: 5.2,
  },
  {
    image: "images/memory-card-2.png",
    alt: "A Polaroid of a bouquet tied with a purple ribbon",
    x: 85,
    y: 31,
    tilt: 12,
    delay: 0.5,
    drift: 8,
    duration: 5.8,
  },
  {
    image: "images/memory-card-3.png",
    alt: "A Polaroid of a crescent moon in a cloudy night sky",
    x: 15,
    y: 69,
    tilt: 9,
    delay: 0.85,
    drift: -7,
    duration: 5.5,
  },
  {
    image: "images/memory-card-4.png",
    alt: "A Polaroid of a cat looking out of a window",
    x: 85,
    y: 69,
    tilt: -9,
    delay: 1.2,
    drift: 10,
    duration: 6.1,
    correct: true,
  },
  {
    image: "images/memory-card-5.png",
    alt: "A Polaroid of a city skyline at dusk",
    x: 27,
    y: 15,
    tilt: 8,
    delay: 1.5,
    drift: 7,
    duration: 5.7,
  },
  {
    image: "images/memory-card-6.png",
    alt: "A Polaroid of flowers in a sunlit room",
    x: 73,
    y: 85,
    tilt: -11,
    delay: 1.85,
    drift: -8,
    duration: 6.3,
  },
];
const PARTICLE_POSITIONS = [
  [7, 9, 2, 4.2, 0.1],
  [19, 31, 3, 5.1, 1.4],
  [28, 17, 2, 4.6, 2.3],
  [37, 45, 2, 5.5, 0.8],
  [48, 12, 3, 4.8, 1.9],
  [58, 38, 2, 5.8, 0.5],
  [69, 21, 2, 4.4, 2.6],
  [81, 49, 3, 5.2, 1.1],
  [92, 14, 2, 4.9, 3.1],
  [12, 62, 2, 5.6, 1.7],
  [24, 83, 3, 4.3, 0.4],
  [34, 69, 2, 5.3, 2.2],
  [45, 91, 2, 4.7, 0.9],
  [56, 76, 3, 5.9, 2.9],
  [66, 59, 2, 4.5, 1.3],
  [77, 88, 2, 5.4, 0.2],
  [87, 72, 3, 4.1, 2.5],
  [96, 95, 2, 5.7, 1.6],
];

const flashbacks = document.querySelector("#flashbacks");
const statusMessage = document.querySelector("#flashbacks-status");
const particleBanks = document.querySelectorAll(".flashbacks-particle-bank");
const memoryLayer = document.querySelector("#memory-layer");
let remainingCards = MEMORY_CARDS.length;
let gameFinished = false;

function createParticles() {
  for (const bank of particleBanks) {
    for (const [x, y, size, duration, delay] of PARTICLE_POSITIONS) {
      const particle = document.createElement("span");
      particle.className = "flashbacks-particle";
      particle.style.left = `${x}%`;
      particle.style.top = `${y}%`;
      particle.style.setProperty("--particle-size", `${size}px`);
      particle.style.setProperty("--twinkle-duration", `${duration}s`);
      particle.style.setProperty("--twinkle-delay", `${delay}s`);
      bank.append(particle);
    }
  }
}

function createMemoryCards() {
  const correctCount = MEMORY_CARDS.filter((card) => card.correct).length;
  if (MEMORY_CARDS.length !== 6 || correctCount !== 1) {
    throw new Error("The memory game requires six cards and exactly one answer.");
  }

  for (const [index, card] of MEMORY_CARDS.entries()) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "flashbacks-card";
    button.dataset.cardIndex = String(index);
    button.setAttribute("aria-label", card.alt);
    button.style.setProperty("--card-x", `${card.x}%`);
    button.style.setProperty("--card-y", `${card.y}%`);
    button.style.setProperty("--card-tilt", `${card.tilt}deg`);
    button.style.setProperty("--card-delay", `${card.delay}s`);
    button.style.setProperty("--card-drift", `${card.drift}px`);
    button.style.setProperty("--card-float-duration", `${card.duration}s`);

    const image = document.createElement("img");
    image.className = "flashbacks-card__art";
    image.src = card.image;
    image.alt = "";
    image.draggable = false;
    button.append(image);

    const dust = document.createElement("span");
    dust.className = "flashbacks-card__dust";
    dust.setAttribute("aria-hidden", "true");
    for (let particleIndex = 0; particleIndex < 12; particleIndex += 1) {
      const particle = document.createElement("i");
      particle.style.setProperty("--dust-angle", `${particleIndex * 30}deg`);
      dust.append(particle);
    }
    button.append(dust);
    button.addEventListener("click", () => selectMemoryCard(button, card));
    memoryLayer.append(button);
  }
}

function selectMemoryCard(button, card) {
  if (gameFinished || button.disabled) {
    return;
  }

  button.disabled = true;
  flashbacks.classList.add("has-interacted");

  if (!card.correct) {
    button.classList.add("is-disintegrating");
    remainingCards -= 1;
    statusMessage.hidden = false;
    statusMessage.textContent = `A fragment dissolves into the current. ${remainingCards} ${
      remainingCards === 1 ? "fragment remains" : "fragments remain"
    }.`;
    window.setTimeout(() => button.remove(), INCORRECT_CARD_DURATION_MS);
    return;
  }

  gameFinished = true;
  const bounds = button.getBoundingClientRect();
  button.style.setProperty(
    "--success-x",
    `${window.innerWidth / 2 - (bounds.left + bounds.width / 2)}px`,
  );
  button.style.setProperty(
    "--success-y",
    `${window.innerHeight / 2 - (bounds.top + bounds.height / 2)}px`,
  );
  button.classList.add("is-correct-selection");
  for (const otherCard of memoryLayer.querySelectorAll(
    ".flashbacks-card:not(.is-correct-selection)",
  )) {
    otherCard.disabled = true;
    otherCard.classList.add("is-fading");
  }
  flashbacks.classList.add("is-portal-opening");
  statusMessage.hidden = false;
  statusMessage.textContent = "The memory draws you into its light...";

  const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 350
    : SUCCESS_TRANSITION_MS;
  window.setTimeout(() => {
    const returnState = new URLSearchParams(window.location.search).get(
      "libraryReturn",
    );
    const memoriesUrl = new URL("memories.html", window.location.href);
    if (returnState) {
      memoriesUrl.searchParams.set("libraryReturn", returnState);
    }
    window.location.assign(memoriesUrl.href);
  }, delay);
}

function skipSubBlocks(bytes, start) {
  let offset = start;
  while (offset < bytes.length) {
    const blockSize = bytes[offset];
    offset += 1;
    if (blockSize === 0) {
      return offset;
    }
    offset += blockSize;
    if (offset > bytes.length) {
      throw new Error("GIF data block extends beyond the file.");
    }
  }
  throw new Error("GIF sub-block sequence was not terminated.");
}

function readAverageGifFrameDelay(buffer) {
  const bytes = new Uint8Array(buffer);
  if (
    bytes.length < 13 ||
    (String.fromCharCode(...bytes.subarray(0, 6)) !== "GIF87a" &&
      String.fromCharCode(...bytes.subarray(0, 6)) !== "GIF89a")
  ) {
    throw new Error("The falling character asset is not a valid GIF.");
  }

  const screenPacked = bytes[10];
  let offset = 13;
  if (screenPacked & 0x80) {
    offset += 3 * (1 << ((screenPacked & 0x07) + 1));
  }

  let pendingDelayCentiseconds = 0;
  const frameDelays = [];
  while (offset < bytes.length) {
    const marker = bytes[offset];
    offset += 1;

    if (marker === 0x3b) {
      break;
    }

    if (marker === 0x21) {
      const label = bytes[offset];
      offset += 1;
      if (label === 0xf9) {
        const blockSize = bytes[offset];
        if (blockSize !== 4 || offset + blockSize + 1 >= bytes.length) {
          throw new Error("The GIF contains an invalid graphic control block.");
        }
        pendingDelayCentiseconds = bytes[offset + 2] | (bytes[offset + 3] << 8);
        offset += blockSize + 2;
      } else {
        offset = skipSubBlocks(bytes, offset);
      }
      continue;
    }

    if (marker === 0x2c) {
      if (offset + 9 > bytes.length) {
        throw new Error("The GIF contains an incomplete image descriptor.");
      }
      const imagePacked = bytes[offset + 8];
      offset += 9;
      if (imagePacked & 0x80) {
        offset += 3 * (1 << ((imagePacked & 0x07) + 1));
      }
      if (offset >= bytes.length) {
        throw new Error("The GIF image data is missing.");
      }
      offset += 1;
      offset = skipSubBlocks(bytes, offset);
      frameDelays.push(pendingDelayCentiseconds);
      pendingDelayCentiseconds = 0;
      continue;
    }

    throw new Error(`Unexpected GIF block marker: ${marker}`);
  }

  const timedFrames = frameDelays.filter((delay) => delay > 0);
  if (timedFrames.length === 0) {
    throw new Error("No timed frames were found in the falling GIF.");
  }

  const averageDelaySeconds =
    timedFrames.reduce((total, delay) => total + delay / 100, 0) /
    timedFrames.length;
  return {
    averageDelaySeconds,
    fps: 1 / averageDelaySeconds,
    frameCount: frameDelays.length,
    frameDelaysSeconds: frameDelays.map((delay) => delay / 100),
  };
}

async function loadGifData() {
  const response = await fetch(GIF_SOURCE);
  if (!response.ok) {
    throw new Error(`Could not fetch falling GIF (${response.status}).`);
  }
  const buffer = await response.arrayBuffer();
  return { buffer, timing: readAverageGifFrameDelay(buffer) };
}

async function decodeGifFrames(buffer, frameDelaysSeconds) {
  if (typeof ImageDecoder !== "function") {
    throw new Error("This browser does not support animated GIF frame decoding.");
  }

  const decoder = new ImageDecoder({ data: buffer, type: "image/gif" });
  const frames = [];
  try {
    await decoder.tracks.ready;
    const frameCount = decoder.tracks.selectedTrack?.frameCount;
    if (!frameCount || frameCount !== frameDelaysSeconds.length) {
      throw new Error("The GIF decoder returned an unexpected frame count.");
    }

    for (let index = 0; index < frameCount; index += 1) {
      const { image } = await decoder.decode({
        frameIndex: index,
        completeFramesOnly: true,
      });
      try {
        const bitmap = await createImageBitmap(image);
        const durationMs = Number.isFinite(image.duration)
          ? image.duration / 1000
          : frameDelaysSeconds[index] * 1000;
        frames.push({ bitmap, durationMs });
      } finally {
        image.close();
      }
    }
    return frames;
  } catch (error) {
    for (const { bitmap } of frames) {
      bitmap.close();
    }
    throw error;
  } finally {
    decoder.close();
  }
}

function startPingPongCharacter(frames) {
  if (frames.length < 2) {
    throw new Error("The falling GIF needs at least two frames to reverse.");
  }

  const frameOrder = Array.from({ length: frames.length }, (_, index) => index);
  for (let index = frames.length - 2; index > 0; index -= 1) {
    frameOrder.push(index);
  }
  const cycleDurationMs = frameOrder.reduce(
    (total, index) => total + frames[index].durationMs,
    0,
  );
  if (!Number.isFinite(cycleDurationMs) || cycleDurationMs <= 0) {
    throw new Error("The falling GIF has no usable frame duration.");
  }

  const image = document.querySelector(".flashbacks-character");
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { alpha: true });
  if (!context) {
    throw new Error("Could not create the falling character canvas.");
  }

  canvas.className = image.className;
  canvas.width = frames[0].bitmap.width;
  canvas.height = frames[0].bitmap.height;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", image.alt);
  image.replaceWith(canvas);

  const startTime = performance.now();
  let previousFrame = -1;
  function drawFrame(now) {
    let remainingMs = (now - startTime) % cycleDurationMs;
    let orderIndex = 0;
    while (
      orderIndex < frameOrder.length - 1 &&
      remainingMs >= frames[frameOrder[orderIndex]].durationMs
    ) {
      remainingMs -= frames[frameOrder[orderIndex]].durationMs;
      orderIndex += 1;
    }

    const frameIndex = frameOrder[orderIndex];
    if (frameIndex !== previousFrame) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(frames[frameIndex].bitmap, 0, 0);
      previousFrame = frameIndex;
    }
    requestAnimationFrame(drawFrame);
  }
  requestAnimationFrame(drawFrame);
}

function startFall(gifFps) {
  const scrollDuration =
    (BASE_DURATION * (REFERENCE_FPS / gifFps)) / SPEED_MULTIPLIER;
  for (const layer of document.querySelectorAll("[data-speed-ratio]")) {
    const speedRatio = Number(layer.dataset.speedRatio);
    layer.style.animationDuration = `${scrollDuration / speedRatio}s`;
  }
  flashbacks.classList.add("is-running");
}

async function initializeFlashbacks() {
  createParticles();
  createMemoryCards();

  let gifFps = MANUAL_GIF_FPS_OVERRIDE;
  try {
    const { buffer, timing } = await loadGifData();
    if (gifFps === null) {
      gifFps = timing.fps;
    }
    flashbacks.dataset.gifFps = timing.fps.toFixed(2);
    flashbacks.dataset.gifFrames = String(timing.frameCount);

    try {
      const frames = await decodeGifFrames(buffer, timing.frameDelaysSeconds);
      startPingPongCharacter(frames);
    } catch (error) {
      console.error("Could not prepare ping-pong GIF playback.", error);
      statusMessage.hidden = false;
      statusMessage.textContent =
        "Ping-pong playback is unavailable in this browser; using the original GIF loop.";
    }
  } catch (error) {
    console.error("Could not read falling GIF timing.", error);
    if (gifFps === null) {
      gifFps = REFERENCE_FPS;
      statusMessage.hidden = false;
      statusMessage.textContent =
        "Using reference fall speed. Set MANUAL_GIF_FPS_OVERRIDE if GIF timing cannot be read.";
    }
  }

  if (!Number.isFinite(gifFps) || gifFps <= 0) {
    throw new Error("The configured GIF frame rate must be greater than zero.");
  }

  startFall(gifFps);
}

initializeFlashbacks().catch((error) => {
  console.error("Could not start the Flashbacks experience.", error);
  statusMessage.hidden = false;
  statusMessage.textContent = "The falling experience could not be started.";
});
