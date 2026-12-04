// scan.js — the survey scan: hold SCAN near a body, the ring fills, and the
// discovery lands in the log with credits. Scanning costs fuel and time,
// so every scan is a small decision. One clear job: scan progress + discovery.

import { SHIP } from './ship.js';

export const SCAN_RANGE = 260;   // px from the body's edge
export const SCAN_RATE = 0.42;   // progress per second while in range

// The body currently in scan range, or null. Prefers the nearest unscanned one.
export function scanTarget(world, ship) {
  let best = null; let bestD = Infinity;
  for (const body of world.bodies) {
    if (body.scanned) continue;
    const d = Math.hypot(body.x - ship.x, body.y - ship.y) - body.r;
    if (d < SCAN_RANGE && d < bestD) { bestD = d; best = body; }
  }
  return best;
}

// Advance one tick. Returns an event object when a scan completes, else null.
// `scanning` is true while the player holds the scan key.
export function updateScan(world, ship, target, scanning, dt, onFound) {
  if (!target || !scanning || ship.dead) {
    // Scan progress decays slowly when you let go — you must commit.
    for (const body of world.bodies) {
      if (!body.scanned && body.scanProgress > 0 && body !== target) {
        body.scanProgress = Math.max(0, body.scanProgress - 0.12 * dt);
      }
    }
    return null;
  }
  if (ship.fuel <= 0) return null;
  ship.fuel = Math.max(0, ship.fuel - SHIP.SCAN_BURN * dt);
  target.scanProgress = Math.min(1, target.scanProgress + SCAN_RATE * dt);
  if (target.scanProgress >= 1) {
    target.scanned = true;
    const found = {
      name: target.name,
      find: target.find,
      reward: target.reward,
      rarity: target.rarity,
      blurb: target.blurb,
      kind: target.kind,
    };
    if (onFound) onFound(found);
    return found;
  }
  return null;
}

// How long a scan takes to finish, for the HUD hint.
export function scanSecondsLeft(target) {
  return Math.max(0, (1 - target.scanProgress) / SCAN_RATE);
}
