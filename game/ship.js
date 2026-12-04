// ship.js — the survey ship: Newtonian thrust and drift, fuel burn,
// hull damage, refuel and repair at stations and home base.
// One clear job: how the ship moves and what it costs.

import { WORLD_W, WORLD_H, HOME } from './world.js';

export const SHIP = {
  THRUST: 260,          // px/s^2 while thrusting
  TURN: 4.6,            // rad/s steering
  DRAG: 0.12,           // gentle space drag so drift stays controllable
  FUEL_BURN: 5.2,       // fuel units per second of thrust
  SCAN_BURN: 1.6,       // fuel units per second of scanning
  MAX_FUEL: 100,
  MAX_HULL: 100,
  RADIUS: 16,
};

export function createShip() {
  return {
    x: HOME.x + 130, y: HOME.y,
    vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.MAX_FUEL, hull: SHIP.MAX_HULL,
    thrusting: false, thrustDir: 0,
    flame: 0,            // 0..1 engine flame size (for the renderer)
    docked: false,      // true while parked at a station / home base
    dockName: '',
    dead: false,
  };
}

// Steer + thrust. `steer` is -1/0/1, `thrust` is 0/1, `dt` seconds.
// `toward` (optional world point) turns the nose toward it for mouse thrust.
export function updateShip(ship, input, dt) {
  if (ship.dead) return;
  ship.thrusting = false;

  if (input.toward) {
    const want = Math.atan2(input.toward.y - ship.y, input.toward.x - ship.x);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += Math.max(-SHIP.TURN * dt, Math.min(SHIP.TURN * dt, diff));
  } else if (input.steer !== 0) {
    ship.angle += input.steer * SHIP.TURN * dt;
  }

  const canThrust = ship.fuel > 0;
  if (input.thrust && canThrust) {
    ship.thrusting = true;
    ship.vx += Math.cos(ship.angle) * SHIP.THRUST * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.THRUST * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.FUEL_BURN * dt);
    ship.flame = Math.min(1, ship.flame + dt * 6);
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 5);
  }

  // Drag keeps the drift readable instead of endless.
  const drag = Math.max(0, 1 - SHIP.DRAG * dt);
  ship.vx *= drag; ship.vy *= drag;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft world edge: bounce back instead of a hard wall.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.6; }
  if (ship.x > WORLD_W - 40) { ship.x = WORLD_W - 40; ship.vx = -Math.abs(ship.vx) * 0.6; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.6; }
  if (ship.y > WORLD_H - 40) { ship.y = WORLD_H - 40; ship.vy = -Math.abs(ship.vy) * 0.6; }
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

// Bounce off a planet: no damage, just a nudge (planets are places, not walls).
export function collidePlanets(ship, world) {
  for (const body of world.bodies) {
    if (body.kind === 'planet') {
      const dx = ship.x - body.x, dy = ship.y - body.y;
      const d = Math.hypot(dx, dy);
      const min = body.r + SHIP.RADIUS;
      if (d < min && d > 0.01) {
        const nx = dx / d, ny = dy / d;
        ship.x = body.x + nx * min; ship.y = body.y + ny * min;
        const dot = ship.vx * nx + ship.vy * ny;
        if (dot < 0) { ship.vx -= 2 * dot * nx; ship.vy -= 2 * dot * ny; ship.vx *= 0.6; ship.vy *= 0.6; }
      }
    }
  }
}

// Asteroids hurt. Returns the damage dealt this tick (0 when clear).
export function collideAsteroids(ship, world, dt) {
  let damage = 0;
  for (const rock of world.asteroids) {
    const dx = ship.x - rock.x, dy = ship.y - rock.y;
    const d = Math.hypot(dx, dy);
    const min = rock.r + SHIP.RADIUS;
    if (d < min && d > 0.01) {
      const nx = dx / d, ny = dy / d;
      ship.x = rock.x + nx * min; ship.y = rock.y + ny * min;
      const impact = Math.abs(ship.vx * nx + ship.vy * ny) + 20;
      ship.vx = nx * 60; ship.vy = ny * 60;
      damage += impact * 0.045 * dt * 60;
      if (damage > 0) ship.hull = Math.max(0, ship.hull - damage);
      if (ship.hull <= 0) ship.dead = true;
    }
  }
  return damage;
}

// Docking: slow + close to home base or a station refuels and repairs.
// Returns the dock name, or '' when not docked.
export function updateDocking(ship, world, dt) {
  const speed = shipSpeed(ship);
  const spots = [
    { x: HOME.x, y: HOME.y, r: 120, name: 'Home Base — Port Meridian' },
    ...world.stations.map((s) => ({ x: s.x, y: s.y, r: 130, name: s.name })),
  ];
  for (const spot of spots) {
    const d = Math.hypot(ship.x - spot.x, ship.y - spot.y);
    if (d < spot.r && speed < 90) {
      ship.docked = true; ship.dockName = spot.name;
      ship.fuel = Math.min(SHIP.MAX_FUEL, ship.fuel + 26 * dt);
      ship.hull = Math.min(SHIP.MAX_HULL, ship.hull + 8 * dt);
      return spot.name;
    }
  }
  ship.docked = false; ship.dockName = '';
  return '';
}
