// LAST LIGHT LAGOON — a fishing game about reading water.
// Pick a spot (1-4) and bait (B), hold SPACE to charge the cast, let go to
// throw. Watch the bobber: nibbles are lies, the real bite dunks it — strike
// then. Reel by holding SPACE, but ease off when the fish runs or the line
// snaps. Sell the day's catch, upgrade rod and line, chase the 300-coin day.

import { SPOTS, BAITS, SPECIES, pickFish, rollWeight, drawFish } from './species.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = 1280, H = 720, WATER_Y = 430;

const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed') || 7);
function rng() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }

const PHASES = [
  { id: 'dawn', label: 'Dawn', sky: ['#2b3a67', '#c96f4a', '#f2c184'], sun: 0.22 },
  { id: 'day',  label: 'Midday', sky: ['#3d7ca8', '#8fc3d9', '#dcefe8'], sun: 0.75 },
  { id: 'dusk', label: 'Last light', sky: ['#2a2340', '#8a4460', '#e88a4f'], sun: 0.12 },
];

const G = {
  screen: 'title', // title | idle | charging | flying | waiting | bite | fight | caught | log
  spot: 0, bait: 0, phase: 0, casts: 0,
  coins: 40, caught: [], soldValue: 0, best: null,
  rod: 1, line: 1, goal: 300,
  power: 0, powerDir: 1,
  bobber: null, waitT: 0, biteAt: 0, nibbles: [], biteWindow: 0,
  fish: null, fishWeight: 0, dist: 0, tension: 0, stamina: 1, runT: 0, runDir: 0,
  msg: '', msgT: 0, splash: [], ripples: [], holding: false, reelTick: 0,
  logScroll: 0, day: 1,
};

function phase() { return PHASES[G.phase]; }
function say(text) { G.msg = text; G.msgT = 3.2; }
function addRipple(x, y, big = false) { G.ripples.push({ x, y, r: 4, max: big ? 70 : 34, a: 0.7 }); }
function addSplash(x, y, n = 16) {
  for (let i = 0; i < n; i++) G.splash.push({
    x, y, vx: (rng() - 0.5) * 220, vy: -60 - rng() * 190, life: 0.5 + rng() * 0.4,
  });
}

// ---------- flow ----------

function startCast() {
  if (G.screen !== 'idle') return;
  const bait = BAITS[G.bait];
  if (bait.cost > G.coins) { say(`Not enough coins for ${bait.name}. Bait switched to Worm.`); G.bait = 0; return; }
  G.coins -= bait.cost;
  G.screen = 'charging';
  G.power = 0; G.powerDir = 1;
}

function releaseCast() {
  if (G.screen !== 'charging') return;
  const reach = 0.25 + G.power * 0.75; // 0..1 across the water
  const x = 430 + reach * 760;
  G.bobber = { x, y: WATER_Y + 26 + reach * 120, t: 0, fromX: 330, fromY: 300 };
  G.screen = 'flying';
  G.casts++;
  sfx.cast();
}

function landBobber() {
  const b = G.bobber;
  b.y = WATER_Y + 30 + ((b.x - 430) / 760) * 130;
  addRipple(b.x, b.y, true);
  addSplash(b.x, b.y, 10);
  sfx.plop();
  const spot = SPOTS[G.spot];
  const castDepth = Math.min(1, spot.depth * 0.6 + ((b.x - 430) / 760) * 0.55);
  G.fish = pickFish(rng, spot.id, BAITS[G.bait].id, phase().id, castDepth);
  G.fishWeight = rollWeight(rng, G.fish);
  G.waitT = 0;
  G.biteAt = 1.6 + rng() * 3.6 - (G.bait === 2 ? 0.5 : 0);
  G.nibbles = [];
  const nibbleCount = Math.floor(rng() * 3);
  for (let i = 0; i < nibbleCount; i++) G.nibbles.push(0.5 + rng() * Math.max(0.4, G.biteAt - 0.8));
  G.screen = 'waiting';
  say('Watch the bobber… nibbles lie. Strike on the dunk.');
}

function strike() {
  if (G.screen === 'bite') {
    G.screen = 'fight';
    G.dist = 55 + G.fish.fight * 45;
    G.tension = 0.35;
    G.stamina = 1;
    G.runT = 0.8 + rng();
    G.runDir = 0;
    sfx.bite();
    addSplash(G.bobber.x, G.bobber.y, 22);
    say(`${G.fish.name} on! Hold SPACE to reel — ease off when it runs.`);
  } else if (G.screen === 'waiting') {
    say('Too soon — you struck at a nibble. The water goes quiet.');
    endCast();
  }
}

function endCast() {
  G.screen = 'idle';
  G.bobber = null;
  G.fish = null;
  advanceTime();
}

function advanceTime() {
  if (G.casts > 0 && G.casts % 6 === 0) {
    G.phase = (G.phase + 1) % PHASES.length;
    if (G.phase === 0) { G.day++; say(`Day ${G.day} dawns on the lagoon.`); }
    else say(`The light shifts: ${phase().label}. Different fish feed now.`);
  }
}

function landFish() {
  const value = Math.max(1, Math.round(G.fishWeight * G.fish.value));
  const entry = { name: G.fish.name, weight: G.fishWeight, value, rarity: G.fish.rarity, spot: SPOTS[G.spot].name, phase: phase().label };
  G.caught.push(entry);
  if (!G.best || value > G.best.value) G.best = entry;
  G.screen = 'caught';
  sfx.splash(); sfx.caught();
  addSplash(360, WATER_Y + 40, 30);
}

function snapLine() {
  sfx.snap();
  say(`The line snaps! The ${G.fish.name} keeps your ${BAITS[G.bait].name.toLowerCase()}. Stronger line is in the log (L).`);
  endCast();
}

function sellAll() {
  const total = G.caught.reduce((s, c) => s + c.value, 0);
  if (!total) { say('Nothing to sell yet.'); return; }
  G.coins += total;
  G.soldValue += total;
  G.caught = [];
  sfx.coin();
  say(`Sold the catch for ${total} coins. Day total sold: ${G.soldValue} / ${G.goal}.`);
}

function buy(kind) {
  const level = kind === 'rod' ? G.rod : G.line;
  const cost = level * 60;
  if (level >= 5) { say('Already the finest the lagoon sells.'); return; }
  if (G.coins < cost) { say(`Needs ${cost} coins.`); return; }
  G.coins -= cost;
  if (kind === 'rod') G.rod++; else G.line++;
  sfx.coin();
  say(kind === 'rod' ? 'New rod: reels faster, casts steadier.' : 'New line: holds far more tension.');
}

// ---------- update ----------

function update(dt) {
  if (G.msgT > 0) G.msgT -= dt;
  for (const r of G.ripples) { r.r += dt * 46; r.a -= dt * 0.55; }
  G.ripples = G.ripples.filter((r) => r.a > 0 && r.r < r.max + 30);
  for (const p of G.splash) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; p.life -= dt; }
  G.splash = G.splash.filter((p) => p.life > 0);
  if (rng() < dt * 0.7) addRipple(480 + rng() * 720, WATER_Y + 40 + rng() * 210);

  if (G.screen === 'charging') {
    G.power += G.powerDir * dt * 1.15;
    if (G.power >= 1) { G.power = 1; G.powerDir = -1; }
    if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
  }
  if (G.screen === 'flying' && G.bobber) {
    G.bobber.t += dt * 1.7;
    if (G.bobber.t >= 1) landBobber();
  }
  if (G.screen === 'waiting') {
    G.waitT += dt;
    for (const n of G.nibbles) {
      if (Math.abs(G.waitT - n) < dt) { addRipple(G.bobber.x, G.bobber.y); sfx.nibble(); }
    }
    if (G.waitT >= G.biteAt) {
      G.screen = 'bite';
      G.biteWindow = 0.85;
      addRipple(G.bobber.x, G.bobber.y, true);
      sfx.bite();
    }
  }
  if (G.screen === 'bite') {
    G.biteWindow -= dt;
    if (G.biteWindow <= 0) { say('It felt the hook and spat it. Gone.'); endCast(); }
  }
  if (G.screen === 'fight') {
    const f = G.fish;
    G.runT -= dt;
    if (G.runT <= 0) {
      G.runDir = rng() < 0.55 + f.fight * 0.3 ? 1 : 0; // 1 = surging away
      G.runT = G.runDir ? 0.7 + rng() * 1.1 : 0.9 + rng() * 1.4;
      if (G.runDir) addSplash(G.bobber.x, G.bobber.y, 12);
    }
    const reelPower = 9 + G.rod * 3.2;
    if (G.holding) {
      G.dist -= reelPower * dt * (G.runDir ? 0.25 : 1);
      G.tension += dt * (G.runDir ? 0.85 : 0.34) * (0.6 + f.fight);
      G.stamina -= dt * 0.05;
      G.reelTick -= dt;
      if (G.reelTick <= 0) { sfx.reel(); G.reelTick = 0.09; }
    } else {
      G.tension -= dt * 0.85;
      if (G.runDir) G.dist += dt * (10 + f.fight * 16);
      G.stamina -= dt * 0.012;
    }
    G.tension = Math.max(0, G.tension);
    G.dist = Math.max(0, Math.min(120, G.dist));
    G.bobber.x = 380 + G.dist * 7.4;
    G.bobber.y = WATER_Y + 60 + Math.sin(performance.now() / 130) * 7;
    if (rng() < dt * (2 + f.fight * 5)) addRipple(G.bobber.x, G.bobber.y);
    const lineLimit = 0.85 + G.line * 0.22;
    if (G.tension > lineLimit) { snapLine(); return; }
    if (G.dist <= 2 || G.stamina <= 0) landFish();
    else if (G.dist >= 119) { say('It ran to the channel and threw the hook.'); endCast(); }
  }
}

// ---------- drawing ----------

function skyAndWater(t) {
  const [top, mid, low] = phase().sky;
  const sky = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  sky.addColorStop(0, top); sky.addColorStop(0.65, mid); sky.addColorStop(1, low);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, WATER_Y);
  // sun + reflection column
  const sunX = 930, sunY = WATER_Y - 40 - phase().sun * 210;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  glow.addColorStop(0, 'rgba(255,236,190,0.95)');
  glow.addColorStop(0.25, 'rgba(255,205,130,0.55)');
  glow.addColorStop(1, 'rgba(255,205,130,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();
  // far shore hills
  ctx.fillStyle = 'rgba(24,48,58,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, WATER_Y - 34 - Math.sin(x * 0.008 + 2) * 30 - Math.sin(x * 0.02) * 12);
  ctx.lineTo(W, WATER_Y);
  ctx.closePath(); ctx.fill();
  // water
  const water = ctx.createLinearGradient(0, WATER_Y, 0, H);
  water.addColorStop(0, SPOTS[G.spot].tint);
  water.addColorStop(1, '#081c2a');
  ctx.fillStyle = water;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // sun glitter
  ctx.fillStyle = 'rgba(255,220,160,0.5)';
  for (let i = 0; i < 46; i++) {
    const y = WATER_Y + 8 + ((i * 53) % 240);
    const spread = 26 + (y - WATER_Y) * 0.55;
    const x = sunX + Math.sin(i * 12.9898 + t * 1.7) * spread;
    ctx.fillRect(x, y, 14 + (i % 4) * 7, 2.2);
  }
  // wave lines
  ctx.strokeStyle = 'rgba(210,240,245,0.16)';
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 7; row++) {
    const y = WATER_Y + 26 + row * 36;
    ctx.beginPath();
    for (let x = 330; x <= W; x += 26) {
      const yy = y + Math.sin(x * 0.02 + t * 1.4 + row * 1.7) * 3;
      if (x === 330) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // spot scenery
  drawSpotScenery(t);
  // ripples + splash
  for (const r of G.ripples) {
    ctx.strokeStyle = `rgba(220,245,250,${Math.max(0, r.a)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(235,250,255,0.9)';
  for (const p of G.splash) { ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2); ctx.fill(); }
}

function drawSpotScenery(t) {
  const spot = SPOTS[G.spot].id;
  ctx.strokeStyle = 'rgba(16,52,40,0.9)';
  if (spot === 'reeds' || spot === 'mangrove') {
    ctx.lineWidth = 4;
    for (let i = 0; i < 26; i++) {
      const x = 1120 + (i % 9) * 18 + Math.sin(i * 7) * 8;
      const hgt = 90 + (i * 37) % 110;
      ctx.beginPath();
      ctx.moveTo(x, WATER_Y + 70);
      ctx.quadraticCurveTo(x + Math.sin(t + i) * 6, WATER_Y + 70 - hgt * 0.6, x + Math.sin(t * 1.3 + i) * 11, WATER_Y + 70 - hgt);
      ctx.stroke();
    }
  }
  if (spot === 'wreck') {
    ctx.fillStyle = 'rgba(38,30,24,0.95)';
    ctx.save();
    ctx.translate(1010, WATER_Y + 26);
    ctx.rotate(-0.16);
    ctx.fillRect(-120, -16, 240, 30);
    ctx.fillRect(30, -120, 12, 110);
    ctx.beginPath(); ctx.moveTo(42, -118); ctx.lineTo(118, -34); ctx.lineTo(42, -34); ctx.closePath();
    ctx.fillStyle = 'rgba(210,200,180,0.5)'; ctx.fill();
    ctx.restore();
  }
  if (spot === 'channel') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(1086, WATER_Y - 6, 8, 26);
    ctx.fillStyle = '#c94f3d';
    ctx.beginPath(); ctx.arc(1090, WATER_Y - 12, 9, 0, Math.PI * 2); ctx.fill();
  }
}

function drawAnglerAndRod(t) {
  // dock
  ctx.fillStyle = '#4a3826';
  ctx.fillRect(0, WATER_Y + 96, 400, 16);
  ctx.fillStyle = '#3a2c1e';
  for (let x = 16; x < 400; x += 64) ctx.fillRect(x, WATER_Y + 96, 12, 90);
  ctx.fillStyle = '#5d4832';
  for (let x = 0; x < 400; x += 52) ctx.fillRect(x, WATER_Y + 96, 48, 5);
  // angler silhouette
  const ax = 300, ay = WATER_Y + 96;
  ctx.strokeStyle = '#14202a';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax - 4, ay - 74); ctx.stroke(); // legs+torso
  ctx.beginPath(); ctx.moveTo(ax - 4, ay - 70); ctx.lineTo(ax + 34, ay - 46); ctx.stroke(); // arm
  ctx.fillStyle = '#14202a';
  ctx.beginPath(); ctx.arc(ax - 6, ay - 92, 15, 0, Math.PI * 2); ctx.fill(); // head
  ctx.fillRect(ax - 30, ay - 102, 50, 7); // hat brim
  // rod, bent by tension
  const bend = G.screen === 'fight' ? G.tension * 60 : G.screen === 'charging' ? G.power * 26 : 8;
  const tipX = ax + 150, tipY = ay - 190 + bend;
  ctx.strokeStyle = '#241a10';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(ax + 26, ay - 52);
  ctx.quadraticCurveTo(ax + 105, ay - 168 + bend * 0.4, tipX, tipY);
  ctx.stroke();
  return { tipX, tipY };
}

function drawLineAndBobber(tip, t) {
  if (!G.bobber) return;
  let bx = G.bobber.x, by = G.bobber.y;
  if (G.screen === 'flying') {
    const k = G.bobber.t;
    bx = G.bobber.fromX + (G.bobber.x - G.bobber.fromX) * k;
    by = G.bobber.fromY + (G.bobber.y - G.bobber.fromY) * k - Math.sin(k * Math.PI) * 190;
  }
  if (G.screen === 'waiting') by += Math.sin(t * 2.2) * 2.5;
  if (G.screen === 'bite') by += 13; // dunked
  ctx.strokeStyle = 'rgba(240,248,250,0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(tip.tipX, tip.tipY);
  const sag = G.screen === 'fight' ? 6 : 46;
  ctx.quadraticCurveTo((tip.tipX + bx) / 2, Math.max(tip.tipY, by) + sag, bx, by);
  ctx.stroke();
  // bobber
  ctx.fillStyle = '#d8433a';
  ctx.beginPath(); ctx.arc(bx, by, 8, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#f4f1e6';
  ctx.beginPath(); ctx.arc(bx, by, 8, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.arc(bx, by, 8, 0, Math.PI * 2); ctx.stroke();
  if (G.screen === 'fight' && G.fish) {
    const size = 46 + G.fishWeight * 7;
    drawFish(ctx, G.fish, bx - 8, by + 26, Math.min(150, size), 1, Math.sin(t * 9) * 0.16);
  }
  if (G.screen === 'bite') {
    ctx.fillStyle = '#ffe27a';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', bx, by - 34);
  }
}

function panel(x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(8,22,32,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(240,220,170,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawHud() {
  panel(18, 16, 430, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f5e7c8';
  ctx.font = 'bold 25px Georgia, serif';
  ctx.fillText('LAST LIGHT LAGOON', 36, 50);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#cfe3e8';
  ctx.fillText(`Day ${G.day} · ${phase().label} · ${SPOTS[G.spot].name}`, 36, 78);
  const held = G.caught.reduce((s, c) => s + c.value, 0);
  ctx.fillText(`Coins ${G.coins} · Caught ${G.caught.length} (${held}c held) · Sold ${G.soldValue}/${G.goal}c`, 36, 103);

  // spot + bait bar
  panel(18, H - 104, 760, 88);
  ctx.font = 'bold 16px Georgia, serif';
  SPOTS.forEach((s, i) => {
    const x = 36 + i * 168;
    ctx.fillStyle = i === G.spot ? '#ffe27a' : '#9fc3cc';
    ctx.fillText(`${i + 1} ${s.name}`, x, H - 70);
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = '#7fa3ad';
    ctx.fillText(s.note, x, H - 50);
    ctx.font = 'bold 16px Georgia, serif';
  });
  ctx.fillStyle = '#f5e7c8';
  ctx.fillText(`Bait (B): ${BAITS[G.bait].name}${BAITS[G.bait].cost ? ` ${BAITS[G.bait].cost}c` : ''}`, 36, H - 26);
  ctx.fillStyle = '#9fc3cc';
  ctx.font = '14px Georgia, serif';
  ctx.fillText('Hold SPACE: cast / reel · L: log & shop · M: mute', 330, H - 26);

  if (G.msgT > 0 && G.msg) {
    ctx.font = 'italic 21px Georgia, serif';
    const w = ctx.measureText(G.msg).width + 44;
    panel((W - w) / 2, 132, w, 44, 0.78);
    ctx.fillStyle = '#ffeec4';
    ctx.textAlign = 'center';
    ctx.fillText(G.msg, W / 2, 161);
    ctx.textAlign = 'left';
  }
}

function drawPowerAndTension() {
  if (G.screen === 'charging') {
    panel(880, 150, 330, 74);
    ctx.fillStyle = '#f5e7c8';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText('CAST POWER — release to throw', 900, 180);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(900, 192, 290, 16);
    const grad = ctx.createLinearGradient(900, 0, 1190, 0);
    grad.addColorStop(0, '#7fc46a'); grad.addColorStop(0.7, '#e8c84a'); grad.addColorStop(1, '#d8433a');
    ctx.fillStyle = grad;
    ctx.fillRect(900, 192, 290 * G.power, 16);
  }
  if (G.screen === 'fight') {
    panel(820, 188, 420, 140);
    ctx.fillStyle = '#f5e7c8';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText(`${G.fish.name} — ${G.fishWeight.toFixed(2)} kg`, 842, 220);
    ctx.font = '15px Georgia, serif';
    ctx.fillStyle = G.runDir ? '#ff9a7a' : '#a8d8a8';
    ctx.fillText(G.runDir ? 'IT RUNS! Ease off or the line snaps.' : 'It rests — reel now (hold SPACE).', 842, 244);
    // tension bar with snap zone
    const limit = 0.85 + G.line * 0.22;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(842, 268, 376, 15);
    ctx.fillStyle = G.tension > limit * 0.8 ? '#d8433a' : G.tension > limit * 0.55 ? '#e8c84a' : '#7fc46a';
    ctx.fillRect(842, 268, 376 * Math.min(1, G.tension / limit), 15);
    ctx.fillStyle = '#cfe3e8';
    ctx.font = '13px Georgia, serif';
    ctx.fillText('LINE TENSION', 842, 262);
    ctx.fillText(`Distance ${Math.round(G.dist)} m · fish stamina ${Math.round(G.stamina * 100)}%`, 842, 306);
  }
}

function drawTitle() {
  panel(300, 108, 680, 430, 0.86);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('LAST LIGHT', W / 2, 196);
  ctx.fillText('LAGOON', W / 2, 258);
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillStyle = '#cfe3e8';
  ctx.fillText('Read the water. Nibbles lie; the dunk tells the truth.', W / 2, 302);
  ctx.font = '18px Georgia, serif';
  ctx.fillText('1–4 choose a spot · B bait · hold SPACE to cast, release to throw', W / 2, 352);
  ctx.fillText('Strike on the dunk, then reel — but ease off when the fish runs.', W / 2, 382);
  ctx.fillText('Sell the catch in the log (L), upgrade rod & line, make 300 coins.', W / 2, 412);
  ctx.fillStyle = '#ffe27a';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('Press SPACE to fish', W / 2, 478);
  ctx.textAlign = 'left';
}

function drawCaught(t) {
  panel(760, 120, 460, 330, 0.9);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe27a';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('CAUGHT!', 990, 172);
  drawFish(ctx, G.fish, 990, 262, Math.min(240, 90 + G.fishWeight * 13), 1, Math.sin(t * 6) * 0.07);
  ctx.fillStyle = '#f5e7c8';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText(G.fish.name, 990, 356);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#cfe3e8';
  const value = Math.max(1, Math.round(G.fishWeight * G.fish.value));
  ctx.fillText(`${G.fishWeight.toFixed(2)} kg · ${G.fish.rarity} · worth ${value} coins`, 990, 386);
  ctx.fillText(`Catch #${G.caught.length} today — SPACE to cast again, L for the log`, 990, 420);
  ctx.textAlign = 'left';
}

function drawLog() {
  panel(240, 60, 800, 600, 0.94);
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 32px Georgia, serif';
  ctx.fillText("THE DAY'S LOG & TACKLE SHOP", 280, 112);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#cfe3e8';
  const held = G.caught.reduce((s, c) => s + c.value, 0);
  ctx.fillText(`Coins ${G.coins} · sold today ${G.soldValue} / ${G.goal} · best: ${G.best ? `${G.best.name} ${G.best.weight.toFixed(2)}kg (${G.best.value}c)` : '—'}`, 280, 142);
  ctx.fillStyle = '#f5e7c8';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText(`Creel (${G.caught.length} fish, ${held} coins held)`, 280, 182);
  ctx.font = '16px Georgia, serif';
  if (!G.caught.length) {
    ctx.fillStyle = '#8fb2bc';
    ctx.fillText('Empty. The lagoon is waiting.', 280, 212);
  }
  G.caught.slice(-9).forEach((c, i) => {
    const y = 212 + i * 27;
    ctx.fillStyle = c.rarity === 'legendary' ? '#ffe27a' : c.rarity === 'rare' ? '#a8d8f0' : '#dcebee';
    ctx.fillText(`${c.name}`, 280, y);
    ctx.fillText(`${c.weight.toFixed(2)} kg`, 560, y);
    ctx.fillText(`${c.spot} · ${c.phase}`, 680, y);
    ctx.fillText(`${c.value}c`, 940, y);
  });
  const shopY = 212 + Math.max(1, Math.min(9, G.caught.length)) * 27 + 26;
  ctx.fillStyle = '#f5e7c8';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('Shop', 280, shopY);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#dcebee';
  ctx.fillText(`[S] Sell the whole creel — ${held} coins`, 280, shopY + 34);
  ctx.fillText(`[R] Rod level ${G.rod} → ${G.rod + 1} — ${G.rod >= 5 ? 'finest owned' : `${G.rod * 60} coins`} (reels faster)`, 280, shopY + 64);
  ctx.fillText(`[N] Line level ${G.line} → ${G.line + 1} — ${G.line >= 5 ? 'finest owned' : `${G.line * 60} coins`} (holds more tension)`, 280, shopY + 94);
  ctx.fillStyle = '#8fb2bc';
  ctx.fillText('Species guide: tarpon & Old One-Eye run the Deep Channel at dawn/dusk on a lure;', 280, 606);
  ctx.fillText('Moon Koi haunt the Mangroves at dusk; wreck fish want shrimp. Press L to return.', 280, 632);
}

function draw(t) {
  skyAndWater(t);
  const tip = drawAnglerAndRod(t);
  drawLineAndBobber(tip, t);
  drawHud();
  drawPowerAndTension();
  if (G.screen === 'title') drawTitle();
  if (G.screen === 'caught') drawCaught(t);
  if (G.screen === 'log') drawLog();
  if (G.screen === 'idle') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,238,196,0.95)';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('Hold SPACE to cast', 820, 210);
    ctx.textAlign = 'left';
  }
}

// ---------- input ----------

function press() {
  if (G.screen === 'title') { G.screen = 'idle'; sfx.click(); return; }
  if (G.screen === 'caught') { endCast(); return; }
  if (G.screen === 'log') return;
  if (G.screen === 'idle') startCast();
  else if (G.screen === 'waiting' || G.screen === 'bite') strike();
  G.holding = true;
}
function release() {
  G.holding = false;
  if (G.screen === 'charging') releaseCast();
}

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'spacebar') { e.preventDefault(); press(); }
  else if (k >= '1' && k <= '4' && (G.screen === 'idle' || G.screen === 'title')) {
    G.spot = Number(k) - 1; sfx.click();
    say(`${SPOTS[G.spot].name} — ${SPOTS[G.spot].note}.`);
  } else if (k === 'b' && G.screen === 'idle') {
    G.bait = (G.bait + 1) % BAITS.length; sfx.click();
    say(`Bait: ${BAITS[G.bait].name} — ${BAITS[G.bait].note}.`);
  } else if (k === 'l' && (G.screen === 'idle' || G.screen === 'log' || G.screen === 'caught')) {
    G.screen = G.screen === 'log' ? 'idle' : 'log'; sfx.click();
  } else if (k === 'm') { setMuted(!isMuted()); say(isMuted() ? 'Muted.' : 'Sound on.'); }
  else if (G.screen === 'log' && k === 's') sellAll();
  else if (G.screen === 'log' && k === 'r') buy('rod');
  else if (G.screen === 'log' && k === 'n') buy('line');
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ') { e.preventDefault(); release(); }
});
canvas.addEventListener('mousedown', press);
window.addEventListener('mouseup', release);

// ---------- screenshot presets (?shot=title|fight|caught|log) ----------

function preset(name) {
  if (name === 'title') { G.screen = 'title'; G.phase = 2; }
  if (name === 'fight') {
    G.screen = 'fight'; G.phase = 0; G.spot = 1; G.bait = 2;
    G.fish = SPECIES.find((s) => s.name === 'Silver Tarpon');
    G.fishWeight = 8.4; G.dist = 62; G.tension = 0.62; G.stamina = 0.72; G.runDir = 1;
    G.bobber = { x: 380 + 62 * 7.4, y: WATER_Y + 70, t: 1 };
    G.coins = 128; G.soldValue = 145;
    G.caught = [
      { name: 'Reed Perch', weight: 0.9, value: 13, rarity: 'common', spot: 'Reed Beds', phase: 'Dawn' },
      { name: 'Lagoon Bream', weight: 1.6, value: 29, rarity: 'common', spot: 'Reed Beds', phase: 'Dawn' },
      { name: 'Brass Snapper', weight: 2.2, value: 75, rarity: 'uncommon', spot: 'Sunken Wreck', phase: 'Midday' },
    ];
    say('Silver Tarpon on! Hold SPACE to reel — ease off when it runs.');
  }
  if (name === 'caught') {
    G.screen = 'caught'; G.phase = 2; G.spot = 3; G.bait = 0;
    G.fish = SPECIES.find((s) => s.name === 'Moon Koi');
    G.fishWeight = 1.85; G.coins = 96; G.soldValue = 210;
    G.caught = [
      { name: 'Mudskipper', weight: 0.4, value: 8, rarity: 'common', spot: 'Mangroves', phase: 'Midday' },
      { name: 'Mangrove Jack', weight: 3.1, value: 99, rarity: 'rare', spot: 'Mangroves', phase: 'Last light' },
      { name: 'Moon Koi', weight: 1.85, value: 167, rarity: 'rare', spot: 'Mangroves', phase: 'Last light' },
    ];
    G.best = G.caught[2];
    G.bobber = { x: 430, y: WATER_Y + 44, t: 1 };
  }
  if (name === 'log') {
    preset('caught');
    G.screen = 'log';
    G.caught.push(
      { name: 'Channel Catfish', weight: 5.6, value: 90, rarity: 'uncommon', spot: 'Deep Channel', phase: 'Last light' },
      { name: 'Wreck Grouper', weight: 3.4, value: 88, rarity: 'uncommon', spot: 'Sunken Wreck', phase: 'Midday' },
      { name: 'Glass Minnow', weight: 0.2, value: 2, rarity: 'common', spot: 'Reed Beds', phase: 'Dawn' },
    );
  }
}
preset(params.get('shot') || '');

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!params.get('shot')) update(dt);
  else if (G.msgT > 0) { /* keep preset message visible */ }
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
