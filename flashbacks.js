// GIF timing and layer speeds are easy to tune here.
const BASE_DURATION = 18;
const REFERENCE_FPS = 7.14;
const SPEED_MULTIPLIER = 1;
const MANUAL_GIF_FPS_OVERRIDE = null;
const GIF_SOURCE =
  "images/Q%C4%B1rm%C4%B1z%C4%B1sa%C3%A7l%C4%B1%20q%C4%B1z%C4%B1n%20d%C3%BC%C5%9Fm%C9%99%20animasiyas%C4%B1.gif";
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
  };
}

async function detectGifSpeed() {
  const response = await fetch(GIF_SOURCE);
  if (!response.ok) {
    throw new Error(`Could not fetch falling GIF (${response.status}).`);
  }
  return readAverageGifFrameDelay(await response.arrayBuffer());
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

  let gifFps = MANUAL_GIF_FPS_OVERRIDE;
  if (gifFps === null) {
    try {
      const timing = await detectGifSpeed();
      gifFps = timing.fps;
      flashbacks.dataset.gifFps = gifFps.toFixed(2);
      flashbacks.dataset.gifFrames = String(timing.frameCount);
    } catch (error) {
      console.error("Could not detect falling GIF timing.", error);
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
