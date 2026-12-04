// shots.js — deterministic screenshot setups, driven by ?shot= in the URL.
// This only sets up a state; the game still renders itself, and normal play
// never reads the query. One clear job: stage the four showcase frames.

import { HOME, WORLD_W, WORLD_H } from './world.js';
import { addDiscovery } from './log.js';

const STAGED_FINDS = [
  { name: 'Vermilion Drift', find: 'Helium-3 vents', reward: 40, rarity: 'common', blurb: 'Rich gas vents bubble from cracked basalt plains.', kind: 'planet' },
  { name: 'Thessaly Blue', find: 'Tidal power cache', reward: 55, rarity: 'common', blurb: 'An abandoned tide-generator still hums under the ice.', kind: 'planet' },
  { name: 'Kestrel Mire', find: 'Spore garden', reward: 70, rarity: 'common', blurb: 'Bioluminescent spores carpet the swamp shallows.', kind: 'planet' },
  { name: 'Aurelia Ring', find: 'Ring-miner wreck', reward: 90, rarity: 'uncommon', blurb: 'A wrecked ore-hauler drifts inside the ring plane.', kind: 'planet' },
  { name: 'Derelict SS Merrow', find: 'Crew manifest + salvage', reward: 110, rarity: 'uncommon', blurb: 'Her log ends mid-sentence. Her cargo does not.', kind: 'derelict' },
  { name: 'Pale Choir', find: 'Choir crystals', reward: 120, rarity: 'uncommon', blurb: 'Crystals that sing when the wind crosses them.', kind: 'planet' },
  { name: 'Vesper Nebula', find: 'Nebula bloom sample', reward: 140, rarity: 'rare', blurb: 'Gas that glows when you fly through it.', kind: 'nebula' },
  { name: 'Ember Hollow', find: 'Magma-forged alloy', reward: 150, rarity: 'rare', blurb: 'Alloy cooled in a lava tube — stronger than hull steel.', kind: 'planet' },
];

export function shotMode() {
  const q = new URLSearchParams(window.location.search);
  return q.get('shot') || '';
}

// Stage a state for a screenshot. `state` is the live game state object.
export function stageShot(state, mode) {
  const { world, ship, log } = state;
  if (mode === 'title') {
    state.screen = 'title';
    state.cam.x = HOME.x - 640; state.cam.y = HOME.y - 400;
    return;
  }
  if (mode === 'flight') {
    // Mid-flight, thrusting toward Aurelia Ring with a scan half done.
    const target = world.planets[3];
    target.scanProgress = 0.62;
    ship.x = target.x - 190; ship.y = target.y + 150;
    ship.vx = 120; ship.vy = -40;
    ship.angle = Math.atan2(target.y - ship.y, target.x - ship.x);
    ship.thrusting = true; ship.flame = 1;
    ship.fuel = 68; ship.hull = 88;
    state.clock = 342;
    state.screen = 'playing';
    state.frozen = true; // hold this exact frame for the screenshot
    state.cam.x = Math.max(0, Math.min(WORLD_W - 1280, ship.x - 640));
    state.cam.y = Math.max(0, Math.min(WORLD_H - 800, ship.y - 400));
    state.scanTarget = target;
    state.scanSecondsLeft = 1;
    addDiscovery(log, STAGED_FINDS[0], state.clock);
    addDiscovery(log, STAGED_FINDS[1], state.clock);
    return;
  }
  if (mode === 'discovery') {
    // A legendary find just landed beside the Tomb of Keth; log full.
    const target = world.sites[3];
    target.scanned = true;
    ship.x = target.x - 160; ship.y = target.y + 120;
    ship.vx = 30; ship.vy = -12;
    ship.angle = Math.atan2(target.y - ship.y, target.x - ship.x);
    ship.fuel = 54; ship.hull = 76;
    state.clock = 218;
    state.screen = 'playing';
    state.frozen = true;
    state.cam.x = Math.max(0, Math.min(WORLD_W - 1280, ship.x - 640));
    state.cam.y = Math.max(0, Math.min(WORLD_H - 800, ship.y - 400));
    for (const f of STAGED_FINDS) addDiscovery(log, f, state.clock);
    state.banner = {
      name: 'Tomb of Keth', find: 'Keth star-map', reward: 260,
      rarity: 'legendary', blurb: 'A tomb-ship carrying a map of stars that are not there yet.',
    };
    state.bannerT = 1;
    return;
  }
  if (mode === 'complete') {
    // Mission-complete tally after a strong run, ship home.
    ship.x = HOME.x + 130; ship.y = HOME.y;
    ship.vx = 0; ship.vy = 0; ship.fuel = 41; ship.hull = 82;
    state.clock = 96;
    state.screen = 'end';
    state.frozen = true;
    state.cam.x = Math.max(0, Math.min(WORLD_W - 1280, ship.x - 640));
    state.cam.y = Math.max(0, Math.min(WORLD_H - 800, ship.y - 400));
    for (const f of STAGED_FINDS) addDiscovery(log, f, state.clock);
    state.summary = {
      finds: 8, totalFinds: world.totalFinds, credits: 880, hull: 82,
      bonus: 92, score: 1054, clockLeft: 96, returnedHome: true,
      headline: 'SURVEY COMPLETE — YOU CAME HOME',
    };
    return;
  }
}
