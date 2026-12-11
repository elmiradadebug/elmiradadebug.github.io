(() => {
  const overlay = document.querySelector("#mafia-chase");
  if (!overlay) return;
  const canvas = document.querySelector("#mafia-chase-canvas");
  const ctx = canvas.getContext("2d");
  const chickenImage = document.querySelector(".projects-chicken__normal");
  const ui = {
    suspects: document.querySelector("#mafia-chase-suspects"),
    caught: document.querySelector("#mafia-chase-caught"),
    message: document.querySelector("#mafia-chase-message"),
    toast: document.querySelector("#mafia-chase-toast"),
    result: document.querySelector("#mafia-chase-result"),
    pause: document.querySelector("#mafia-chase-pause"),
    restart: document.querySelector("#mafia-chase-restart"),
    back: document.querySelector("#mafia-chase-back"),
    catch: document.querySelector("#mafia-chase-catch"),
    joystick: document.querySelector("#mafia-chase-joystick"),
  };
  const W = 1600, H = 1100, playerRadius = 28, suspectRadius = 24;
  const walls = [
    { x: 170, y: 150, w: 250, h: 95 }, { x: 600, y: 125, w: 310, h: 110 },
    { x: 1100, y: 180, w: 300, h: 95 }, { x: 220, y: 430, w: 160, h: 220 },
    { x: 570, y: 500, w: 460, h: 110 }, { x: 1230, y: 420, w: 150, h: 240 },
    { x: 130, y: 850, w: 320, h: 100 }, { x: 650, y: 830, w: 270, h: 120 },
    { x: 1100, y: 840, w: 350, h: 105 }, { x: 760, y: 290, w: 90, h: 130 },
  ];
  const keys = new Set();
  let player, suspects, traitor, caught, active = false, paused = false, frame = 0, lastTime = 0, toastTimer = 0, joystickPointer = null, joy = { x: 0, y: 0 }, screen = { w: 0, h: 0, dpr: 1 }, camera = { x: 0, y: 0 }, nearestSuspect = null, captured = [], particles = [], floatingTexts = [], captureSequence = null, gameClock = 0;
  const suspectNames = ["Duke", "Vito", "Lola", "Knuckles"];
  const quips = ["BRO, IT'S ME!", "I only came for the cannoli!", "Wrong person, detective!", "My lawyer is on speed dial!"];
  function rand(min, max) { return min + Math.random() * (max - min); }
  function setToast(text) { ui.toast.textContent = text; ui.toast.classList.add("is-visible"); clearTimeout(toastTimer); toastTimer = setTimeout(() => ui.toast.classList.remove("is-visible"), 2100); }
  function resize() {
    const b = canvas.getBoundingClientRect(); screen.w = b.width; screen.h = b.height; screen.dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(screen.w * screen.dpr); canvas.height = Math.round(screen.h * screen.dpr);
    ctx.setTransform(screen.dpr, 0, 0, screen.dpr, 0, 0);
  }
  function collides(x, y, radius) {
    if (x < radius || y < radius || x > W - radius || y > H - radius) return true;
    return walls.some(r => { const px = Math.max(r.x, Math.min(x, r.x + r.w)), py = Math.max(r.y, Math.min(y, r.y + r.h)); return Math.hypot(x - px, y - py) < radius; });
  }
  function makeSuspect(i) {
    const spots = [[500,330],[1060,360],[480,745],[1050,740]];
    return { x: spots[i][0] + rand(-22,22), y: spots[i][1] + rand(-25,25), dx: rand(-1,1), dy: rand(-1,1), turn: rand(.5,2), speed: rand(62,84), alive: true, id: i, name: suspectNames[i], quip: quips[i] };
  }
  function updateHud() {
    const remaining = suspects.filter(s => s.alive).length;
    ui.suspects.textContent = `SUSPECTS: ${remaining}`;
    ui.caught.textContent = `INNOCENTS: ${caught} / 3`;
    ui.message.textContent = caught === 3 ? "Only one suspect remains..." : "Find the traitor. Trust no one.";
  }
  function reset() {
    keys.clear(); joy = { x: 0, y: 0 };
    player = { x: 800, y: 710, speed: 220, dirX: 0, dirY: 1 };
    suspects = Array.from({ length: 4 }, (_, i) => makeSuspect(i));
    traitor = Math.floor(Math.random() * 4); caught = 0; paused = false;
    nearestSuspect = null; captured = []; particles = []; floatingTexts = []; captureSequence = null; gameClock = 0; ui.catch.hidden = true;
    ui.pause.textContent = "PAUSE"; ui.result.hidden = true; ui.result.replaceChildren(); updateHud();
    setToast("Find the crew. Press E or tap CATCH when close.");
  }
  function togglePause() { if (!active) return; paused = !paused; ui.pause.textContent = paused ? "RESUME" : "PAUSE"; }
  function open() {
    overlay.inert = false; overlay.setAttribute("aria-hidden", "false"); overlay.classList.add("is-open");
    document.querySelector(".projects-page").classList.add("is-mafia-chase-open"); active = true; resize(); reset(); lastTime = performance.now(); frame = requestAnimationFrame(loop); ui.back.focus({ preventScroll: true });
  }
  function close() {
    active = false; cancelAnimationFrame(frame); overlay.classList.remove("is-open"); overlay.setAttribute("aria-hidden", "true"); overlay.inert = true;
    document.querySelector(".projects-page").classList.remove("is-mafia-chase-open"); document.querySelector("#projects-chicken").focus({ preventScroll: true });
  }
  function question() {
    if (!active || paused || ui.result.hidden === false) return;
    const target = nearestSuspect;
    if (!target || !target.alive || Math.hypot(target.x-player.x,target.y-player.y) > 112) { setToast("Get closer to a crew member first."); return; }
    target.alive = false;
    captured.push({ suspect: target, age: 0 });
    burst(target.x, target.y, target.id === traitor ? "#f4ca72" : "#d7a87a", target.id === traitor ? 30 : 16);
    if (target.id === traitor) {
      target.revealed = true;
      captureSequence = { suspect: target, age: 0 };
      floatingTexts.push({ x: target.x, y: target.y - 64, text: "TRAITOR EXPOSED!", age: 0, color: "#ffdc8b", duration: 1.7 });
      ui.message.textContent = "The traitor is caught!"; ui.catch.hidden = true; paused = true; return;
    }
    caught++; floatingTexts.push({ x: target.x, y: target.y - 45, text: target.quip, age: 0, color: "#ffe7b0", duration: 1.8 });
    setToast(`${target.name}: “${target.quip}”`); updateHud();
    if (caught === 3) { ui.message.textContent = "Three innocents cleared. Find the last suspect."; }
  }
  function burst(x, y, color, amount) {
    for (let i = 0; i < amount; i++) { const angle = Math.random() * Math.PI * 2, speed = rand(24, 110); particles.push({ x, y, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, age: 0, duration: rand(.35, .8), color, size: Math.random() < .45 ? 4 : 6 }); }
  }
  function moveActor(actor, dx, dy, radius, dt) {
    const nx = actor.x + dx * dt, ny = actor.y + dy * dt;
    if (!collides(nx, actor.y, radius)) actor.x = nx;
    if (!collides(actor.x, ny, radius)) actor.y = ny;
  }
  function update(dt) {
    let x = (keys.has("arrowright") || keys.has("d") ? 1 : 0) - (keys.has("arrowleft") || keys.has("a") ? 1 : 0) + joy.x;
    let y = (keys.has("arrowdown") || keys.has("s") ? 1 : 0) - (keys.has("arrowup") || keys.has("w") ? 1 : 0) + joy.y;
    const mag = Math.hypot(x,y); if (mag > 1) { x /= mag; y /= mag; }
    player.moving = Boolean(x || y);
    if (x || y) { player.dirX = x; player.dirY = y; moveActor(player, x * player.speed, y * player.speed, playerRadius, dt); }
    for (const s of suspects) if (s.alive) {
      s.turn -= dt;
      if (s.turn <= 0) { const a = rand(0, Math.PI*2); s.dx = Math.cos(a); s.dy = Math.sin(a); s.turn = rand(.8,2.3); }
      const nx = s.x + s.dx*s.speed*dt, ny = s.y + s.dy*s.speed*dt;
      if (collides(nx, s.y, suspectRadius) || collides(s.x, ny, suspectRadius)) { s.dx *= -1; s.dy *= -1; s.turn = .35; }
      else { s.x=nx; s.y=ny; }
    }
    camera.x = Math.max(0, Math.min(W-screen.w, player.x-screen.w/2)); camera.y = Math.max(0, Math.min(H-screen.h, player.y-screen.h/2));
    updateProximity();
  }
  function updateProximity() {
    if (captureSequence || !ui.result.hidden) return;
    nearestSuspect = suspects.filter(s => s.alive).reduce((best, suspect) => {
      const distance = Math.hypot(suspect.x-player.x, suspect.y-player.y);
      return distance < (best?.distance ?? Infinity) ? { suspect, distance } : best;
    }, null);
    if (nearestSuspect && nearestSuspect.distance <= 112) {
      nearestSuspect = nearestSuspect.suspect;
      ui.catch.hidden = false;
      ui.message.textContent = `${nearestSuspect.name} is close. Catch them?`;
      ui.catch.setAttribute("aria-label", `Catch ${nearestSuspect.name}`);
    } else {
      nearestSuspect = null; ui.catch.hidden = true;
      ui.message.textContent = caught === 3 ? "Only one suspect remains. Find them!" : "Move close to a crew member to catch them.";
    }
  }
  function updateEffects(dt) {
    gameClock += dt;
    particles.forEach(p => { p.x += p.dx*dt; p.y += p.dy*dt; p.dx *= .97; p.dy *= .97; p.age += dt; });
    particles = particles.filter(p => p.age < p.duration);
    floatingTexts.forEach(t => { t.age += dt; }); floatingTexts = floatingTexts.filter(t => t.age < t.duration);
    captured.forEach(c => { c.age += dt; }); captured = captured.filter(c => c.age < 1.1);
    if (captureSequence) {
      captureSequence.age += dt;
      if (captureSequence.age > .9 && ui.result.hidden) {
        ui.result.innerHTML = '<strong>TRAITOR CAUGHT!</strong><span>CASE CLOSED. GROUP 35 IS SAFE.</span><button type="button" data-retry>PLAY AGAIN</button>';
        ui.result.hidden = false; ui.message.textContent = "The crew is safe.";
        ui.result.querySelector("[data-retry]").addEventListener("click", reset);
      }
    }
  }
  function drawPlayer() {
    const moving = player.moving;
    const bob = moving ? Math.sin(gameClock * 16) * 3 : Math.sin(gameClock * 2.6) * 1.2;
    const h = 90, aspect = chickenImage.naturalWidth / chickenImage.naturalHeight, w = h * aspect;
    ctx.save(); ctx.translate(Math.round(player.x), Math.round(player.y + bob));
    ctx.fillStyle = "rgb(0 0 0 / 36%)"; ctx.beginPath(); ctx.ellipse(0, 42, w * .42, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowColor = "rgb(240 188 85 / 30%)"; ctx.shadowBlur = moving ? 17 : 10;
    ctx.rotate(moving ? Math.sin(gameClock * 16) * .025 : 0);
    ctx.imageSmoothingEnabled = false;
    if (chickenImage.complete && chickenImage.naturalWidth) ctx.drawImage(chickenImage, -w/2, -h/2 + bob, w, h);
    ctx.shadowColor = "#ff0927"; ctx.shadowBlur = 9; ctx.fillStyle = "#ff1831";
    ctx.fillRect(-w*.13, -h*.28 + bob, 4, 4); ctx.fillRect(w*.08, -h*.28 + bob, 4, 4);
    // A tiny fedora gives the original sprite a crew-member silhouette without changing the chicken art.
    ctx.shadowBlur = 0; ctx.fillStyle = "#211e24";
    ctx.fillRect(-w*.27, -h*.45 + bob, w*.54, 5); ctx.fillRect(-w*.19, -h*.59 + bob, w*.38, h*.15);
    ctx.fillStyle = "#bd2638"; ctx.fillRect(-w*.19, -h*.46 + bob, w*.38, 3);
    if (moving && Math.floor(gameClock * 12) % 3 === 0 && Math.random() < .08) particles.push({ x: player.x + rand(-12,12), y: player.y + 37, dx: rand(-14,14), dy: rand(8,24), age: 0, duration: .38, color: "#cbb58b", size: 3 });
    ctx.restore();
  }
  function drawSuspect(suspect, fade = 1) {
    const id = suspect.id, step = suspect.alive ? Math.sin(gameClock * 12 + id * 1.7) * 3 : 0;
    const sway = suspect.alive ? Math.sin(gameClock * 10 + id) * 2 : 0;
    const suit = ["#292a35", "#24333b", "#392633", "#443529"][id];
    const trim = ["#c2a16a", "#89abb0", "#d58b8e", "#d5a75e"][id];
    const skin = ["#d9a078", "#bd805f", "#edb891", "#c9916d"][id];
    ctx.save(); ctx.globalAlpha = fade; ctx.translate(Math.round(suspect.x), Math.round(suspect.y + sway));
    ctx.fillStyle = "rgb(0 0 0 / 43%)"; ctx.beginPath(); ctx.ellipse(0, 30, 27, 8, 0, 0, Math.PI*2); ctx.fill();
    // Shoes and trouser legs
    ctx.fillStyle = "#15151a"; ctx.fillRect(-15, 18 + step, 12, 12); ctx.fillRect(3, 18 - step, 12, 12);
    ctx.fillStyle = suit; ctx.fillRect(-12, 5 + step, 10, 19); ctx.fillRect(2, 5 - step, 10, 19);
    ctx.fillStyle = "#25232b"; ctx.fillRect(-17, 27 + step, 16, 5); ctx.fillRect(1, 27 - step, 16, 5);
    // Coat, shoulders and moving arms
    ctx.fillStyle = "#17181e"; ctx.fillRect(-21, -19, 42, 31);
    ctx.fillStyle = suit; ctx.fillRect(-18, -21, 36, 31); ctx.fillRect(-23, -17 + step, 8, 25); ctx.fillRect(15, -17 - step, 8, 25);
    ctx.fillStyle = "#f1dec0"; ctx.fillRect(-7, -19, 14, 20);
    ctx.fillStyle = trim; ctx.fillRect(-3, -16, 6, 15);
    ctx.fillStyle = "#f1dec0"; ctx.fillRect(-8, -21, 8, 5); ctx.fillRect(0, -21, 8, 5);
    ctx.fillStyle = "#11151a"; ctx.fillRect(-18, -17, 10, 4); ctx.fillRect(8, -17, 10, 4);
    // Coat lapels and pinstripes
    ctx.fillStyle = trim; ctx.fillRect(-17, -12, 3, 17); ctx.fillRect(14, -12, 3, 17);
    if (id === 0 || id === 3) { ctx.fillStyle = "rgb(244 227 193 / 34%)"; for(let py=-13;py<5;py+=6) { ctx.fillRect(-19,py,2,2);ctx.fillRect(17,py,2,2); } }
    ctx.fillStyle = "#e0c578"; ctx.fillRect(10, -4, 3, 3); ctx.fillRect(10, 2, 3, 3);
    // Neck, ears, face, expression and hair
    ctx.fillStyle = skin; ctx.fillRect(-4, -28, 8, 9); ctx.fillRect(-14, -45, 4, 8); ctx.fillRect(10, -45, 4, 8);
    ctx.fillStyle = "#282027"; ctx.fillRect(-13, -51, 26, 12);
    ctx.fillStyle = skin; ctx.fillRect(-11, -49, 22, 20);
    ctx.fillStyle = "#2a2021"; ctx.fillRect(-11, -49, 22, 4);
    ctx.fillStyle = suspect.revealed ? "#ff2938" : "#251c20"; ctx.fillRect(-8, -41, 4, 3); ctx.fillRect(4, -41, 4, 3);
    ctx.fillStyle = "#fff0cf"; ctx.fillRect(-7, -40, 2, 2); ctx.fillRect(5, -40, 2, 2);
    ctx.fillStyle = "#553832"; ctx.fillRect(-1, -37, 3, 5);
    if (id !== 2) { ctx.fillStyle = "#2b2022"; ctx.fillRect(-8, -34, 7, 3); ctx.fillRect(1, -34, 7, 3); ctx.fillRect(-5, -32, 10, 3); }
    else { ctx.fillStyle = "#a54855"; ctx.fillRect(-4, -31, 8, 2); }
    // Four classic headwear silhouettes, all rendered as crisp pixels.
    ctx.fillStyle = "#191a20";
    if (id === 0) { ctx.fillRect(-20,-53,40,5);ctx.fillRect(-14,-64,28,12);ctx.fillRect(-11,-56,22,3); }
    if (id === 1) { ctx.fillRect(-18,-52,36,5);ctx.fillRect(-13,-61,26,9);ctx.fillRect(-9,-58,18,3); }
    if (id === 2) { ctx.fillStyle="#422735";ctx.fillRect(-21,-53,42,5);ctx.fillRect(-15,-61,30,8);ctx.fillStyle="#e2a45f";ctx.fillRect(-14,-55,28,2); }
    if (id === 3) { ctx.fillRect(-20,-53,40,5);ctx.fillRect(-13,-63,26,10);ctx.fillRect(-9,-55,18,3); }
    ctx.fillStyle = trim; ctx.fillRect(-3, -59, 6, 3);
    if (suspect.revealed) { ctx.fillStyle="#b32437";ctx.fillRect(-3,-16,6,13);ctx.fillStyle="#f8d47c";ctx.fillRect(-7,-4,14,4); }
    ctx.restore();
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
  function drawWorldText(text, x, y, age, color) {
    const alpha = Math.min(1, age*6, (1-age/1.8)*3);
    ctx.save();ctx.globalAlpha=Math.max(0,alpha);ctx.font="bold 14px monospace";ctx.textAlign="center";
    const width=ctx.measureText(text).width+18;ctx.fillStyle="rgb(20 20 21 / 88%)";ctx.fillRect(x-width/2,y-23,width,29);ctx.fillStyle=color;ctx.fillRect(x-width/2,y-23,width,2);ctx.fillStyle=color;ctx.fillText(text,x,y-4);ctx.restore();
  }
  function draw() {
    ctx.clearRect(0,0,screen.w,screen.h);ctx.save();ctx.translate(-Math.floor(camera.x),-Math.floor(camera.y));drawWorld();
    suspects.forEach(s=>{if(s.alive)drawSuspect(s);});
    captured.forEach(c=>drawSuspect(c.suspect,Math.max(0,1-c.age/1.1)));
    drawPlayer();
    if(nearestSuspect && nearestSuspect.alive) {
      const pulse=20+Math.sin(gameClock*6)*4;ctx.strokeStyle="rgb(255 211 125 / 76%)";ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(nearestSuspect.x,nearestSuspect.y+17,pulse,pulse*.55,0,0,Math.PI*2);ctx.stroke();
      ctx.fillStyle="#ffe3a1";ctx.fillRect(nearestSuspect.x-3,nearestSuspect.y-79,6,7);ctx.fillRect(nearestSuspect.x-1,nearestSuspect.y-69,3,3);
    }
    particles.forEach(p=>{ctx.globalAlpha=Math.max(0,1-p.age/p.duration);ctx.fillStyle=p.color;ctx.fillRect(Math.round(p.x),Math.round(p.y),p.size,p.size);});ctx.globalAlpha=1;
    floatingTexts.forEach(t=>drawWorldText(t.text,t.x,t.y-t.age*24,t.age,t.color));
    if(captureSequence){const flash=Math.max(0,1-captureSequence.age/.9);ctx.fillStyle=`rgba(255,218,132,${flash*.11})`;ctx.fillRect(camera.x,camera.y,screen.w,screen.h);}
    ctx.restore();
  }
  function loop(now) { if(!active)return; const dt=Math.min((now-lastTime)/1000,.04);lastTime=now;if(!paused)update(dt);updateEffects(dt);draw();frame=requestAnimationFrame(loop); }
  document.querySelector("#projects-chicken").addEventListener("mafia-open", open);
  ui.pause.addEventListener("click",togglePause); ui.restart.addEventListener("click",reset); ui.back.addEventListener("click",close); ui.catch.addEventListener("click",question);
  window.addEventListener("resize",()=>{if(active)resize();});
  window.addEventListener("keydown",e=>{if(!active)return;const k=e.key.toLowerCase();if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(k))e.preventDefault();if(["arrowup","arrowdown","arrowleft","arrowright","w","a","s","d"].includes(k))keys.add(k);if((k==="e"||k===" ")&&!e.repeat)question();if(k==="escape"&&!e.repeat)togglePause();});
  window.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
  ui.joystick.addEventListener("pointerdown",e=>{joystickPointer=e.pointerId;ui.joystick.setPointerCapture(e.pointerId);joy={x:0,y:0};joystickMove(e);});
  ui.joystick.addEventListener("pointermove",e=>{if(e.pointerId===joystickPointer)joystickMove(e);});
  function joystickMove(e){const b=ui.joystick.getBoundingClientRect(),dx=e.clientX-(b.left+b.width/2),dy=e.clientY-(b.top+b.height/2),r=b.width*.32;joy={x:dx>r?dx/r:dx< -r?dx/r:0,y:dy>r?dy/r:dy< -r?dy/r:0};const knob=ui.joystick.firstElementChild;knob.style.transform=`translate(${Math.max(-r,Math.min(r,dx))}px, ${Math.max(-r,Math.min(r,dy))}px)`;}
  for(const name of ["pointerup","pointercancel","lostpointercapture"])ui.joystick.addEventListener(name,()=>{joystickPointer=null;joy={x:0,y:0};ui.joystick.firstElementChild.style.transform="";});
  reset();
  window.MafiaChase = { open, close };
})();
