(() => {
  const overlay = document.querySelector("#mafia-chase");
  if (!overlay) return;
  const canvas = document.querySelector("#mafia-chase-canvas");
  let ctx = canvas.getContext("2d");
  const chickenImage = document.querySelector(".projects-chicken__normal");
  const ui = {
    suspects: document.querySelector("#mafia-chase-suspects"),
    caught: document.querySelector("#mafia-chase-caught"),
    score: document.querySelector("#mafia-chase-score"),
    message: document.querySelector("#mafia-chase-message"),
    toast: document.querySelector("#mafia-chase-toast"),
    result: document.querySelector("#mafia-chase-result"),
    pause: document.querySelector("#mafia-chase-pause"),
    restart: document.querySelector("#mafia-chase-restart"),
    back: document.querySelector("#mafia-chase-back"),
    catch: document.querySelector("#mafia-chase-catch"),
    joystick: document.querySelector("#mafia-chase-joystick"),
    touchCatch: document.querySelector("#mafia-chase-touch-catch"),
    ability: document.querySelector("#mafia-chase-ability"),
    rotateBanner: document.querySelector("#mafia-chase-rotate-banner"),
    playAnyway: document.querySelector("#mafia-chase-play-anyway"),
    effects: document.querySelector("#mafia-chase-effects"),
  };
  // PHASE 1: keep world, movement, timing and performance values centralized.
  const CONFIG = {
    world: { width: 1600, height: 1100, viewWidth: 1536, viewHeight: 864 },
    player: { startX: 800, startY: 710, height: 90, minPortraitHeight: 48, radius: 28, speed: 220, dustSpeed: 14, dustLifetime: .38, dustChance: .08, dustRate: 12 },
    suspect: { count: 9, radius: 24, catchRange: 112, spawnJitterX: 28, spawnJitterY: 24, turnMin: .7, turnMax: 2.2, awareness: 280, stunSeconds: .72, wrongCatchLimit: 3 },
    simulation: { stepSeconds: 1 / 60, maxStepsPerFrame: 5, maxFrameDelta: .1 },
    performance: { dprCap: 2, particlesDesktop: 260, particlesTouch: 110, slowFrameMs: 20, slowFrameCount: 30 },
    effects: { toastMs: 2100, traitorParticles: 30, innocentParticles: 16, particleSpeedMin: 24, particleSpeedMax: 110, particleLifeMin: .35, particleLifeMax: .8, capturedLife: 1.1, winDelay: .9, traitorTextLife: 1.7, innocentTextLife: 1.8, particleDrag: .97 },
    boss: { spawnDelay: 38, spawnChance: .5, warningSeconds: 3, challengeSeconds: 22, requiredTags: 3, catchRange: 112, speedMin: 118, speedMax: 172, turnMin: .35, turnMax: .9, relocationDistance: 230, points: 750, spawnMargin: 100 },
    powerups: { firstSpawn: 13, spawnMin: 24, spawnMax: 36, lifetime: 24, collectRange: 42, speedSeconds: 8, speedMultiplier: 1.55, freezeSeconds: 4.5, freezeRadius: 330, radarSeconds: 7, hudRefresh: .1, iconSize: 24 },
    chaos: { firstCheck: 22, checkMin: 24, checkMax: 38, chance: .3, warningSeconds: 3, activeSeconds: 12, speedMultiplier: 1.38, turnMin: .22, turnMax: .58, shakePixels: 3, reducedShakePixels: 0, flashCyclesPerSecond: .8, flashAlpha: .1, reducedFlashAlpha: .025 },
    audio: { enabled: true, bossHz: 220, chaosHz: 145, powerupHz: 660, cueSeconds: .16, volume: .035, minGain: .001 },
  };
  const W = CONFIG.world.width, H = CONFIG.world.height;
  const VIEW_W = CONFIG.world.viewWidth, VIEW_H = CONFIG.world.viewHeight;
  const PLAYER_HEIGHT = CONFIG.player.height, PORTRAIT_PLAYER_MIN = CONFIG.player.minPortraitHeight;
  const playerRadius = CONFIG.player.radius, suspectRadius = CONFIG.suspect.radius;
  const STEP_SECONDS = CONFIG.simulation.stepSeconds, MAX_STEPS_PER_FRAME = CONFIG.simulation.maxStepsPerFrame;
  const MAX_PARTICLES_DESKTOP = CONFIG.performance.particlesDesktop, MAX_PARTICLES_TOUCH = CONFIG.performance.particlesTouch;
  const walls = [
    { x: 170, y: 150, w: 250, h: 95 }, { x: 600, y: 125, w: 310, h: 110 },
    { x: 1100, y: 180, w: 300, h: 95 }, { x: 220, y: 430, w: 160, h: 220 },
    { x: 570, y: 500, w: 460, h: 110 }, { x: 1230, y: 420, w: 150, h: 240 },
    { x: 130, y: 850, w: 320, h: 100 }, { x: 650, y: 830, w: 270, h: 120 },
    { x: 1100, y: 840, w: 350, h: 105 }, { x: 760, y: 290, w: 90, h: 130 },
  ];
  const keys = new Set();
  let player, suspects, traitor, wrongCatches, active = false, paused = false, frame = 0, lastTime = 0, accumulator = 0, toastTimer = 0, joystickPointer = null, joy = { x: 0, y: 0 }, screen = { w: 0, h: 0, dpr: 1, scale: 1, offsetX: 0, offsetY: 0, viewW: VIEW_W, viewH: VIEW_H, portrait: false }, camera = { x: 0, y: 0 }, nearestSuspect = null, captured = [], particles = [], particlePool = [], floatingTexts = [], floatingTextPool = [], captureSequence = null, gameClock = 0, noticeUntil = 0, reducedQuality = false, slowFrames = 0, particleLimit = MAX_PARTICLES_DESKTOP, playAnywayChosen = false, orientationAttempted = false, originalViewportContent = null, measuredFps = 0, fpsWindowFrames = 0, fpsWindowStart = 0, frameCostMs = 0;
  let boss = null, nearestBoss = null, bossEventUsed = false, powerupPickup = null, heldPowerup = null, activePowerups = [], powerupSpawnTimer = 0, phase3HudTimer = 0, chaos = { state: "idle", timer: 0, nextCheck: 0 }, audioContext = null, score = 0;
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const suspectProfiles = [
    { name: "Duke", quip: "I only came for the cannoli!", suit: "#292a35", trim: "#c2a16a", shirt: "#f1dec0", skin: "#d9a078", hat: "fedora", accessory: "cigar", pace: 69, nerve: .16, curiosity: .20, suspicion: .34 },
    { name: "Vito", quip: "I run because I love cardio!", suit: "#24333b", trim: "#89abb0", shirt: "#e8e0c9", skin: "#bd805f", hat: "flatcap", accessory: "scarf", pace: 92, nerve: .82, curiosity: .12, suspicion: .86 },
    { name: "Lola", quip: "I saw nothing. Very glamorous nothing.", suit: "#392633", trim: "#d58b8e", shirt: "#f4d8ca", skin: "#edb891", hat: "cloche", accessory: "earring", pace: 73, nerve: .38, curiosity: .54, suspicion: .64 },
    { name: "Knuckles", quip: "These are my polite shoes!", suit: "#443529", trim: "#d5a75e", shirt: "#e4d8bf", skin: "#c9916d", hat: "bowler", accessory: "mustache", pace: 64, nerve: .26, curiosity: .15, suspicion: .42 },
    { name: "Mimi", quip: "Darling, I am simply taking a stroll.", suit: "#303b31", trim: "#d9c27e", shirt: "#f4e6cf", skin: "#e6ac91", hat: "beret", accessory: "flower", pace: 76, nerve: .30, curiosity: .72, suspicion: .52 },
    { name: "Sal", quip: "I was definitely not sneaking.", suit: "#24304a", trim: "#8ca6d4", shirt: "#e6e4dc", skin: "#b97859", hat: "newsboy", accessory: "glasses", pace: 82, nerve: .70, curiosity: .28, suspicion: .93 },
    { name: "Rocco", quip: "You caught me practicing my entrance!", suit: "#4b2c28", trim: "#e29a5c", shirt: "#f0dfc8", skin: "#d39a74", hat: "trilby", accessory: "rose", pace: 80, nerve: .18, curiosity: .86, suspicion: .71 },
    { name: "Penny", quip: "I am waiting for my cab, officer.", suit: "#33404a", trim: "#d28d9f", shirt: "#f4dfd2", skin: "#c78063", hat: "pillbox", accessory: "brooch", pace: 71, nerve: .46, curiosity: .42, suspicion: .58 },
    { name: "Frankie", quip: "Nothing suspicious about a perfect alibi!", suit: "#3b3746", trim: "#b9a0d1", shirt: "#e9e0ec", skin: "#e2b18c", hat: "fedora", accessory: "tiepin", pace: 75, nerve: .42, curiosity: .60, suspicion: .78 },
  ];
  const suspectSpawns = [[500,480],[1100,480],[480,745],[1050,740],[1450,480],[300,770],[1450,740],[800,690],[1100,740]];
  const walkFrames = 4;
  try { playAnywayChosen = sessionStorage.getItem("mafia-chase-play-anyway") === "1"; } catch {}
  function rand(min, max) { return min + Math.random() * (max - min); }
  function setToast(text) { ui.toast.textContent = text; ui.toast.classList.add("is-visible"); clearTimeout(toastTimer); toastTimer = setTimeout(() => ui.toast.classList.remove("is-visible"), CONFIG.effects.toastMs); }
  function playCue(frequency) {
    if (!CONFIG.audio.enabled || prefersReducedMotion.matches && !audioContext) return;
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
      const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
      oscillator.type = "square"; oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(CONFIG.audio.volume, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(CONFIG.audio.minGain, audioContext.currentTime + CONFIG.audio.cueSeconds);
      oscillator.connect(gain); gain.connect(audioContext.destination);
      oscillator.start(); oscillator.stop(audioContext.currentTime + CONFIG.audio.cueSeconds);
    } catch {}
  }
  const powerupNames = { speed: "SPEED BOOST", freeze: "FREEZE", radar: "RADAR" };
  const powerupIcons = { speed: "⚡", freeze: "❄", radar: "◉" };
  function useAbility() {
    if (!active || paused || !heldPowerup) { if (active && !heldPowerup) setToast("Walk over a power-up to collect it."); return; }
    const type = heldPowerup; heldPowerup = null;
    const durations = { speed: CONFIG.powerups.speedSeconds, freeze: CONFIG.powerups.freezeSeconds, radar: CONFIG.powerups.radarSeconds };
    activePowerups = activePowerups.filter(effect => effect.type !== type);
    activePowerups.push({ type, duration: durations[type], remaining: durations[type] });
    ui.ability.disabled = true; ui.ability.textContent = "ABILITY"; ui.ability.setAttribute("aria-label", "Power-up ability. Collect one to use it.");
    setToast(`${powerupNames[type]} active!`); playCue(CONFIG.audio.powerupHz); refreshPowerupHud(true);
  }
  function refreshPowerupHud(force = false) {
    if (!force && phase3HudTimer > 0) return;
    phase3HudTimer = CONFIG.powerups.hudRefresh;
    ui.effects.replaceChildren();
    for (const effect of activePowerups) {
      const item = document.createElement("span"), label = document.createElement("span"), track = document.createElement("span"), fill = document.createElement("i");
      item.className = "mafia-chase__effect"; label.textContent = `${powerupIcons[effect.type]} ${powerupNames[effect.type]}`;
      track.className = "mafia-chase__effect-track"; fill.style.width = `${Math.max(0, effect.remaining / effect.duration * 100)}%`;
      track.append(fill); item.append(label, track); ui.effects.append(item);
    }
  }
  function spawnPowerup() {
    const spots = [[500, 330], [1050, 330], [470, 730], [1135, 735], [800, 720], [300, 700], [1450, 720]];
    for (let attempt = 0; attempt < spots.length; attempt++) {
      const spot = spots[Math.floor(Math.random() * spots.length)];
      if (!collides(spot[0], spot[1], CONFIG.suspect.radius)) { powerupPickup = { x: spot[0], y: spot[1], type: ["speed", "freeze", "radar"][Math.floor(Math.random() * 3)], age: 0 }; return; }
    }
  }
  function startBossWarning() {
    if (boss || bossEventUsed || captureSequence || chaos.state === "warning") return;
    bossEventUsed = true;
    boss = { state: "warning", timer: CONFIG.boss.warningSeconds, age: 0, tags: 0, x: 0, y: 0, dx: 0, dy: 0, speed: 0 };
    setToast("MAFIA BOSS INCOMING! Prepare for a timed chase!"); playCue(CONFIG.audio.bossHz);
  }
  function spawnBoss() {
    const spots = [[90, 650], [1510, 650], [800, 100], [800, 1000]];
    let spot = spots[0], farthest = -1;
    for (const candidate of spots) { const distance = Math.hypot(candidate[0] - player.x, candidate[1] - player.y); if (distance > farthest) { farthest = distance; spot = candidate; } }
    const angle = Math.atan2(player.y - spot[1], player.x - spot[0]);
    boss.state = "active"; boss.x = spot[0]; boss.y = spot[1]; boss.dx = Math.cos(angle + rand(-.7, .7)); boss.dy = Math.sin(angle + rand(-.7, .7)); boss.speed = rand(CONFIG.boss.speedMin, CONFIG.boss.speedMax); boss.timer = CONFIG.boss.challengeSeconds;
    setToast("THE BOSS IS HERE! Tag the Boss three times before they escape!");
  }
  function beginChaos() {
    if (chaos.state !== "idle" || boss?.state === "warning" || captureSequence) return;
    chaos.state = "warning"; chaos.timer = CONFIG.chaos.warningSeconds;
    setToast(`CHAOS IN ${Math.ceil(chaos.timer)}…`); playCue(CONFIG.audio.chaosHz);
  }
  function updatePhase3(dt) {
    if (boss) {
      boss.age += dt;
      if (boss.state === "warning") { boss.timer -= dt; if (boss.timer <= 0) spawnBoss(); }
      else if (boss.state === "active") {
        boss.timer -= dt; boss.turn -= dt;
        if (!boss.frozen) {
          if (boss.turn <= 0 || boss.turn === undefined) { const a = rand(0, Math.PI * 2); boss.dx = Math.cos(a); boss.dy = Math.sin(a); boss.turn = rand(CONFIG.boss.turnMin, CONFIG.boss.turnMax); }
          const nx = boss.x + boss.dx * boss.speed * dt, ny = boss.y + boss.dy * boss.speed * dt;
          if (!collides(nx, boss.y, CONFIG.suspect.radius)) boss.x = nx; else boss.dx *= -1;
          if (!collides(boss.x, ny, CONFIG.suspect.radius)) boss.y = ny; else boss.dy *= -1;
        }
        if (boss.timer <= 0) { boss = null; nearestBoss = null; setToast("The Mafia Boss escaped this round."); }
      }
    }
    if (!boss && !bossEventUsed && gameClock >= CONFIG.boss.spawnDelay && Math.random() < CONFIG.boss.spawnChance * dt / CONFIG.boss.spawnDelay) startBossWarning();
    powerupSpawnTimer -= dt;
    if (!powerupPickup && powerupSpawnTimer <= 0) { spawnPowerup(); powerupSpawnTimer = rand(CONFIG.powerups.spawnMin, CONFIG.powerups.spawnMax); }
    if (powerupPickup) {
      powerupPickup.age += dt;
      if (Math.hypot(powerupPickup.x - player.x, powerupPickup.y - player.y) <= CONFIG.powerups.collectRange && !heldPowerup) {
        heldPowerup = powerupPickup.type; powerupPickup = null; ui.ability.disabled = false; ui.ability.textContent = `${powerupIcons[heldPowerup]} ABILITY`;
        ui.ability.setAttribute("aria-label", `Use held ${powerupNames[heldPowerup]} power-up`); setToast(`${powerupNames[heldPowerup]} collected. Tap ABILITY or press Q to use.`); playCue(CONFIG.audio.powerupHz);
      } else if (powerupPickup.age >= CONFIG.powerups.lifetime) powerupPickup = null;
    }
    for (let i = activePowerups.length - 1; i >= 0; i--) { activePowerups[i].remaining -= dt; if (activePowerups[i].remaining <= 0) activePowerups.splice(i, 1); }
    player.speed = CONFIG.player.speed * (activePowerups.some(effect => effect.type === "speed") ? CONFIG.powerups.speedMultiplier : 1);
    const freeze = activePowerups.some(effect => effect.type === "freeze");
    if (freeze) {
      for (const s of suspects) if (Math.hypot(s.x - player.x, s.y - player.y) <= CONFIG.powerups.freezeRadius) s.frozen = true;
      if (boss && boss.state === "active" && Math.hypot(boss.x - player.x, boss.y - player.y) <= CONFIG.powerups.freezeRadius) boss.frozen = true;
    } else { for (const s of suspects) s.frozen = false; if (boss) boss.frozen = false; }
    chaos.nextCheck -= dt;
    if (chaos.state === "idle" && chaos.nextCheck <= 0) {
      chaos.nextCheck = rand(CONFIG.chaos.checkMin, CONFIG.chaos.checkMax);
      if (gameClock >= CONFIG.chaos.firstCheck && Math.random() < CONFIG.chaos.chance) beginChaos();
    } else if (chaos.state === "warning") { chaos.timer -= dt; if (chaos.timer <= 0) { chaos.state = "active"; chaos.timer = CONFIG.chaos.activeSeconds; setToast("CHAOS MODE! The crew is moving faster!"); playCue(CONFIG.audio.chaosHz); } }
    else if (chaos.state === "active") { chaos.timer -= dt; if (chaos.timer <= 0) { chaos.state = "idle"; chaos.nextCheck = rand(CONFIG.chaos.checkMin, CONFIG.chaos.checkMax); setToast("Chaos has passed. Keep searching."); } }
    phase3HudTimer -= dt; refreshPowerupHud();
  }
  function catchBoss() {
    boss.tags++;
    burst(boss.x, boss.y, "#f4ca72", CONFIG.effects.traitorParticles);
    addFloatingText(boss.x, boss.y - 62, `BOSS TAG ${boss.tags}/${CONFIG.boss.requiredTags}`, "#ffdf8b", CONFIG.effects.traitorTextLife);
    if (boss.tags >= CONFIG.boss.requiredTags) {
      const earned = CONFIG.boss.points; boss = null; nearestBoss = null; score += earned; updateHud();
      setToast(`MAFIA BOSS CAUGHT! +${earned} BONUS POINTS!`); ui.message.textContent = `BOSS CAUGHT! SCORE ${score}`; playCue(CONFIG.audio.bossHz);
    } else {
      const angle = rand(0, Math.PI * 2); boss.x = Math.max(CONFIG.boss.spawnMargin, Math.min(W - CONFIG.boss.spawnMargin, boss.x + Math.cos(angle) * CONFIG.boss.relocationDistance));
      boss.y = Math.max(CONFIG.boss.spawnMargin, Math.min(H - CONFIG.boss.spawnMargin, boss.y + Math.sin(angle) * CONFIG.boss.relocationDistance)); boss.turn = 0;
      setToast(`Boss tag ${boss.tags}/${CONFIG.boss.requiredTags}! Keep chasing!`);
    }
    nearestBoss = null; ui.catch.hidden = true;
  }
  // VIEWPORT + CAMERA: all landscape devices render the same world rectangle.
  function resize() {
    const b = canvas.getBoundingClientRect();
    screen.w = Math.max(1, b.width); screen.h = Math.max(1, b.height);
    screen.dpr = Math.min(window.devicePixelRatio || 1, CONFIG.performance.dprCap);
    screen.portrait = screen.h > screen.w;
    const fitScale = Math.min(screen.w / VIEW_W, screen.h / VIEW_H);
    const scaleStep = 1 / 16;
    screen.scale = screen.portrait
      ? Math.ceil(Math.max(fitScale, PORTRAIT_PLAYER_MIN / PLAYER_HEIGHT) / scaleStep) * scaleStep
      : Math.max(scaleStep, Math.floor(fitScale / scaleStep) * scaleStep);
    screen.viewW = screen.portrait ? screen.w / screen.scale : VIEW_W;
    screen.viewH = screen.portrait ? screen.h / screen.scale : VIEW_H;
    screen.offsetX = (screen.w - screen.viewW * screen.scale) / 2;
    screen.offsetY = (screen.h - screen.viewH * screen.scale) / 2;
    particleLimit = window.matchMedia("(pointer: coarse)").matches
      ? MAX_PARTICLES_TOUCH
      : MAX_PARTICLES_DESKTOP;
    canvas.width = Math.round(screen.w * screen.dpr); canvas.height = Math.round(screen.h * screen.dpr);
    updateOrientationUI();
    updateCamera();
  }
  function collides(x, y, radius) {
    if (x < radius || y < radius || x > W - radius || y > H - radius) return true;
    for (let i = 0; i < walls.length; i++) {
      const r = walls[i];
      const px = Math.max(r.x, Math.min(x, r.x + r.w));
      const py = Math.max(r.y, Math.min(y, r.y + r.h));
      if (Math.hypot(x - px, y - py) < radius) return true;
    }
    return false;
  }
  function updateCamera() {
    camera.x = Math.max(0, Math.min(W - screen.viewW, player ? player.x - screen.viewW / 2 : 0));
    camera.y = Math.max(0, Math.min(H - screen.viewH, player ? player.y - screen.viewH / 2 : 0));
  }
  function updateOrientationUI() {
    ui.rotateBanner.hidden = !active || !screen.portrait || playAnywayChosen;
  }
  function choosePlayAnyway() {
    playAnywayChosen = true;
    try { sessionStorage.setItem("mafia-chase-play-anyway", "1"); } catch {}
    updateOrientationUI();
  }
  function requestLandscapeSupport() {
    if (!orientationAttempted && window.matchMedia("(pointer: coarse)").matches) {
      orientationAttempted = true;
      try {
        const fullscreenRequest = overlay.requestFullscreen?.();
        if (fullscreenRequest) fullscreenRequest.catch(() => {});
      } catch {}
      try {
        const lockRequest = window.screen.orientation?.lock?.("landscape");
        if (lockRequest) lockRequest.catch(() => {});
      } catch {}
    }
  }
  // EXISTING ROUND AND INPUT SIMULATION.
  function makeSuspect(i) {
    const profile = suspectProfiles[i];
    const spot = suspectSpawns[i];
    return {
      x: spot[0] + rand(-CONFIG.suspect.spawnJitterX, CONFIG.suspect.spawnJitterX),
      y: spot[1] + rand(-CONFIG.suspect.spawnJitterY, CONFIG.suspect.spawnJitterY),
      dx: rand(-1, 1), dy: rand(-1, 1), turn: rand(.2, 1.4),
      speed: profile.pace * rand(.88, 1.12), alive: true, id: i,
      name: profile.name, quip: profile.quip, profile, behavior: "wander",
      walkClock: rand(0, 1), tellTimer: 0, revealed: false,
    };
  }
  function updateHud() {
    const remaining = suspects.filter(s => s.alive).length;
    ui.suspects.textContent = `SUSPECTS: ${remaining}`;
    ui.caught.textContent = `WRONG CATCHES: ${wrongCatches} / ${CONFIG.suspect.wrongCatchLimit}`;
    ui.score.textContent = `SCORE: ${score}`;
    ui.message.textContent = wrongCatches ? "Choose carefully. Three wrong catches end the case." : "Nine suspects. One traitor. Trust no one.";
  }
  function reset() {
    keys.clear(); joy = { x: 0, y: 0 };
    player = { x: CONFIG.player.startX, y: CONFIG.player.startY, speed: CONFIG.player.speed, dirX: 0, dirY: 1 };
    traitor = Math.floor(Math.random() * suspectProfiles.length);
    suspects = Array.from({ length: CONFIG.suspect.count }, (_, i) => makeSuspect(i));
    suspects[traitor].role = "traitor";
    for (const suspect of suspects) if (suspect.id !== traitor) suspect.role = "innocent";
    wrongCatches = 0; score = 0; paused = false; noticeUntil = 0;
    boss = null; nearestBoss = null; bossEventUsed = false; powerupPickup = null; heldPowerup = null; activePowerups = []; powerupSpawnTimer = CONFIG.powerups.firstSpawn; phase3HudTimer = 0;
    chaos = { state: "idle", timer: 0, nextCheck: CONFIG.chaos.firstCheck };
    ui.ability.disabled = true; ui.ability.textContent = "ABILITY"; ui.ability.setAttribute("aria-label", "Power-up ability. Collect one to use it."); refreshPowerupHud(true);
    nearestSuspect = null;
    for (let i = 0; i < particles.length; i++) particlePool.push(particles[i]);
    for (let i = 0; i < floatingTexts.length; i++) floatingTextPool.push(floatingTexts[i]);
    captured.length = 0; particles.length = 0; floatingTexts.length = 0; captureSequence = null; gameClock = 0; accumulator = 0; ui.catch.hidden = true;
    ui.pause.textContent = "PAUSE"; ui.result.hidden = true; ui.result.replaceChildren(); updateHud();
    updateCamera();
    setToast("Find the traitor. Press E or tap CATCH when close.");
  }
  function togglePause() { if (!active || captureSequence || !ui.result.hidden) return; paused = !paused; ui.pause.textContent = paused ? "RESUME" : "PAUSE"; }
  function pauseForInterruption() {
    if (active && !paused) {
      paused = true;
      ui.pause.textContent = "RESUME";
    }
  }
  function open() {
    overlay.inert = false; overlay.setAttribute("aria-hidden", "false"); overlay.classList.add("is-open");
    document.documentElement.classList.add("mafia-game-active");
    document.body.classList.add("mafia-game-active");
    const viewportMeta = document.querySelector('meta[name="viewport"]');
    if (viewportMeta && originalViewportContent === null) {
      originalViewportContent = viewportMeta.content;
      viewportMeta.content = `${originalViewportContent}, maximum-scale=1, user-scalable=no`;
    }
    document.querySelector(".projects-page").classList.add("is-mafia-chase-open"); active = true;
    try { audioContext ||= new (window.AudioContext || window.webkitAudioContext)(); if (audioContext.state === "suspended") audioContext.resume().catch(() => {}); } catch {}
    requestLandscapeSupport(); resize(); reset(); lastTime = performance.now(); fpsWindowStart = lastTime; fpsWindowFrames = 0; measuredFps = 0; frame = requestAnimationFrame(loop); ui.back.focus({ preventScroll: true });
  }
  function close() {
    active = false; cancelAnimationFrame(frame); overlay.classList.remove("is-open"); overlay.setAttribute("aria-hidden", "true"); overlay.inert = true;
    document.documentElement.classList.remove("mafia-game-active");
    document.body.classList.remove("mafia-game-active");
    if (originalViewportContent !== null) {
      const viewportMeta = document.querySelector('meta[name="viewport"]');
      if (viewportMeta) viewportMeta.content = originalViewportContent;
      originalViewportContent = null;
    }
    if (document.fullscreenElement === overlay) {
      const exitRequest = document.exitFullscreen?.();
      if (exitRequest) exitRequest.catch(() => {});
    }
    document.querySelector(".projects-page").classList.remove("is-mafia-chase-open"); document.querySelector("#projects-chicken").focus({ preventScroll: true });
  }
  function question() {
    if (!active || paused || captureSequence || ui.result.hidden === false || gameClock < (player.stunnedUntil || 0)) return;
    if (nearestBoss && boss?.state === "active" && Math.hypot(boss.x - player.x, boss.y - player.y) <= CONFIG.boss.catchRange) { catchBoss(); return; }
    const target = nearestSuspect;
    if (!target || !target.alive || Math.hypot(target.x - player.x, target.y - player.y) > CONFIG.suspect.catchRange) {
      setToast("Get closer to a crew member first.");
      return;
    }
    target.alive = false;
    captured.push({ suspect: target, age: 0 });
    const isTraitor = target.role === "traitor";
    burst(target.x, target.y, isTraitor ? "#f4ca72" : "#d7a87a", isTraitor ? CONFIG.effects.traitorParticles : CONFIG.effects.innocentParticles);
    if (isTraitor) {
      target.revealed = true;
      captureSequence = { suspect: target, age: 0, outcome: "win" };
      addFloatingText(target.x, target.y - 64, "TRAITOR EXPOSED!", "#ffdc8b", CONFIG.effects.traitorTextLife);
      ui.message.textContent = "The traitor is caught!";
      ui.catch.hidden = true;
      paused = true;
      return;
    }
    wrongCatches++;
    player.stunnedUntil = gameClock + CONFIG.suspect.stunSeconds;
    addFloatingText(target.x, target.y - 45, target.quip, "#ffe7b0", CONFIG.effects.innocentTextLife);
    ui.catch.hidden = true;
    ui.message.textContent = `Wrong catch! Strike ${wrongCatches} of ${CONFIG.suspect.wrongCatchLimit}.`;
    noticeUntil = gameClock + 1.8;
    setToast(`${target.name} is innocent! Strike ${wrongCatches} of ${CONFIG.suspect.wrongCatchLimit}.`);
    updateHud();
    if (wrongCatches >= CONFIG.suspect.wrongCatchLimit) {
      ui.message.textContent = "Three wrong catches. Case closed.";
      captureSequence = { suspect: target, age: 0, outcome: "loss" };
      paused = true;
      ui.catch.hidden = true;
    }
  }
  function burst(x, y, color, amount) {
    for (let i = 0; i < amount && particles.length < particleLimit; i++) {
      const angle = Math.random() * Math.PI * 2, speed = rand(CONFIG.effects.particleSpeedMin, CONFIG.effects.particleSpeedMax);
      spawnParticle(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, rand(CONFIG.effects.particleLifeMin, CONFIG.effects.particleLifeMax), color, Math.random() < .45 ? 4 : 6);
    }
  }
  function spawnParticle(x, y, dx, dy, duration, color, size) {
    if (particles.length >= particleLimit) return;
    const particle = particlePool.pop() || {};
    particle.x = x; particle.y = y; particle.dx = dx; particle.dy = dy;
    particle.age = 0; particle.duration = duration; particle.color = color; particle.size = size;
    particles.push(particle);
  }
  function addFloatingText(x, y, text, color, duration) {
    const item = floatingTextPool.pop() || {};
    item.x = x; item.y = y; item.text = text; item.color = color; item.duration = duration; item.age = 0;
    const previousFont = ctx.font;
    ctx.font = "bold 14px monospace";
    item.width = ctx.measureText(text).width + 18;
    ctx.font = previousFont;
    floatingTexts.push(item);
  }
  // FIXED-STEP WORLD UPDATE AND REUSED EFFECT POOLS.
  function moveActor(actor, dx, dy, radius, dt) {
    const nx = actor.x + dx * dt, ny = actor.y + dy * dt;
    if (!collides(nx, actor.y, radius)) actor.x = nx;
    if (!collides(actor.x, ny, radius)) actor.y = ny;
  }
  function update(dt) {
    updatePhase3(dt);
    let x = (keys.has("arrowright") || keys.has("d") ? 1 : 0) - (keys.has("arrowleft") || keys.has("a") ? 1 : 0) + joy.x;
    let y = (keys.has("arrowdown") || keys.has("s") ? 1 : 0) - (keys.has("arrowup") || keys.has("w") ? 1 : 0) + joy.y;
    const mag = Math.hypot(x,y); if (mag > 1) { x /= mag; y /= mag; }
    if (gameClock < (player.stunnedUntil || 0)) { x = 0; y = 0; }
    player.moving = Boolean(x || y);
    if (x || y) { player.dirX = x; player.dirY = y; moveActor(player, x * player.speed, y * player.speed, playerRadius, dt); }
    for (let i = 0; i < suspects.length; i++) {
      const s = suspects[i];
      if (!s.alive) continue;
      if (s.frozen) continue;
      s.turn -= dt;
      s.tellTimer = Math.max(0, s.tellTimer - dt);
      if (s.turn <= 0) chooseSuspectBehavior(s);
      const chaosSpeed = chaos.state === "active" ? CONFIG.chaos.speedMultiplier : 1;
      const chaosTurn = chaos.state === "active" ? rand(CONFIG.chaos.turnMin, CONFIG.chaos.turnMax) : 0;
      if (chaosTurn && Math.random() < dt / chaosTurn) { const angle = rand(0, Math.PI * 2); s.dx = Math.cos(angle); s.dy = Math.sin(angle); }
      const nx = s.x + s.dx * s.speed * chaosSpeed * dt;
      const ny = s.y + s.dy * s.speed * chaosSpeed * dt;
      if (!collides(nx, s.y, suspectRadius)) s.x = nx;
      else { s.dx *= -1; s.turn = Math.min(s.turn, .3); }
      if (!collides(s.x, ny, suspectRadius)) s.y = ny;
      else { s.dy *= -1; s.turn = Math.min(s.turn, .3); }
      s.moving = Math.hypot(s.dx, s.dy) > .08;
      if (s.moving) s.walkClock += dt * Math.max(.75, s.speed / 68);
    }
    updateCamera();
    updateProximity();
  }
  function chooseSuspectBehavior(suspect) {
    const profile = suspect.profile;
    const toPlayerX = player.x - suspect.x;
    const toPlayerY = player.y - suspect.y;
    const distance = Math.hypot(toPlayerX, toPlayerY) || 1;
    const traitor = suspect.role === "traitor";
    const noticed = distance < CONFIG.suspect.awareness * rand(.72, 1.18);
    const fearChance = profile.nerve * (traitor ? .78 : .62);
    let behavior;
    if (noticed && Math.random() < fearChance) behavior = "flee";
    else if (noticed && Math.random() < profile.curiosity * .56) behavior = "investigate";
    else if (profile.suspicion > rand(.42, .86) && Math.random() < .42) behavior = "lookout";
    else if (Math.random() < .12 + profile.curiosity * .16) behavior = "orbit";
    else if (Math.random() < .12) behavior = "pause";
    else behavior = "wander";

    suspect.behavior = behavior;
    suspect.turn = rand(CONFIG.suspect.turnMin, CONFIG.suspect.turnMax);
    const angle = rand(-.72, .72);
    if (behavior === "flee") {
      const base = Math.atan2(-toPlayerY, -toPlayerX) + angle;
      suspect.dx = Math.cos(base); suspect.dy = Math.sin(base);
      suspect.speed = profile.pace * rand(1.12, 1.48);
    } else if (behavior === "investigate") {
      const base = Math.atan2(toPlayerY, toPlayerX) + angle;
      suspect.dx = Math.cos(base); suspect.dy = Math.sin(base);
      suspect.speed = profile.pace * rand(.92, 1.18);
    } else if (behavior === "orbit") {
      const side = Math.random() < .5 ? -1 : 1;
      suspect.dx = (-toPlayerY / distance) * side;
      suspect.dy = (toPlayerX / distance) * side;
      suspect.speed = profile.pace * rand(.88, 1.12);
    } else if (behavior === "pause" || behavior === "lookout") {
      suspect.dx = 0; suspect.dy = 0;
      suspect.turn = rand(.35, .95);
      if (behavior === "lookout") suspect.tellTimer = rand(.7, 1.5);
      suspect.speed = profile.pace;
    } else {
      const wanderAngle = rand(0, Math.PI * 2);
      suspect.dx = Math.cos(wanderAngle); suspect.dy = Math.sin(wanderAngle);
      suspect.speed = profile.pace * rand(.78, 1.18);
      if (profile.suspicion > rand(.65, .98)) suspect.tellTimer = .65;
    }
  }
  function updateProximity() {
    if (captureSequence || !ui.result.hidden) return;
    const showingNotice = gameClock < noticeUntil;
    let bestSuspect = null, bestDistance = Infinity;
    for (let i = 0; i < suspects.length; i++) {
      const suspect = suspects[i];
      if (!suspect.alive) continue;
      const distance = Math.hypot(suspect.x-player.x, suspect.y-player.y);
      if (distance < bestDistance) { bestSuspect = suspect; bestDistance = distance; }
    }
    nearestBoss = boss?.state === "active" && Math.hypot(boss.x - player.x, boss.y - player.y) <= CONFIG.boss.catchRange ? boss : null;
    if (nearestBoss) {
      nearestSuspect = null; ui.catch.hidden = false; if (!ui.catch.innerHTML.startsWith("TAG BOSS")) ui.catch.innerHTML = `TAG BOSS <kbd>E</kbd>`;
      ui.touchCatch.setAttribute("aria-label", "Tag the Mafia Boss");
      ui.catch.setAttribute("aria-label", `Tag Mafia Boss ${boss.tags} of ${CONFIG.boss.requiredTags}`);
      ui.message.textContent = `MAFIA BOSS: ${boss.tags}/${CONFIG.boss.requiredTags} TAGS · ${Math.ceil(boss.timer)}s`;
    } else if (bestSuspect && bestDistance <= CONFIG.suspect.catchRange) {
      if (ui.catch.innerHTML.startsWith("TAG BOSS")) ui.catch.innerHTML = "CATCH <kbd>E</kbd>";
      ui.touchCatch.setAttribute("aria-label", "Catch nearby suspect");
      if (nearestSuspect !== bestSuspect) {
        nearestSuspect = bestSuspect;
        ui.catch.hidden = false;
        if (!showingNotice) ui.message.textContent = `${nearestSuspect.name} is close. Catch them?`;
        ui.catch.setAttribute("aria-label", `Catch ${nearestSuspect.name}`);
      }
      if (showingNotice) ui.message.textContent = `Wrong catch: ${wrongCatches} / ${CONFIG.suspect.wrongCatchLimit}. Find the traitor.`;
    } else {
      nearestSuspect = null; ui.catch.hidden = true; ui.touchCatch.setAttribute("aria-label", "Catch nearby suspect");
      const message = gameClock < noticeUntil
        ? `Wrong catch: ${wrongCatches} / ${CONFIG.suspect.wrongCatchLimit}. Find the traitor.`
        : "Move close to a crew member to catch them.";
      if (ui.message.textContent !== message) ui.message.textContent = message;
    }
  }
  function updateEffects(dt) {
    gameClock += dt;
    let write = 0;
    for (let i = 0; i < particles.length; i++) {
      const particle = particles[i];
      particle.x += particle.dx * dt; particle.y += particle.dy * dt;
      particle.dx *= CONFIG.effects.particleDrag; particle.dy *= CONFIG.effects.particleDrag; particle.age += dt;
      if (particle.age < particle.duration) particles[write++] = particle;
      else particlePool.push(particle);
    }
    particles.length = write;
    write = 0;
    for (let i = 0; i < floatingTexts.length; i++) {
      const item = floatingTexts[i]; item.age += dt;
      if (item.age < item.duration) floatingTexts[write++] = item;
      else floatingTextPool.push(item);
    }
    floatingTexts.length = write;
    write = 0;
    for (let i = 0; i < captured.length; i++) {
      const item = captured[i]; item.age += dt;
      if (item.age < CONFIG.effects.capturedLife) captured[write++] = item;
    }
    captured.length = write;
    if (captureSequence) {
      captureSequence.age += dt;
      if (captureSequence.age > CONFIG.effects.winDelay && ui.result.hidden) {
        const won = captureSequence.outcome === "win";
        ui.result.innerHTML = won
          ? '<strong>TRAITOR CAUGHT!</strong><span>CASE CLOSED. GROUP 35 IS SAFE.</span><button type="button" data-retry>PLAY AGAIN</button>'
          : '<strong>CASE LOST</strong><span>Three innocent crew members were caught. Try another round.</span><button type="button" data-retry>TRY AGAIN</button>';
        ui.result.hidden = false;
        ui.message.textContent = won ? "The crew is safe." : "The crew lost trust in the detective.";
        ui.result.querySelector("[data-retry]").addEventListener("click", reset);
      }
    }
  }
  let playerSpriteCanvas = null;
  function buildPlayerSprite() {
    if (!chickenImage.complete || !chickenImage.naturalWidth) return;
    const h = PLAYER_HEIGHT, w = h * chickenImage.naturalWidth / chickenImage.naturalHeight;
    const sprite = document.createElement("canvas");
    sprite.width = Math.ceil(w); sprite.height = h + 16;
    const spriteContext = sprite.getContext("2d");
    spriteContext.imageSmoothingEnabled = false;
    const artTop = 16;
    spriteContext.drawImage(chickenImage, 0, artTop, sprite.width, h);
    spriteContext.fillStyle = "#ff1831";
    spriteContext.fillRect(w*.37, artTop + h*.22, 4, 4); spriteContext.fillRect(w*.58, artTop + h*.22, 4, 4);
    // Keep the original fedora silhouette; add crisp brim highlights and a stitched band.
    spriteContext.fillStyle = "#171820";
    spriteContext.fillRect(w*.19, artTop + h*.05, w*.62, 6);
    spriteContext.fillRect(w*.31, artTop - h*.09, w*.38, h*.15);
    spriteContext.fillStyle = "#4a4140";
    spriteContext.fillRect(w*.34, artTop - h*.075, w*.29, 3);
    spriteContext.fillRect(w*.25, artTop + h*.055, w*.5, 2);
    spriteContext.fillStyle = "#a92b3c";
    spriteContext.fillRect(w*.31, artTop + h*.035, w*.38, 4);
    spriteContext.fillStyle = "#e0bd70";
    spriteContext.fillRect(w*.62, artTop + h*.035, 3, 4);
    playerSpriteCanvas = sprite;
  }
  function drawPlayer() {
    const moving = player.moving;
    const bob = moving ? Math.sin(gameClock * 16) * 3 : Math.sin(gameClock * 2.6) * 1.2;
    const h = PLAYER_HEIGHT, aspect = chickenImage.naturalWidth && chickenImage.naturalHeight ? chickenImage.naturalWidth / chickenImage.naturalHeight : 1, w = h * aspect;
    ctx.save(); ctx.translate(Math.round(player.x), Math.round(player.y + bob));
    ctx.fillStyle = "rgb(0 0 0 / 36%)"; ctx.beginPath(); ctx.ellipse(0, 42, w * .42, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowColor = "rgb(240 188 85 / 30%)"; ctx.shadowBlur = reducedQuality ? 0 : moving ? 17 : 10;
    ctx.rotate(moving ? Math.sin(gameClock * 16) * .025 : 0);
    ctx.imageSmoothingEnabled = false;
    if (playerSpriteCanvas) ctx.drawImage(playerSpriteCanvas, -w/2, -h/2 - 16, w, h + 16);
    else if (chickenImage.complete && chickenImage.naturalWidth) ctx.drawImage(chickenImage, -w/2, -h/2, w, h);
    if (moving && Math.floor(gameClock * CONFIG.player.dustRate) % 3 === 0 && Math.random() < CONFIG.player.dustChance) {
      spawnParticle(player.x + rand(-12,12), player.y + 37, rand(-CONFIG.player.dustSpeed,CONFIG.player.dustSpeed), rand(8,24), CONFIG.player.dustLifetime, "#cbb58b", 3);
    }
    ctx.restore();
  }
  function drawSuspect(suspect, fade = 1, walkFrame = 0) {
    const { suit, trim, shirt, skin, hat, accessory } = suspectProfiles[suspect.id];
    const stride = [0, 4, 0, -4][walkFrame % walkFrames];
    const armSwing = [0, -3, 0, 3][walkFrame % walkFrames];
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(Math.round(suspect.x), Math.round(suspect.y));
    ctx.fillStyle = "rgb(0 0 0 / 43%)";
    ctx.beginPath(); ctx.ellipse(0, 31, 27, 8, 0, 0, Math.PI * 2); ctx.fill();

    // Four cached stride poses animate shoes and legs without redrawing detail each frame.
    ctx.fillStyle = "#15151a";
    ctx.fillRect(-15, 18 + stride, 13, 11); ctx.fillRect(2, 18 - stride, 13, 11);
    ctx.fillStyle = suit;
    ctx.fillRect(-12, 5 + stride, 10, 20); ctx.fillRect(2, 5 - stride, 10, 20);
    ctx.fillStyle = "#28252b";
    ctx.fillRect(-17, 27 + stride, 16, 5); ctx.fillRect(1, 27 - stride, 16, 5);

    // Tailored coat, bright shirt front, lapels and a distinct tie for each crew member.
    ctx.fillStyle = "#17181e"; ctx.fillRect(-21, -19, 42, 32);
    ctx.fillStyle = suit;
    ctx.fillRect(-18, -21, 36, 31);
    ctx.fillRect(-23, -17 + armSwing, 8, 25);
    ctx.fillRect(15, -17 - armSwing, 8, 25);
    ctx.fillStyle = skin; ctx.fillRect(-21, 5 + armSwing, 5, 4); ctx.fillRect(16, 5 - armSwing, 5, 4);
    ctx.fillStyle = shirt; ctx.fillRect(-7, -19, 14, 20);
    ctx.fillStyle = trim; ctx.fillRect(-3, -16, 6, 15);
    ctx.fillStyle = "#f7e8c9"; ctx.fillRect(-8, -21, 8, 5); ctx.fillRect(0, -21, 8, 5);
    ctx.fillStyle = trim; ctx.fillRect(-17, -12, 3, 17); ctx.fillRect(14, -12, 3, 17);
    ctx.fillStyle = "#e0c578"; ctx.fillRect(10, -4, 3, 3); ctx.fillRect(10, 2, 3, 3);
    if (suspect.id === 0 || suspect.id === 3 || suspect.id === 8) {
      ctx.fillStyle = "rgb(244 227 193 / 38%)";
      for (let py = -13; py < 5; py += 6) { ctx.fillRect(-19, py, 2, 2); ctx.fillRect(17, py, 2, 2); }
    }

    // Faces keep the cast readable at game scale while changing hair and accessories.
    ctx.fillStyle = skin;
    ctx.fillRect(-4, -28, 8, 9); ctx.fillRect(-14, -45, 4, 8); ctx.fillRect(10, -45, 4, 8);
    ctx.fillStyle = "#282027"; ctx.fillRect(-13, -51, 26, 12);
    ctx.fillStyle = skin; ctx.fillRect(-11, -49, 22, 20);
    ctx.fillStyle = "#2a2021"; ctx.fillRect(-11, -49, 22, 4);
    ctx.fillStyle = suspect.revealed ? "#ff2938" : "#251c20";
    ctx.fillRect(-8, -41, 4, 3); ctx.fillRect(4, -41, 4, 3);
    ctx.fillStyle = "#fff0cf"; ctx.fillRect(-7, -40, 2, 2); ctx.fillRect(5, -40, 2, 2);
    ctx.fillStyle = "#553832"; ctx.fillRect(-1, -37, 3, 5);
    if (suspect.id === 2 || suspect.id === 4 || suspect.id === 7) {
      ctx.fillStyle = "#a54855"; ctx.fillRect(-4, -31, 8, 2);
    } else {
      ctx.fillStyle = "#2b2022"; ctx.fillRect(-8, -34, 7, 3); ctx.fillRect(1, -34, 7, 3); ctx.fillRect(-5, -32, 10, 3);
    }

    // Distinct pixel silhouettes: fedora, cap, cloche, bowler, beret, newsboy and pillbox.
    ctx.fillStyle = "#191a20";
    if (hat === "fedora") { ctx.fillRect(-20, -53, 40, 5); ctx.fillRect(-14, -64, 28, 12); ctx.fillRect(-11, -56, 22, 3); }
    if (hat === "flatcap") { ctx.fillRect(-19, -53, 36, 5); ctx.fillRect(-14, -60, 25, 8); ctx.fillRect(8, -56, 9, 4); }
    if (hat === "cloche") { ctx.fillStyle = "#422735"; ctx.fillRect(-20, -53, 40, 5); ctx.fillRect(-15, -62, 30, 10); ctx.fillRect(-11, -59, 22, 5); }
    if (hat === "bowler") { ctx.beginPath(); ctx.ellipse(0, -55, 14, 9, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(-20, -54, 40, 5); }
    if (hat === "beret") { ctx.fillStyle = "#343b30"; ctx.beginPath(); ctx.ellipse(0, -57, 18, 8, -.12, Math.PI, 0); ctx.fill(); ctx.fillRect(-17, -55, 34, 4); ctx.fillRect(4, -66, 3, 5); }
    if (hat === "newsboy") { ctx.fillRect(-20, -53, 39, 5); ctx.fillRect(-15, -61, 30, 10); ctx.fillRect(7, -57, 12, 4); ctx.fillRect(-3, -62, 6, 2); }
    if (hat === "trilby") { ctx.fillRect(-21, -53, 42, 5); ctx.fillRect(-13, -63, 26, 11); ctx.fillRect(-13, -63, 7, 3); }
    if (hat === "pillbox") { ctx.fillStyle = "#3d3440"; ctx.fillRect(-17, -56, 34, 7); ctx.fillRect(-13, -63, 26, 8); }
    ctx.fillStyle = trim; ctx.fillRect(-3, -59, 6, 3);
    if (suspectProfiles[suspect.id].accessory === "glasses") {
      ctx.strokeStyle = trim; ctx.lineWidth = 2; ctx.strokeRect(-10, -42, 8, 6); ctx.strokeRect(2, -42, 8, 6); ctx.fillRect(-2, -40, 4, 2);
    } else if (accessory === "cigar") {
      ctx.fillStyle = "#b87c4e"; ctx.fillRect(5, -33, 10, 2); ctx.fillStyle = "#e7bd6f"; ctx.fillRect(13, -33, 2, 2);
    } else if (accessory === "scarf") {
      ctx.fillStyle = trim; ctx.fillRect(-8, -22, 16, 5); ctx.fillRect(5, -18, 4, 13);
    } else if (accessory === "earring") {
      ctx.fillStyle = "#f6d476"; ctx.fillRect(11, -39, 3, 4);
    } else if (accessory === "mustache") {
      ctx.fillStyle = "#2b2022"; ctx.fillRect(-8, -34, 7, 3); ctx.fillRect(1, -34, 7, 3);
    } else if (accessory === "flower" || accessory === "rose") {
      ctx.fillStyle = accessory === "rose" ? "#b83b4b" : "#efc2d1"; ctx.fillRect(12, -55, 5, 5); ctx.fillRect(14, -57, 2, 9);
    } else if (accessory === "brooch" || accessory === "tiepin") {
      ctx.fillStyle = "#f5d57b"; ctx.fillRect(1, -8, 4, 4);
    }
    if (suspect.revealed) { ctx.fillStyle = "#b32437"; ctx.fillRect(-3, -16, 6, 13); ctx.fillStyle = "#f8d47c"; ctx.fillRect(-7, -4, 14, 4); }
    ctx.restore();
  }
  // CACHED PIXEL SPRITES AND STATIC WORLD LAYER.
  const suspectSpriteCanvases = [];
  let worldCanvas = null;
  function buildStaticLayers() {
    for (let id = 0; id < suspectProfiles.length; id++) {
      suspectSpriteCanvases[id] = [];
      for (let reveal = 0; reveal < 2; reveal++) {
        suspectSpriteCanvases[id][reveal] = [];
        for (let walk = 0; walk < walkFrames; walk++) {
          const sprite = document.createElement("canvas");
          sprite.width = 72; sprite.height = 116;
          const spriteContext = sprite.getContext("2d");
          const screenContext = ctx;
          ctx = spriteContext;
          ctx.imageSmoothingEnabled = false;
          drawSuspect({ x: 36, y: 78, id, alive: false, revealed: Boolean(reveal) }, 1, walk);
          ctx = screenContext;
          suspectSpriteCanvases[id][reveal][walk] = sprite;
        }
      }
    }
    worldCanvas = document.createElement("canvas");
    worldCanvas.width = W; worldCanvas.height = H;
    const screenContext = ctx;
    ctx = worldCanvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    drawWorld();
    ctx = screenContext;
  }
  function drawLamp(x, y) {
    const glow = ctx.createRadialGradient(x, y, 4, x, y, 150);
    glow.addColorStop(0, "rgb(243 194 112 / 17%)"); glow.addColorStop(1, "rgb(243 194 112 / 0%)");
    ctx.fillStyle = glow; ctx.fillRect(x-150,y-150,300,300);
    ctx.fillStyle = "#17191a"; ctx.fillRect(x-5,y-12,10,24); ctx.fillStyle = "#c8a35f"; ctx.fillRect(x-8,y-17,16,7); ctx.fillStyle = "#ffe2a2"; ctx.fillRect(x-4,y-16,8,3);
  }
  function drawWorld() {
    ctx.fillStyle = "#202826"; ctx.fillRect(0,0,W,H);
    // A rain-darkened brick street with tiled walks and old road markings.
    for (let x=38; x<W-38; x+=92) for(let y=38; y<H-38; y+=72) {
      ctx.fillStyle = ((x/92 + y/72) % 2) ? "#27302d" : "#29312e"; ctx.fillRect(x,y,86,66);
      ctx.fillStyle = "rgb(170 184 165 / 8%)"; ctx.fillRect(x+7,y+6,2,2); ctx.fillRect(x+58,y+42,2,2);
    }
    ctx.fillStyle = "#4a4036"; ctx.fillRect(0,0,W,36); ctx.fillRect(0,H-36,W,36); ctx.fillRect(0,0,36,H); ctx.fillRect(W-36,0,36,H);
    ctx.fillStyle = "#665744"; for(let x=0;x<W;x+=64){ctx.fillRect(x,0,58,4);ctx.fillRect(x,H-4,58,4);} for(let y=0;y<H;y+=62){ctx.fillRect(0,y,4,56);ctx.fillRect(W-4,y,4,56);}
    ctx.fillStyle = "rgb(215 193 139 / 12%)"; ctx.fillRect(785,36,5,H-72); ctx.fillRect(804,36,5,H-72);
    ctx.fillStyle = "rgb(232 208 153 / 23%)"; for(let y=90;y<H-90;y+=130)ctx.fillRect(793,y,4,54);
    // Manhole, rain puddles and scattered paper are floor detail, away from the collision walls.
    ctx.fillStyle="#171c1c";ctx.beginPath();ctx.ellipse(510,470,36,22,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#756955";ctx.lineWidth=3;ctx.stroke();
    for(let i=0;i<5;i++){ctx.fillStyle=`rgba(129,157,151,${.08+i*.015})`;ctx.beginPath();ctx.ellipse(470+i*176,960-(i%2)*130,36,7,0,0,Math.PI*2);ctx.fill();}
    ctx.fillStyle="#a59170";ctx.save();ctx.translate(1480,345);ctx.rotate(.18);ctx.fillRect(-8,-11,16,22);ctx.fillStyle="#4c4840";ctx.fillRect(-4,-6,8,2);ctx.restore();
    for (const [i,w] of walls.entries()) {
      ctx.fillStyle="rgb(0 0 0 / 42%)";ctx.fillRect(w.x+12,w.y+14,w.w,w.h);
      ctx.fillStyle=i%2?"#423a37":"#4b4138";ctx.fillRect(w.x,w.y,w.w,w.h);
      ctx.fillStyle="#786652";ctx.fillRect(w.x+5,w.y+5,w.w-10,6);
      ctx.fillStyle="#2c2928";ctx.fillRect(w.x+10,w.y+16,w.w-20,w.h-25);
      for(let bx=w.x+13;bx<w.x+w.w-16;bx+=27){ctx.fillStyle="rgb(192 158 112 / 17%)";ctx.fillRect(bx,w.y+22,2,4);ctx.fillRect(bx+12,w.y+34,2,4);}
      ctx.fillStyle="#191b20";ctx.fillRect(w.x+Math.round(w.w*.2),w.y+23,34,28);ctx.fillRect(w.x+w.w-Math.round(w.w*.2)-34,w.y+23,34,28);
      ctx.fillStyle="rgb(237 190 111 / 24%)";ctx.fillRect(w.x+Math.round(w.w*.2)+4,w.y+28,26,17);ctx.fillRect(w.x+w.w-Math.round(w.w*.2)-30,w.y+28,26,17);
      ctx.fillStyle="#8d754f";ctx.fillRect(w.x+Math.round(w.w*.2)+16,w.y+28,2,17);ctx.fillRect(w.x+Math.round(w.w*.2)+4,w.y+36,26,2);
      // Tiny wall emblems use shapes only; no background lettering crosses the playfield.
      ctx.fillStyle="#9e3438";ctx.fillRect(w.x+w.w/2-8,w.y+w.h-22,16,9);ctx.fillStyle="#d5b775";ctx.fillRect(w.x+w.w/2-3,w.y+w.h-19,6,3);
    }
    for(const [x,y] of [[85,110],[1510,100],[86,990],[1510,985],[505,390],[1090,715]])drawLamp(x,y);
    // A few barrels and stacked crates make the alley feel lived in.
    for(const [x,y] of [[86,345],[1490,735],[510,990],[1085,345]]){
      ctx.fillStyle="#17191a";ctx.fillRect(x+4,y+6,38,35);ctx.fillStyle="#5a4231";ctx.fillRect(x,y,36,31);ctx.fillStyle="#806143";ctx.fillRect(x+3,y+4,30,4);ctx.fillRect(x+3,y+23,30,4);ctx.fillStyle="#332b27";ctx.fillRect(x+7,y+9,22,12);
    }
  }
  buildStaticLayers();
  if (chickenImage.complete && chickenImage.naturalWidth) buildPlayerSprite();
  else chickenImage.addEventListener("load", buildPlayerSprite, { once: true });
  function drawWorldText(text, x, y, age, color, width, duration) {
    const alpha = Math.min(1, age*6, (1-age/duration)*3);
    ctx.save();ctx.globalAlpha=Math.max(0,alpha);ctx.font="bold 14px monospace";ctx.textAlign="center";
    ctx.fillStyle="rgb(20 20 21 / 88%)";ctx.fillRect(x-width/2,y-23,width,29);ctx.fillStyle=color;ctx.fillRect(x-width/2,y-23,width,2);ctx.fillStyle=color;ctx.fillText(text,x,y-4);ctx.restore();
  }
  function drawPowerup() {
    if (!powerupPickup || !isInCamera(powerupPickup.x, powerupPickup.y, 50)) return;
    const colors = { speed: "#f5c84d", freeze: "#78d8f2", radar: "#92ed9a" };
    const color = colors[powerupPickup.type], bob = prefersReducedMotion.matches ? 0 : Math.sin(gameClock * 3) * 4;
    ctx.save(); ctx.translate(Math.round(powerupPickup.x), Math.round(powerupPickup.y + bob));
    ctx.fillStyle = "rgb(12 16 18 / 80%)"; ctx.fillRect(-20, -20, 40, 40); ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.strokeRect(-18, -18, 36, 36);
    ctx.fillStyle = color; ctx.font = `bold ${CONFIG.powerups.iconSize}px monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(powerupIcons[powerupPickup.type], 0, 1); ctx.restore();
  }
  function drawBoss() {
    if (!boss) return;
    if (boss.state === "warning") { drawWorldText(`BOSS IN ${Math.ceil(boss.timer)}!`, camera.x + screen.viewW / 2, camera.y + screen.viewH * .3, boss.age, "#ff7771", 150, CONFIG.boss.warningSeconds); return; }
    if (!isInCamera(boss.x, boss.y, 100)) return;
    ctx.save(); ctx.translate(Math.round(boss.x), Math.round(boss.y));
    ctx.fillStyle = "rgb(0 0 0 / 55%)"; ctx.beginPath(); ctx.ellipse(0, 32, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#24151c"; ctx.fillRect(-24, -18, 48, 44); ctx.fillStyle = "#5a202c"; ctx.fillRect(-20, -20, 40, 38);
    ctx.fillStyle = "#d3a849"; ctx.fillRect(-7, -17, 14, 29); ctx.fillRect(-19, 4, 7, 23); ctx.fillRect(12, 4, 7, 23);
    ctx.fillStyle = "#e9bb91"; ctx.fillRect(-14, -47, 28, 29); ctx.fillRect(-18, -44, 4, 8); ctx.fillRect(14, -44, 4, 8);
    ctx.fillStyle = "#2a1820"; ctx.fillRect(-14, -49, 28, 7); ctx.fillRect(-10, -58, 20, 10);
    ctx.fillStyle = "#fae5b4"; ctx.fillRect(-9, -38, 4, 4); ctx.fillRect(5, -38, 4, 4); ctx.fillStyle = "#a72b39"; ctx.fillRect(-2, -32, 5, 10);
    ctx.fillStyle = "#e1bd6b"; ctx.fillRect(24, -4, 4, 39); ctx.fillRect(21, 32, 10, 4);
    ctx.strokeStyle = "#ff7771"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, 37, 51, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    drawWorldText(`BOSS ${boss.tags}/${CONFIG.boss.requiredTags}`, boss.x, boss.y - 70, 1, "#ffcf79", 144, 1);
  }
  function isInCamera(x, y, margin = 100) {
    return x + margin >= camera.x && x - margin <= camera.x + screen.viewW
      && y + margin >= camera.y && y - margin <= camera.y + screen.viewH;
  }
  function draw() {
    ctx.setTransform(screen.dpr, 0, 0, screen.dpr, 0, 0);
    ctx.clearRect(0, 0, screen.w, screen.h);
    ctx.setTransform(screen.dpr * screen.scale, 0, 0, screen.dpr * screen.scale, screen.dpr * screen.offsetX, screen.dpr * screen.offsetY);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#171b19"; ctx.fillRect(0, 0, screen.viewW, screen.viewH);
    ctx.save();
    const chaosActive = chaos.state === "active";
    const shake = chaosActive ? (prefersReducedMotion.matches ? CONFIG.chaos.reducedShakePixels : CONFIG.chaos.shakePixels) : 0;
    const shakeX = shake ? Math.sin(gameClock * 8) * shake : 0, shakeY = shake ? Math.cos(gameClock * 7) * shake : 0;
    ctx.translate(shakeX - Math.floor(camera.x), shakeY - Math.floor(camera.y));
    const sourceW = Math.min(screen.viewW, W - camera.x);
    const sourceH = Math.min(screen.viewH, H - camera.y);
    ctx.drawImage(worldCanvas, camera.x, camera.y, sourceW, sourceH, camera.x, camera.y, sourceW, sourceH);
    for (let i = 0; i < suspects.length; i++) {
      const suspect = suspects[i];
      if (!suspect.alive) continue;
      if (!isInCamera(suspect.x, suspect.y, 100)) {
        if (activePowerups.some(effect => effect.type === "radar") && suspect.role === "traitor") {
          const edgeX = Math.max(28, Math.min(screen.viewW - 28, suspect.x - camera.x)), edgeY = Math.max(28, Math.min(screen.viewH - 28, suspect.y - camera.y));
          const pulse = prefersReducedMotion.matches ? 1 : .72 + .28 * Math.sin(gameClock * Math.PI * 2 * CONFIG.chaos.flashCyclesPerSecond);
          ctx.strokeStyle = `rgba(255, 53, 66, ${pulse})`; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(edgeX, edgeY, 20 + pulse * 7, 0, Math.PI * 2); ctx.stroke();
          drawWorldText("TRAITOR", camera.x + edgeX, camera.y + edgeY - 34, 1, "#ff6670", 90, 1);
        }
        continue;
      }
      const bob = Math.sin(gameClock * 12 + suspect.id * 1.7) * 3;
      const walk = suspect.moving ? Math.floor(suspect.walkClock * 8) % walkFrames : 0;
      ctx.drawImage(suspectSpriteCanvases[suspect.id][Number(Boolean(suspect.revealed))][walk], Math.round(suspect.x - 36), Math.round(suspect.y - 78 + bob));
      if (suspect.tellTimer > 0) drawWorldText("?", suspect.x, suspect.y - 88, 1.1 - suspect.tellTimer, "#f7d47d", 28, 1.1);
      if (activePowerups.some(effect => effect.type === "radar") && suspect.role === "traitor") {
        const pulse = prefersReducedMotion.matches ? 1 : .72 + .28 * Math.sin(gameClock * Math.PI * 2 * CONFIG.chaos.flashCyclesPerSecond);
        ctx.strokeStyle = `rgba(255, 53, 66, ${pulse})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(suspect.x, suspect.y - 8, 35 + pulse * 8, 50 + pulse * 8, 0, 0, Math.PI * 2); ctx.stroke();
        drawWorldText("TRAITOR", suspect.x, suspect.y - 96, 1, "#ff6670", 92, 1);
      }
    }
    drawPowerup(); drawBoss();
    if (chaos.state === "warning") drawWorldText(`CHAOS IN ${Math.ceil(chaos.timer)}!`, camera.x + screen.viewW / 2, camera.y + screen.viewH / 2, CONFIG.chaos.warningSeconds - chaos.timer, "#ff8c83", 180, CONFIG.chaos.warningSeconds);
    for (let i = 0; i < captured.length; i++) {
      const item = captured[i];
      if (!isInCamera(item.suspect.x, item.suspect.y, 100)) continue;
      ctx.globalAlpha = Math.max(0, 1 - item.age / CONFIG.effects.capturedLife);
      ctx.drawImage(suspectSpriteCanvases[item.suspect.id][Number(Boolean(item.suspect.revealed))][0], Math.round(item.suspect.x - 36), Math.round(item.suspect.y - 78));
    }
    ctx.globalAlpha = 1;
    if (isInCamera(player.x, player.y, 120)) drawPlayer();
    if (nearestSuspect && nearestSuspect.alive && isInCamera(nearestSuspect.x, nearestSuspect.y, 120)) {
      const pulse = 20 + Math.sin(gameClock * 6) * 4;
      ctx.strokeStyle = "rgb(255 211 125 / 76%)"; ctx.lineWidth = 3; ctx.beginPath();
      ctx.ellipse(nearestSuspect.x, nearestSuspect.y + 17, pulse, pulse * .55, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#ffe3a1"; ctx.fillRect(nearestSuspect.x - 3, nearestSuspect.y - 79, 6, 7); ctx.fillRect(nearestSuspect.x - 1, nearestSuspect.y - 69, 3, 3);
    }
    for (let i = 0; i < particles.length; i++) {
      const particle = particles[i];
      if (!isInCamera(particle.x, particle.y, 12)) continue;
      ctx.globalAlpha = Math.max(0, 1 - particle.age / particle.duration);
      ctx.fillStyle = particle.color; ctx.fillRect(Math.round(particle.x), Math.round(particle.y), particle.size, particle.size);
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < floatingTexts.length; i++) {
      const item = floatingTexts[i];
      if (isInCamera(item.x, item.y, 80)) drawWorldText(item.text, item.x, item.y - item.age * 24, item.age, item.color, item.width, item.duration);
    }
    if (captureSequence) {
      const flash = Math.max(0, 1 - captureSequence.age / CONFIG.effects.winDelay);
      ctx.globalAlpha = flash * .11; ctx.fillStyle = "#ffda84";
      ctx.fillRect(camera.x, camera.y, screen.viewW, screen.viewH);
      ctx.globalAlpha = 1;
    }
    if (chaosActive) {
      const flashAlpha = prefersReducedMotion.matches ? CONFIG.chaos.reducedFlashAlpha : CONFIG.chaos.flashAlpha * (.55 + .45 * Math.sin(gameClock * Math.PI * 2 * CONFIG.chaos.flashCyclesPerSecond));
      ctx.globalAlpha = flashAlpha; ctx.fillStyle = "#9d172b"; ctx.fillRect(camera.x, camera.y, screen.viewW, screen.viewH); ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  function loop(now) {
    if (!active) return;
    const frameStarted = performance.now();
    const elapsed = Math.min(Math.max((now - lastTime) / 1000, 0), CONFIG.simulation.maxFrameDelta);
    lastTime = now;
    if (!paused) {
      accumulator = Math.min(accumulator + elapsed, STEP_SECONDS * MAX_STEPS_PER_FRAME);
      let steps = 0;
      while (accumulator >= STEP_SECONDS && steps < MAX_STEPS_PER_FRAME && !paused) {
        update(STEP_SECONDS); accumulator -= STEP_SECONDS; steps++;
      }
    }
    updateEffects(elapsed);
    draw();
    frameCostMs = performance.now() - frameStarted;
    fpsWindowFrames++;
    if (now - fpsWindowStart >= 1000) {
      measuredFps = fpsWindowFrames * 1000 / (now - fpsWindowStart);
      fpsWindowFrames = 0; fpsWindowStart = now;
    }
    slowFrames = frameCostMs > CONFIG.performance.slowFrameMs ? slowFrames + 1 : Math.max(0, slowFrames - 2);
    if (slowFrames >= CONFIG.performance.slowFrameCount && !reducedQuality) {
      reducedQuality = true;
      particleLimit = Math.min(particleLimit, MAX_PARTICLES_TOUCH);
      while (particles.length > particleLimit) particlePool.push(particles.pop());
    }
    frame = requestAnimationFrame(loop);
  }
  // KEYBOARD, TOUCH, ORIENTATION AND INTERRUPTION HANDLERS.
  document.querySelector("#projects-chicken").addEventListener("mafia-open", open);
  ui.pause.addEventListener("click",togglePause); ui.restart.addEventListener("click",reset); ui.back.addEventListener("click",close); ui.catch.addEventListener("click",question);
  ui.touchCatch.addEventListener("click", question);
  ui.ability.addEventListener("click", useAbility);
  ui.playAnyway.addEventListener("click", choosePlayAnyway);
  overlay.addEventListener("contextmenu", event => { if (active) event.preventDefault(); });
  window.addEventListener("resize",()=>{if(active)resize();});
  window.visualViewport?.addEventListener("resize",()=>{if(active)resize();});
  window.screen.orientation?.addEventListener("change",()=>{if(active)resize();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)pauseForInterruption();});
  window.addEventListener("blur",pauseForInterruption);
  window.addEventListener("keydown",e=>{if(!active)return;const k=e.key.toLowerCase();if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(k))e.preventDefault();if(["arrowup","arrowdown","arrowleft","arrowright","w","a","s","d"].includes(k))keys.add(k);if((k==="e"||k===" ")&&!e.repeat)question();if(k==="q"&&!e.repeat)useAbility();if(k==="escape"&&!e.repeat)togglePause();});
  window.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
  ui.joystick.addEventListener("pointerdown",e=>{e.preventDefault();joystickPointer=e.pointerId;ui.joystick.setPointerCapture(e.pointerId);joystickMove(e);});
  ui.joystick.addEventListener("pointermove",e=>{if(e.pointerId===joystickPointer)joystickMove(e);});
  function joystickMove(e){const b=ui.joystick.getBoundingClientRect(),dx=e.clientX-(b.left+b.width/2),dy=e.clientY-(b.top+b.height/2),r=b.width*.36;let x=Math.max(-1,Math.min(1,dx/r)),y=Math.max(-1,Math.min(1,dy/r)),m=Math.hypot(x,y);if(m>1){x/=m;y/=m;}joy.x=x;joy.y=y;const knob=ui.joystick.firstElementChild;knob.style.transform=`translate(${x*r}px, ${y*r}px)`;}
  for(const name of ["pointerup","pointercancel","lostpointercapture"])ui.joystick.addEventListener(name,()=>{joystickPointer=null;joy={x:0,y:0};ui.joystick.firstElementChild.style.transform="";});
  reset();
  window.MafiaChase = {
    open,
    close,
    getMetrics() {
      return { fps: measuredFps, frameCostMs, scale: screen.scale, dpr: screen.dpr, viewWidth: screen.viewW, viewHeight: screen.viewH, reducedQuality, particles: particles.length, suspects: suspects.length, frozenSuspects: suspects.filter(suspect => suspect.frozen).length, score, player: { x: player.x, y: player.y }, heldPowerup: heldPowerup ? { type: heldPowerup } : null, activePowerups: activePowerups.map(effect => ({ type: effect.type, remaining: effect.remaining })), pickup: powerupPickup ? { type: powerupPickup.type, x: powerupPickup.x, y: powerupPickup.y } : null, boss: boss ? { state: boss.state, tags: boss.tags, timer: boss.timer, x: boss.x, y: boss.y } : null, chaos: { state: chaos.state, timer: chaos.timer } };
    },
  };
})();
