// The lagoon's fish and fishing spots. Every species has a home depth, a
// favourite spot and bait, a time of day it feeds, and a fighting temper:
// how hard it runs, how often it surges, and how much line it can take.

export const SPOTS = [
  { id: 'reeds',    name: 'Reed Beds',    depth: 0.25, tint: '#1d5c4d', note: 'shallow, busy, forgiving' },
  { id: 'channel',  name: 'Deep Channel', depth: 0.85, tint: '#123a5e', note: 'big fish, long runs' },
  { id: 'wreck',    name: 'Sunken Wreck', depth: 0.6,  tint: '#274b57', note: 'snags and treasure' },
  { id: 'mangrove', name: 'Mangroves',    depth: 0.45, tint: '#14532d', note: 'shade hunters at dusk' },
];

export const BAITS = [
  { id: 'worm',   name: 'Worm',   cost: 0, note: 'everything nibbles' },
  { id: 'shrimp', name: 'Shrimp', cost: 3, note: 'bottom feeders love it' },
  { id: 'lure',   name: 'Lure',   cost: 6, note: 'predators strike it' },
];

// weight in kg [min,max], value = coins per kg, fight 0..1
export const SPECIES = [
  { name: 'Glass Minnow',   spot: 'reeds',    bait: 'worm',   time: 'any',   depth: 0.2, weight: [0.05, 0.3],  value: 8,   fight: 0.08, body: '#bfe3ea', fin: '#7fb6c4', stripe: '#e8f7fa', rarity: 'common' },
  { name: 'Reed Perch',     spot: 'reeds',    bait: 'worm',   time: 'dawn',  depth: 0.3, weight: [0.3, 1.2],   value: 14,  fight: 0.25, body: '#7fae56', fin: '#4c7a34', stripe: '#3d6128', rarity: 'common' },
  { name: 'Mudskipper',     spot: 'mangrove', bait: 'worm',   time: 'day',   depth: 0.15, weight: [0.1, 0.5],  value: 20,  fight: 0.18, body: '#9a7b4f', fin: '#6e5636', stripe: '#57432a', rarity: 'common' },
  { name: 'Lagoon Bream',   spot: 'reeds',    bait: 'shrimp', time: 'day',   depth: 0.45, weight: [0.5, 2.0],  value: 18,  fight: 0.35, body: '#c9a86a', fin: '#96793f', stripe: '#7a5f30', rarity: 'common' },
  { name: 'Channel Catfish',spot: 'channel',  bait: 'shrimp', time: 'dusk',  depth: 0.9, weight: [2.0, 9.0],   value: 16,  fight: 0.62, body: '#5b6b7a', fin: '#3c4956', stripe: '#2e3944', rarity: 'uncommon' },
  { name: 'Silver Tarpon',  spot: 'channel',  bait: 'lure',   time: 'dawn',  depth: 0.5, weight: [3.0, 14.0],  value: 30,  fight: 0.85, body: '#d7e6ea', fin: '#93aeb8', stripe: '#a9c4cd', rarity: 'rare' },
  { name: 'Wreck Grouper',  spot: 'wreck',    bait: 'shrimp', time: 'any',   depth: 0.7, weight: [1.5, 7.0],   value: 26,  fight: 0.58, body: '#8a5a44', fin: '#5f3c2b', stripe: '#4a2e20', rarity: 'uncommon' },
  { name: 'Brass Snapper',  spot: 'wreck',    bait: 'lure',   time: 'day',   depth: 0.55, weight: [0.8, 3.5],  value: 34,  fight: 0.5,  body: '#c97e4a', fin: '#96552a', stripe: '#7c421f', rarity: 'uncommon' },
  { name: 'Mangrove Jack',  spot: 'mangrove', bait: 'lure',   time: 'dusk',  depth: 0.4, weight: [1.0, 5.0],   value: 32,  fight: 0.72, body: '#6d8f5a', fin: '#47663a', stripe: '#38512e', rarity: 'rare' },
  { name: 'Moon Koi',       spot: 'mangrove', bait: 'worm',   time: 'dusk',  depth: 0.35, weight: [0.8, 2.5],  value: 90,  fight: 0.4,  body: '#f2e3c8', fin: '#d98a4b', stripe: '#c96a2e', rarity: 'rare' },
  { name: 'Old One-Eye',    spot: 'channel',  bait: 'lure',   time: 'dusk',  depth: 0.8, weight: [12.0, 22.0], value: 55,  fight: 1.0,  body: '#4a5d68', fin: '#2f3e47', stripe: '#22303a', rarity: 'legendary' },
  { name: 'Sunken Boot',    spot: 'wreck',    bait: 'worm',   time: 'any',   depth: 0.65, weight: [0.4, 0.9],   value: 2,   fight: 0.05, body: '#6b5138', fin: '#4c3826', stripe: '#3a2b1d', rarity: 'junk' },
];

// Pick a fish for a cast: spot, bait, time of day and cast depth all matter.
export function pickFish(rng, spotId, baitId, phase, castDepth) {
  let total = 0;
  const weighted = SPECIES.map((s) => {
    let w = s.rarity === 'legendary' ? 0.6 : s.rarity === 'rare' ? 4 : s.rarity === 'uncommon' ? 10 : 22;
    if (s.spot === spotId) w *= 3.2;
    if (s.bait === baitId) w *= 2.4;
    if (s.time === phase) w *= 2.2; else if (s.time !== 'any') w *= 0.45;
    w *= Math.max(0.15, 1 - Math.abs(s.depth - castDepth) * 1.6);
    total += w;
    return [s, w];
  });
  let roll = rng() * total;
  for (const [s, w] of weighted) { roll -= w; if (roll <= 0) return s; }
  return SPECIES[0];
}

export function rollWeight(rng, species) {
  const [lo, hi] = species.weight;
  const t = Math.pow(rng(), 1.6); // most fish are modest; trophies are earned
  return Math.round((lo + (hi - lo) * t) * 100) / 100;
}

// Draw one fish, side on, facing left, centred at (x, y). size = body length.
export function drawFish(ctx, species, x, y, size, flip = 1, wiggle = 0) {
  const w = size, h = size * 0.42;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);
  ctx.rotate(wiggle);
  // tail
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(w * 0.38, 0);
  ctx.lineTo(w * 0.62, -h * 0.62);
  ctx.lineTo(w * 0.58, 0);
  ctx.lineTo(w * 0.62, h * 0.62);
  ctx.closePath(); ctx.fill();
  // body
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, species.body);
  grad.addColorStop(1, species.fin);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  ctx.quadraticCurveTo(-w * 0.15, -h * 0.62, w * 0.42, -h * 0.18);
  ctx.quadraticCurveTo(w * 0.48, 0, w * 0.42, h * 0.18);
  ctx.quadraticCurveTo(-w * 0.15, h * 0.62, -w / 2, 0);
  ctx.fill();
  // stripes
  ctx.strokeStyle = species.stripe;
  ctx.lineWidth = Math.max(1.5, size * 0.035);
  ctx.globalAlpha = 0.55;
  for (const fx of [-0.08, 0.1, 0.26]) {
    ctx.beginPath();
    ctx.moveTo(w * fx, -h * 0.42);
    ctx.quadraticCurveTo(w * (fx + 0.06), 0, w * fx, h * 0.42);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // dorsal fin
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-w * 0.05, -h * 0.45);
  ctx.quadraticCurveTo(w * 0.12, -h * 0.85, w * 0.3, -h * 0.35);
  ctx.closePath(); ctx.fill();
  // gill + eye
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = Math.max(1, size * 0.02);
  ctx.beginPath(); ctx.arc(-w * 0.28, 0, h * 0.34, -1.1, 1.1); ctx.stroke();
  ctx.fillStyle = '#10181d';
  ctx.beginPath(); ctx.arc(-w * 0.38, -h * 0.12, Math.max(1.6, size * 0.035), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(-w * 0.39, -h * 0.16, Math.max(0.7, size * 0.014), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
