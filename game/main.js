// main.js — the game loop and state machine: title → playing → end,
// the mission clock, solar flares, camera follow and all the wiring between
// input, ship, scan, log, audio and render. One clear job: run the game.

import { buildWorld, HOME, WORLD_W, WORLD_H } from './world.js';
import { createShip, updateShip, collidePlanets, collideAsteroids, updateDocking, shipSpeed, SHIP } from './ship.js';
import { scanTarget, updateScan, scanSecondsLeft } from './scan.js';
import { createLog, addDiscovery, missionSummary } from './log.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, renderFrame } from './render.js';
import { shotMode, stageShot } from './shots.js';

const SEED = 20261204;
const MISSION_SECONDS = 480;   // 8-minute survey window
const FLARE_EVERY = 75;        // seconds between solar flares
const FLARE_LENGTH = 12;       // seconds a flare lasts
const FLARE_DRAIN = 2.4;       // fuel per second during a flare

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

function createState() {
  const world = buildWorld(SEED);
  return {
    world,
    ship: createShip(),
    log: createLog(),
    screen: 'title',           // title | playing | end
    paused: false,
    frozen: false,             // screenshot modes hold a frame
    time: 0,
    clock: MISSION_SECONDS,
    cam: { x: HOME.x - 640, y: HOME.y - 400 },
    flare: { active: false, nextIn: 45, left: 0 },
    scanTarget: null,
    scanSecondsLeft: 0,
    banner: null,
    bannerT: 0,
    summary: null,
    lastTick: 0,
    launched: false,
  };
}

let state = createState();

function launch() {
  if (state.screen !== 'title') return;
  audio.unlock();
  state.screen = 'playing';
  state.launched = true;
}

function restart() {
  state = createState();
  state.screen = 'playing';
  state.launched = true;
}

input.onLaunch = launch;
input.onRestart = () => { if (state.screen !== 'title') restart(); };
input.onPause = () => { if (state.screen === 'playing') state.paused = !state.paused; };
input.onAnyKey = () => audio.unlock();

function endMission(returnedHome) {
  state.screen = 'end';
  state.summary = missionSummary(state.log, state.ship.hull, state.world.totalFinds, state.clock, returnedHome);
  audio.setThrust(false);
}

function updateFlare(dt) {
  const flare = state.flare;
  if (flare.active) {
    flare.left -= dt;
    state.ship.fuel = Math.max(0, state.ship.fuel - FLARE_DRAIN * dt);
    if (flare.left <= 0) { flare.active = false; flare.nextIn = FLARE_EVERY; }
  } else {
    flare.nextIn -= dt;
    if (flare.nextIn <= 0) {
      flare.active = true; flare.left = FLARE_LENGTH;
      audio.flare();
    }
  }
}

function update(dt) {
  state.time += dt;
  const ship = state.ship;

  if (state.screen === 'title') {
    // Slow drift of the title backdrop across the map.
    state.cam.x = HOME.x - 640 + Math.sin(state.time * 0.05) * 160;
    state.cam.y = HOME.y - 400 + Math.cos(state.time * 0.04) * 90;
    return;
  }
  if (state.screen === 'end' || state.paused || state.frozen) return;

  // Mission clock.
  state.clock -= dt;
  if (state.clock <= 0) { state.clock = 0; endMission(false); return; }

  // Steering: A/D or arrows turn, W thrusts forward, S brakes, mouse holds
  // thrust toward the cursor.
  const mouse = input.mouse;
  const mouseWorld = mouse.down
    ? { x: mouse.x + state.cam.x, y: mouse.y + state.cam.y }
    : null;
  const steerInput = {
    steer: input.steer(),
    thrust: input.thrustKey() || !!mouseWorld,
    toward: mouseWorld,
  };
  updateShip(ship, steerInput, dt);
  if (input.keys.has('down')) {
    // Brake: bleed velocity fast.
    ship.vx *= Math.max(0, 1 - 2.2 * dt);
    ship.vy *= Math.max(0, 1 - 2.2 * dt);
  }
  audio.setThrust(ship.thrusting);

  collidePlanets(ship, state.world);
  const damage = collideAsteroids(ship, state.world, dt);
  if (damage > 0) {
    state.log.damageTaken += damage;
    audio.thud();
  }
  if (ship.dead) { endMission(false); return; }

  const dockName = updateDocking(ship, state.world, dt);
  if (dockName && !state.wasDocked) audio.dock();
  state.wasDocked = !!dockName;

  // Returning home ends the run in triumph only once the survey is done
  // (every site charted) or the clock is nearly out — an early refuel stop
  // at home must never end the mission by accident.
  const surveyDone = state.log.finds >= state.world.totalFinds;
  if (dockName === 'Home Base — Port Meridian' && state.log.finds >= 1 &&
      (surveyDone || state.clock <= 60)) {
    endMission(true);
    return;
  }

  updateFlare(dt);

  // Scanning.
  const target = scanTarget(state.world, ship);
  state.scanTarget = target;
  if (target) state.scanSecondsLeft = scanSecondsLeft(target);
  const found = updateScan(state.world, ship, target, input.scanKey(), dt, (f) => {
    addDiscovery(state.log, f, state.clock);
    state.banner = f; state.bannerT = 3.2;
    audio.discovery();
  });
  if (found) state.scanTarget = null;
  if (target && input.scanKey() && Math.floor(state.time * 4) !== Math.floor((state.time - dt) * 4)) {
    audio.scanTick();
  }
  if (state.bannerT > 0) state.bannerT -= dt;

  // Camera follows the ship, clamped to the world.
  const tx = ship.x - 640, ty = ship.y - 400;
  state.cam.x += (Math.max(0, Math.min(WORLD_W - 1280, tx)) - state.cam.x) * Math.min(1, dt * 4);
  state.cam.y += (Math.max(0, Math.min(WORLD_H - 800, ty)) - state.cam.y) * Math.min(1, dt * 4);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (state.lastTick || now)) / 1000 || 0.016);
  state.lastTick = now;
  if (!state.frozen) update(dt);
  // Click-to-launch on the title screen (canvas click, not a key).
  if (state.screen === 'title' && input.consumeClick()) launch();
  renderFrame(renderer, state);
}

// Screenshot modes: stage a deterministic frame before the loop starts.
const mode = shotMode();
if (mode) stageShot(state, mode);

requestAnimationFrame(frame);
