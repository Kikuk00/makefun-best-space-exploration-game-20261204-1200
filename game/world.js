// world.js — the star map: seeded generation of planets, anomaly sites,
// asteroid fields and fuel stations, plus the discovery each body hides.
// One clear job: build the map and describe what is in it. Nothing draws here.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const WORLD_W = 6000;
export const WORLD_H = 4200;
export const HOME = { x: 500, y: 2100 };

// Original planet names, palettes and the find each one hides.
// Rarity (and reward) grows with distance from home base: the map rewards going further.
const PLANET_DEFS = [
  { name: 'Vermilion Drift', kind: 'planet', color: '#c65a3c', dark: '#7e2f1c', accent: '#ffb37a', r: 92,  find: 'Helium-3 vents',        reward: 40,  rarity: 'common',    blurb: 'Rich gas vents bubble from cracked basalt plains.' },
  { name: 'Thessaly Blue',   kind: 'planet', color: '#3f7fd0', dark: '#1d4376', accent: '#9fd0ff', r: 110, find: 'Tidal power cache',    reward: 55,  rarity: 'common',    blurb: 'An abandoned tide-generator still hums under the ice.' },
  { name: 'Kestrel Mire',    kind: 'planet', color: '#5da24a', dark: '#2c5423', accent: '#c8f09a', r: 84,  find: 'Spore garden',          reward: 70,  rarity: 'common',    blurb: 'Bioluminescent spores carpet the swamp shallows.' },
  { name: 'Aurelia Ring',    kind: 'planet', color: '#d9a441', dark: '#8a5c17', accent: '#ffe9a8', r: 98,  find: 'Ring-miner wreck',      reward: 90,  rarity: 'uncommon',  ring: true, blurb: 'A wrecked ore-hauler drifts inside the ring plane.' },
  { name: 'Pale Choir',      kind: 'planet', color: '#b8c4d4', dark: '#5d6b80', accent: '#ffffff', r: 78,  find: 'Choir crystals',        reward: 120, rarity: 'uncommon',  blurb: 'Crystals that sing when the wind crosses them.' },
  { name: 'Ember Hollow',    kind: 'planet', color: '#8a2f4d', dark: '#4a1226', accent: '#ff8fb0', r: 104, find: 'Magma-forged alloy',    reward: 150, rarity: 'rare',      blurb: 'Alloy cooled in a lava tube — stronger than hull steel.' },
  { name: 'Nadir Deep',      kind: 'planet', color: '#4a3f8f', dark: '#241d52', accent: '#b9a8ff', r: 88,  find: 'Sunken archive',        reward: 200, rarity: 'rare',      blurb: 'A drowned library keeps star charts no one has read.' },
  { name: 'The Last Lantern',kind: 'planet', color: '#e8e0c8', dark: '#8f8468', accent: '#fffbe8', r: 72,  find: 'Lantern beacon',        reward: 280, rarity: 'legendary', blurb: 'A beacon older than the chart itself, still lit.' },
];

const SITE_DEFS = [
  { name: 'Derelict SS Merrow',   kind: 'derelict', color: '#9aa7b8', find: 'Crew manifest + salvage', reward: 110, rarity: 'uncommon', blurb: 'Her log ends mid-sentence. Her cargo does not.' },
  { name: 'The Hollow Choir',     kind: 'anomaly',  color: '#c98cff', find: 'Signal artifact',        reward: 180, rarity: 'rare',      blurb: 'A signal that answers back in your own voice.' },
  { name: 'Vesper Nebula',        kind: 'nebula',   color: '#ff7ad9', find: 'Nebula bloom sample',    reward: 140, rarity: 'rare',      blurb: 'Gas that glows when you fly through it.' },
  { name: 'Tomb of Keth',         kind: 'derelict', color: '#d8c27a', find: 'Keth star-map',          reward: 260, rarity: 'legendary', blurb: 'A tomb-ship carrying a map of stars that are not there yet.' },
  { name: 'Wreck of the Gull',    kind: 'derelict', color: '#7fb8a0', find: 'Gull black box',         reward: 90,  rarity: 'uncommon', blurb: 'The black box survived. The crew did not.' },
];

const RARITY_COLOR = {
  common: '#9fd0a0', uncommon: '#7fc4ff', rare: '#c98cff', legendary: '#ffd75e',
};

export function rarityColor(rarity) { return RARITY_COLOR[rarity] || '#ffffff'; }

// Fixed hand-placed layout (seeded jitter only) so the map reads well in every
// screenshot: near bodies are easy, the legendary finds sit at the far edge.
const PLANET_SPOTS = [
  [1050, 1500], [1500, 2600], [2050, 1150], [2650, 2900],
  [3300, 1750], [3950, 900],  [4500, 2500], [5300, 1500],
];
const SITE_SPOTS = [
  [1250, 3300], [2400, 3400], [3100, 700], [4800, 3300], [5450, 800],
];
const STATION_SPOTS = [
  [1850, 2100], [4100, 2050],
];
const FIELD_SPOTS = [
  [1750, 1900, 260], [3600, 1500, 300], [4900, 2100, 280],
];

export function buildWorld(seed) {
  const rand = mulberry32(seed);
  const jitter = (v) => (rand() - 0.5) * 140;

  const planets = PLANET_DEFS.map((def, i) => {
    const [x, y] = PLANET_SPOTS[i];
    return {
      ...def,
      x: x + jitter(0), y: y + jitter(0),
      scanned: false, scanProgress: 0,
      craters: Array.from({ length: 7 }, () => ({
        dx: (rand() - 0.5) * def.r * 1.2,
        dy: (rand() - 0.5) * def.r * 1.2,
        r: 4 + rand() * def.r * 0.14,
      })),
      bands: Array.from({ length: 4 }, () => ({
        y: (rand() - 0.5) * def.r * 1.4, h: 4 + rand() * 10, a: 0.10 + rand() * 0.16,
      })),
    };
  });

  const sites = SITE_DEFS.map((def, i) => {
    const [x, y] = SITE_SPOTS[i];
    return {
      ...def, x: x + jitter(0), y: y + jitter(0),
      r: 46, scanned: false, scanProgress: 0, spin: rand() * Math.PI * 2,
    };
  });

  const stations = STATION_SPOTS.map(([x, y], i) => ({
    name: i === 0 ? 'Waystation Halcyon' : 'Waystation Meridian',
    kind: 'station', x, y, r: 54,
  }));

  const asteroids = [];
  for (const [cx, cy, rad] of FIELD_SPOTS) {
    const count = 16;
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * rad;
      asteroids.push({
        x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d,
        r: 10 + rand() * 22, spin: rand() * Math.PI * 2,
        vx: (rand() - 0.5) * 6, vy: (rand() - 0.5) * 6,
      });
    }
  }

  // Background stars, in three parallax layers.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 130; i++) {
      stars.push({
        x: rand() * WORLD_W, y: rand() * WORLD_H,
        r: 0.6 + rand() * (1.6 - layer * 0.4),
        layer, tw: rand() * Math.PI * 2,
      });
    }
  }

  // Nebula clouds for depth.
  const nebulae = [
    { x: 1400, y: 800, r: 700, color: '64, 80, 180' },
    { x: 4200, y: 3200, r: 800, color: '150, 60, 140' },
    { x: 5200, y: 700, r: 600, color: '40, 120, 130' },
    { x: 800, y: 3400, r: 650, color: '170, 90, 50' },
  ];

  return {
    seed, planets, sites, stations, asteroids, stars, nebulae,
    bodies: [...planets, ...sites],
    totalFinds: planets.length + sites.length,
  };
}

// Distance from home base, used for "further is richer" hints and the log.
export function distanceFromHome(body) {
  return Math.hypot(body.x - HOME.x, body.y - HOME.y);
}

export function nearestUnscannedBody(world, x, y, maxDist) {
  let best = null; let bestD = maxDist;
  for (const body of world.bodies) {
    if (body.scanned) continue;
    const d = Math.hypot(body.x - x, body.y - y) - body.r;
    if (d < bestD) { bestD = d; best = body; }
  }
  return best;
}
