// log.js — the survey log and the mission tally: every discovery recorded,
// credits and score tracked, the end-of-mission summary built from them.
// One clear job: remember what was found and what it is worth.

export function createLog() {
  return {
    entries: [],          // { time, name, find, reward, rarity, blurb, kind }
    credits: 0,
    finds: 0,
    damageTaken: 0,
  };
}

export function addDiscovery(log, found, clockLeft) {
  log.entries.unshift({
    time: clockLeft,
    name: found.name,
    find: found.find,
    reward: found.reward,
    rarity: found.rarity,
    blurb: found.blurb,
    kind: found.kind,
  });
  log.entries = log.entries.slice(0, 9);
  log.credits += found.reward;
  log.finds += 1;
}

// Docking bonus: returning to home base with a full log banks extra credits.
export function bankBonus(log, totalFinds) {
  const completion = totalFinds > 0 ? log.finds / totalFinds : 0;
  return Math.round(150 * completion);
}

export function missionScore(log, hull, totalFinds) {
  return log.credits + Math.round(hull) + bankBonus(log, totalFinds);
}

export function missionSummary(log, hull, totalFinds, clockLeft, returnedHome) {
  const bonus = returnedHome ? bankBonus(log, totalFinds) : 0;
  return {
    finds: log.finds,
    totalFinds,
    credits: log.credits,
    hull: Math.round(hull),
    bonus,
    score: log.credits + Math.round(hull) + bonus,
    clockLeft: Math.max(0, Math.round(clockLeft)),
    returnedHome,
    headline: returnedHome
      ? 'SURVEY COMPLETE — YOU CAME HOME'
      : 'MISSION CLOCK EXPIRED',
  };
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}
