const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
let W = (canvas.width = innerWidth);
let H = (canvas.height = innerHeight);
addEventListener("resize", () => {
  W = canvas.width = innerWidth;
  H = canvas.height = innerHeight;
});

const STORAGE_KEY = "spacewar_v1";
let save = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
if (!save.progress)
  save.progress = {
    wave: 1,
    upgrades: [],
    specialAmmo: 1,
    maxHP: 100,
    settings: { hpScale: 1, spdScale: 1, aimChance: 0.15, vol: 0.45 },
  };


const hpFill = document.getElementById("hpFill");
const wavePanel = document.getElementById("wavePanel");
const pauseBtn = document.getElementById("pauseBtn");
const fireBtn = document.getElementById("fireBtn");
const ammoNormalBtn = document.getElementById("ammoNormal");
const ammoLineBtn = document.getElementById("ammoLine");
const lineCountSpan = document.getElementById("lineCount");
const ammoInfo = document.getElementById("ammoInfo");
const upgradesList = document.getElementById("upgradesList");
const centerMsg = document.getElementById("centerMsg");
const muteBtn = document.getElementById("muteBtn");


const hpScaleInput = document.getElementById("hpScale");
const spdScaleInput = document.getElementById("spdScale");
const aimChanceInput = document.getElementById("aimChance");
const volInput = document.getElementById("vol");
const hpScaleVal = document.getElementById("hpScaleVal");
const spdScaleVal = document.getElementById("spdScaleVal");
const aimChanceVal = document.getElementById("aimChanceVal");
const volVal = document.getElementById("volVal");


const shoots = [
  document.getElementById("sndShoot1"),
  document.getElementById("sndShoot2"),
  document.getElementById("sndShoot3"),
];
const exps = [
  document.getElementById("sndExp1"),
  document.getElementById("sndExp2"),
  document.getElementById("sndExp3"),
];
const sndPickup = document.getElementById("sndPickup");
const bgMusic = document.getElementById("bgMusic");

let audioEnabled = true;
let musicStarted = false;

function saveProgress() {
  save.progress.wave = state.wave;
  save.progress.upgrades = Array.from(state.upgrades);
  save.progress.specialAmmo = state.specialAmmo;
  save.progress.maxHP = state.player.maxHp;
  save.progress.settings = {
    hpScale: parseFloat(hpScaleInput.value),
    spdScale: parseFloat(spdScaleInput.value),
    aimChance: parseFloat(aimChanceInput.value),
    vol: parseFloat(volInput.value),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
}


const state = {
  running: true,
  wave: save.progress.wave || 1,
  enemies: [],
  projectiles: [],
  drops: [],
  particles: [],
  explosions: [],
  player: {
    x: W / 2,
    y: H * 0.74,
    w: 34,
    h: 34,
    spd: 220,
    hp: save.progress.maxHP || 100,
    maxHp: save.progress.maxHP || 100,
    shield: false,
  },
  lastShot: 0,
  fireCooldown: 200,
  ammoType: "normal",
  specialAmmo: save.progress.specialAmmo || 1,
  upgrades: new Set(save.progress.upgrades || []),
  boss: null,
};


hpScaleInput.value = save.progress.settings?.hpScale ?? 1;
spdScaleInput.value = save.progress.settings?.spdScale ?? 1;
aimChanceInput.value = save.progress.settings?.aimChance ?? 0.15;
volInput.value = save.progress.settings?.vol ?? 0.45;
hpScaleVal.textContent = parseFloat(hpScaleInput.value).toFixed(2);
spdScaleVal.textContent = parseFloat(spdScaleInput.value).toFixed(2);
aimChanceVal.textContent = parseFloat(aimChanceInput.value).toFixed(2);
volVal.textContent = parseFloat(volInput.value).toFixed(2);


function playRandom(arr) {
  if (!audioEnabled) return;
  try {
    const pick = arr[Math.floor(Math.random() * arr.length)];
    pick.currentTime = 0;
    pick.volume = parseFloat(volInput.value);
    pick.play();
  } catch (e) {}
}
function startMusicOnce() {
  if (musicStarted || !audioEnabled) return;
  bgMusic.volume = parseFloat(volInput.value);
  bgMusic.play().catch(() => {});
  musicStarted = true;
}
["click", "touchstart", "keydown"].forEach((evt) =>
  addEventListener(evt, () => startMusicOnce(), { once: true })
);
muteBtn.addEventListener("click", () => {
  audioEnabled = !audioEnabled;
  if (!audioEnabled) {
    bgMusic.pause();
    muteBtn.textContent = "Включить звук";
  } else {
    startMusicOnce();
    muteBtn.textContent = "Беззвучный";
  }
});


function spawnParticles(x, y, count = 16, color = "#ff9b7a", spread = 220) {
  for (let i = 0; i < count; i++) {
    const ang = ((Math.random() * spread - spread / 2) * Math.PI) / 180;
    const speed = 40 + Math.random() * 280;
    state.particles.push({
      x,
      y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed,
      life: 0.6 + Math.random() * 0.8,
      size: 2 + Math.random() * 3,
      color,
    });
  }
}
function spawnPickupParticles(x, y) {
  for (let i = 0; i < 12; i++) {
    state.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 160,
      vy: (Math.random() - 0.5) * 160,
      life: 0.6 + Math.random() * 0.8,
      size: 2 + Math.random() * 3,
      color: "#7be6a0",
    });
  }
}
function updateParticles(dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 40 * dt;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
}
function drawParticles(ctx) {
  state.particles.forEach((p) => {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  });
  ctx.globalAlpha = 1;
}

function spawnLayeredExplosion(x, y) {
  spawnParticles(x, y, 20, "#ffb07a", 260);
  state.explosions.push({
    x,
    y,
    age: 0,
    layers: [
      { r: 8, max: 80 },
      { r: 20, max: 140 },
      { r: 36, max: 260 },
    ],
  });
  playRandom(exps);
}
function updateExplosions(dt) {
  for (let i = state.explosions.length - 1; i >= 0; i--) {
    const ex = state.explosions[i];
    ex.age += dt;
    if (ex.age > 1.6) state.explosions.splice(i, 1);
  }
}
function drawExplosions(ctx) {
  state.explosions.forEach((ex) => {
    ex.layers.forEach((L, idx) => {
      const progress = Math.min(1, ex.age / 1.0);
      const radius = L.r + (L.max - L.r) * progress;
      const alpha = Math.max(0, 1 - progress - idx * 0.12);
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,160,120,${alpha.toFixed(3)})`;
      ctx.lineWidth = 2.5 - idx * 0.6;
      ctx.stroke();
    });
  });
}

const keys = {};
addEventListener("keydown", (e) => {
  keys[e.key.toLowerCase()] = true;
  if (e.key === " ") {
    e.preventDefault();
    doShoot();
  }
});
addEventListener("keyup", (e) => {
  keys[e.key.toLowerCase()] = false;
});
function bindTouchButton(btn, keyName) {
  btn.addEventListener(
    "touchstart",
    (e) => {
      e.preventDefault();
      keys[keyName] = true;
    },
    { passive: false }
  );
  btn.addEventListener(
    "touchend",
    (e) => {
      e.preventDefault();
      keys[keyName] = false;
    },
    { passive: false }
  );
}
bindTouchButton(document.getElementById("upBtn"), "w");
bindTouchButton(document.getElementById("downBtn"), "s");
bindTouchButton(document.getElementById("leftBtn"), "a");
bindTouchButton(document.getElementById("rightBtn"), "d");

document.getElementById("fireBtn").addEventListener("click", () => doShoot());
document.getElementById("fireBtn").addEventListener(
  "touchstart",
  (e) => {
    e.preventDefault();
    doShoot();
  },
  { passive: false }
);

document.getElementById("ammoNormal").addEventListener("click", () => {
  state.ammoType = "normal";
  updateAmmoUI();
});
document.getElementById("ammoLine").addEventListener("click", () => {
  if (state.specialAmmo > 0) {
    state.ammoType = "line";
    updateAmmoUI();
  } else flash("Недостаточно специальных патронов");
});

pauseBtn.addEventListener("click", () => {
  state.running = !state.running;
  pauseBtn.textContent = state.running ? "Пауза" : "Продолжить";
});

function applySettings() {
  hpScaleVal.textContent = parseFloat(hpScaleInput.value).toFixed(2);
  spdScaleVal.textContent = parseFloat(spdScaleInput.value).toFixed(2);
  aimChanceVal.textContent = parseFloat(aimChanceInput.value).toFixed(2);
  volVal.textContent = parseFloat(volInput.value).toFixed(2);
  bgMusic.volume = parseFloat(volInput.value);
}
[hpScaleInput, spdScaleInput, aimChanceInput, volInput].forEach((inp) =>
  inp.addEventListener("input", () => {
    applySettings();
    saveProgress();
  })
);
applySettings();

function spawnWave(countX = 10, countY = 4) {
  state.enemies = [];
  const gridW = Math.min(900, W - 240);
  const startX = (W - gridW) / 2 + 40;
  const startY = 80;
  const spacingX = gridW / (countX - 1);
  const spacingY = 64;
  const hpScale = parseFloat(hpScaleInput.value);
  const spdScale = parseFloat(spdScaleInput.value);
  for (let y = 0; y < countY; y++) {
    for (let x = 0; x < countX; x++) {
      const ex = startX + x * spacingX;
      const ey = startY + y * spacingY;
      const baseHp = 12;
      const baseSpd = 25;
      state.enemies.push({
        x: ex,
        y: ey,
        w: 36,
        h: 28,
        hp: Math.round(baseHp + (state.wave - 1) * hpScale * 1.2),
        baseHp,
        speed: baseSpd + Math.floor((state.wave - 1) * spdScale * 0.6),
      });
    }
  }
}
function spawnBoss() {
  state.boss = {
    x: W / 2,
    y: 110,
    w: 140,
    h: 80,
    hp: 220 + Math.round(state.wave * 60 * parseFloat(hpScaleInput.value)),
    ang: 0,
  };
}
function spawnNext() {
  if (state.wave % 10 === 0) spawnBoss();
  else spawnWave(10, 4);
  updateAmmoUI();
  renderUpgrades();
}

function maybeDrop(x, y) {
  const r = Math.random();
  if (r < 0.08) state.drops.push({ type: "hp", x, y, ttl: 10 });
  else if (r < 0.16) state.drops.push({ type: "line", x, y, ttl: 10 });
}

const UPGRADE_POOL = [
  "triple-shot",
  "enhanced-ammo",
  "shield",
  "acceleration",
  "maxhp+20",
];
function grantBossReward() {
  const available = UPGRADE_POOL.filter((u) => !state.upgrades.has(u));
  const pick = available.length
    ? available[Math.floor(Math.random() * available.length)]
    : UPGRADE_POOL[Math.floor(Math.random() * UPGRADE_POOL.length)];
  state.upgrades.add(pick);
  if (pick === "maxhp+20") {
    state.player.maxHp += 20;
    state.player.hp = state.player.maxHp;
  }
  if (pick === "shield") {
    state.player.shield = true;
    setTimeout(() => (state.player.shield = false), 10000);
  }
  if (pick === "acceleration") {
    state.player.spd += 60;
  }
  if (pick === "enhanced-ammo") {
    state.fireCooldown = Math.max(80, state.fireCooldown - 60);
  }
  flash("Награда босса: " + pick.replace("-", " "));
  saveProgress();
  renderUpgrades();
}
function renderUpgrades() {
  if (state.upgrades.size === 0) {
    upgradesList.innerHTML = '<span class="small">Пусто</span>';
    return;
  }
  upgradesList.innerHTML = "";
  state.upgrades.forEach((u) => {
    const sp = document.createElement("span");
    sp.className = "upgrade-badge";
    sp.textContent = u;
    upgradesList.appendChild(sp);
  });
}

function doShoot() {
  const now = performance.now();
  let cooldown = state.upgrades.has("enhanced-ammo")
    ? state.fireCooldown * 0.8
    : state.fireCooldown;
  if (now - state.lastShot < cooldown) return;
  state.lastShot = now;
  if (state.ammoType === "normal") {
    if (state.upgrades.has("triple-shot")) {
      state.projectiles.push({
        x: state.player.x,
        y: state.player.y - 18,
        vx: 0,
        vy: -760,
        type: "player",
        dmg: 20,
      });
      state.projectiles.push({
        x: state.player.x,
        y: state.player.y - 18,
        vx: -140,
        vy: -700,
        type: "player",
        dmg: 18,
      });
      state.projectiles.push({
        x: state.player.x,
        y: state.player.y - 18,
        vx: 140,
        vy: -700,
        type: "player",
        dmg: 18,
      });
    } else {
      state.projectiles.push({
        x: state.player.x,
        y: state.player.y - 18,
        vx: 0,
        vy: -820,
        type: "player",
        dmg: 22,
      });
    }
    playRandom(shoots);
  } else if (state.ammoType === "line") {
    if (state.specialAmmo <= 0) {
      flash("Отсутствует лазерная пуля");
      return;
    }
    state.specialAmmo--;
    state.projectiles.push({
      x: state.player.x,
      y: state.player.y - 18,
      vx: 0,
      vy: -1200,
      type: "line",
      dmg: 48,
      penetrate: true,
    });
    playRandom(shoots);
  }
  updateAmmoUI();
}

function rectColl(a, b) {
  return !(
    a.x + a.w / 2 < b.x - b.w / 2 ||
    a.x - a.w / 2 > b.x + b.w / 2 ||
    a.y + a.h / 2 < b.y - b.h / 2 ||
    a.y - a.h / 2 > b.y + b.h / 2
  );
}
function flash(t) {
  centerMsg.textContent = t;
  centerMsg.style.transition = "none";
  centerMsg.style.opacity = "1";
  setTimeout(() => {
    centerMsg.style.transition = "opacity 600ms ease";
    centerMsg.style.opacity = "0";
  }, 600);
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.035, (now - last) / 1000);
  last = now;
  if (state.running) update(dt);
  draw();
  requestAnimationFrame(loop);
}

function update(dt) {
  let vx = 0,
    vy = 0;
  const s = state.player.spd;
  if (keys["arrowup"] || keys["w"]) vy -= 1;
  if (keys["arrowdown"] || keys["s"]) vy += 1;
  if (keys["arrowleft"] || keys["a"]) vx -= 1;
  if (keys["arrowright"] || keys["d"]) vx += 1;
  if (vx || vy) {
    const len = Math.hypot(vx, vy) || 1;
    vx /= len;
    vy /= len;
  }
  state.player.x += vx * s * dt;
  state.player.y += vy * s * dt;
  state.player.x = Math.max(30, Math.min(W - 30, state.player.x));
  state.player.y = Math.max(60, Math.min(H - 60, state.player.y));

  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y < -120 || p.y > H + 120 || p.x < -120 || p.x > W + 120)
      state.projectiles.splice(i, 1);
  }

  const aimChance = parseFloat(aimChanceInput.value);
  if (state.boss) {
    state.boss.ang += dt * 0.9;
    state.boss.x = W / 2 + Math.sin(state.boss.ang) * 140;
    state.boss.y = 110 + Math.cos(state.boss.ang) * 18;
    if (Math.random() < 0.01 * dt * 60) {
      if (Math.random() < aimChance) {
        const dx = state.player.x - state.boss.x;
        const dy = state.player.y - state.boss.y;
        const len = Math.hypot(dx, dy) || 1;
        state.projectiles.push({
          x: state.boss.x,
          y: state.boss.y + 40,
          vx: (dx / len) * 260,
          vy: (dy / len) * 260,
          type: "enemy",
        });
      } else {
        const angle = (Math.random() - 0.5) * 0.6;
        state.projectiles.push({
          x: state.boss.x,
          y: state.boss.y + 40,
          vx: Math.sin(angle) * 120,
          vy: 220,
          type: "enemy",
        });
      }
    }
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const p = state.projectiles[i];
      if (
        (p.type === "player" || p.type === "line") &&
        Math.abs(p.x - state.boss.x) < state.boss.w / 2 &&
        Math.abs(p.y - state.boss.y) < state.boss.h / 2
      ) {
        state.boss.hp -= p.dmg;
        if (!p.penetrate) state.projectiles.splice(i, 1);
        spawnParticles(p.x, p.y, 8, "#ffd6a6", 220);
        if (state.boss.hp <= 0) {
          playRandom(exps);
          spawnLayeredExplosion(state.boss.x, state.boss.y);
          flash("Босс повержен!");
          state.boss = null;
          state.wave++;
          saveProgress();
          grantBossReward();
          spawnNext();
          break;
        }
      }
    }
  } else {
    state.enemies.forEach((e, idx) => {
      e.y += Math.sin(performance.now() / 1000 + idx) * 0.25;
      if (Math.random() < 0.0009 + state.wave * 0.00008) {
        if (Math.random() < aimChance) {
          const dx = state.player.x - e.x;
          const dy = state.player.y - e.y;
          const len = Math.hypot(dx, dy) || 1;
          state.projectiles.push({
            x: e.x,
            y: e.y + 20,
            vx: (dx / len) * (120 + Math.random() * 140),
            vy: (dy / len) * (120 + Math.random() * 140),
            type: "enemy",
          });
        } else {
          state.projectiles.push({
            x: e.x,
            y: e.y + 20,
            vx: (Math.random() - 0.5) * 80,
            vy: 140 + Math.random() * 80,
            type: "enemy",
          });
        }
      }
    });
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const p = state.projectiles[i];
      if (p.type === "player" || p.type === "line") {
        for (let j = state.enemies.length - 1; j >= 0; j--) {
          const e = state.enemies[j];
          if (Math.abs(p.x - e.x) < 22 && Math.abs(p.y - e.y) < 22) {
            e.hp -= p.dmg;
            spawnParticles(p.x, p.y, 6, "#ffd6a6", 140);
            if (!p.penetrate) state.projectiles.splice(i, 1);
            if (e.hp <= 0) {
              playRandom(exps);
              spawnLayeredExplosion(e.x, e.y);
              maybeDrop(e.x, e.y);
              state.enemies.splice(j, 1);
            }
            break;
          }
        }
      }
    }
    if (state.enemies.length === 0) {
      state.wave++;
      saveProgress();
      spawnNext();
    }
  }

  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    if (
      p.type === "enemy" &&
      Math.abs(p.x - state.player.x) < 28 &&
      Math.abs(p.y - state.player.y) < 28
    ) {
      if (!state.player.shield) {
        state.player.hp -= 12;
        flash("-12 HP");
      } else {
        flash("Щит")
      }
      state.projectiles.splice(i, 1);
      playRandom(exps);
      spawnParticles(p.x, p.y, 6, "#ffd6a6", 120);
    }
  }

  for (let i = state.drops.length - 1; i >= 0; i--) {
    const d = state.drops[i];
    d.y += 64 * dt;
    d.ttl -= dt;
    if (
      Math.abs(d.x - state.player.x) < 28 &&
      Math.abs(d.y - state.player.y) < 28
    ) {
      if (d.type === "hp") {
        state.player.hp = Math.min(state.player.maxHp, state.player.hp + 30);
        playRandom([sndPickup]);
        spawnPickupParticles(state.player.x, state.player.y);
        flash("+30 HP");
      } else if (d.type === "line") {
        state.specialAmmo++;
        playRandom([sndPickup]);
        spawnPickupParticles(state.player.x, state.player.y);
        flash("Лазер +1");
      }
      state.drops.splice(i, 1);
      saveProgress();
      updateAmmoUI();
    } else if (d.ttl <= 0 || d.y > H + 40) state.drops.splice(i, 1);
  }

  updateParticles(dt);
  updateExplosions(dt);
  hpFill.style.width =
    Math.max(0, (state.player.hp / state.player.maxHp) * 100) + "%";
  if (state.player.hp <= 0) {
    flash("Корабель уничтожен — волна сброшена до 1");
    state.player.hp = state.player.maxHp;
    state.wave = 1;
    state.enemies = [];
    state.boss = null;
    saveProgress();
    spawnNext();
  }
  wavePanel.textContent = "Волна: " + state.wave;
}
function draw() {
  ctx.clearRect(0, 0, W, H);
  drawParallaxStars();
  if (state.boss) {
    drawBoss();
  }
  state.enemies.forEach(drawEnemy);
  state.drops.forEach(drawDrop);
  state.projectiles.forEach(drawProjectile);
  drawPlayer();
  drawParticles(ctx);
  drawExplosions(ctx);
}
function drawEnemy(e) {
  ctx.save();
  roundRect(ctx, e.x - e.w / 2, e.y - e.h / 2, e.w, e.h, 8);
  ctx.fillStyle = "#d95f5f";
  ctx.fill();
  ctx.restore();
}
function drawBoss() {
  const b = state.boss;
  ctx.save();
  roundRect(ctx, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 12);
  ctx.fillStyle = "#ffbdbd";
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.fillRect(b.x - 60, b.y - b.h / 2 - 12, 120, 8);
  ctx.fillStyle = "#ff8b6b";
  const totalHp =
    220 + Math.round(state.wave * 60 * parseFloat(hpScaleInput.value));
  ctx.fillRect(
    b.x - 60,
    b.y - b.h / 2 - 12,
    120 * Math.max(0, b.hp / totalHp),
    8
  );
  ctx.restore();
}
function drawDrop(d) {
  ctx.save();
  if (d.type === "hp") {
    ctx.beginPath();
    ctx.arc(d.x, d.y, 10, 0, Math.PI * 2);
    ctx.fillStyle = "#7be6a0";
    ctx.fill();
    ctx.fillStyle = "#022";
    ctx.fillRect(d.x - 6, d.y - 2, 12, 4);
  } else {
    ctx.beginPath();
    ctx.rect(d.x - 8, d.y - 6, 16, 12);
    ctx.fillStyle = "#8fd3ff";
    ctx.fill();
  }
  ctx.restore();
}
function drawProjectile(p) {
  ctx.save();
  if (p.type === "player") {
    ctx.fillStyle = "#e0f7ff";
    ctx.fillRect(p.x - 3, p.y - 8, 6, 12);
  } else if (p.type === "line") {
    ctx.fillStyle = "#9ee7ff";
    ctx.fillRect(p.x - 6, 0, 12, p.y);
    ctx.fillStyle = "#c6f6ff";
    ctx.fillRect(p.x - 4, p.y - 20, 8, 20);
  } else {
    ctx.fillStyle = "#ffb3b3";
    ctx.fillRect(p.x - 4, p.y - 6, 8, 12);
  }
  ctx.restore();
}
function drawPlayer() {
  ctx.save();
  ctx.translate(state.player.x, state.player.y);
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(160,200,255,0.03)";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(12, 12);
  ctx.lineTo(0, 6);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fillStyle = "#dfe9ff";
  ctx.fill();
  ctx.strokeStyle = "rgba(2,10,20,0.25)";
  ctx.stroke();
  if (state.player.shield) {
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(160,220,255,0.6)";
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}
function drawParallaxStars() {
  const t = performance.now() / 6000;
  ctx.fillStyle = "rgba(255,255,255,0.03)";
  for (let i = 0; i < 120; i++) {
    const x = (i * 37 + t * 12) % W;
    const y = (i * 91 + t * 8) % H;
    ctx.fillRect(x, y, 1, 1);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  if (w < 2 * r) r = w / 2;
  if (h < 2 * r) r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function updateAmmoUI() {
  ammoInfo.textContent =
    "Пули: " + (state.ammoType[0].toUpperCase() + state.ammoType.slice(1));
  lineCountSpan.textContent = state.specialAmmo
    ? "(" + state.specialAmmo + ")"
    : "";
}

spawnNext();
updateAmmoUI();
renderUpgrades();
last = performance.now();
requestAnimationFrame(loop);

window.__spacewar = { state, saveProgress };
