# Starlight Cartographer

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Kikuk00/makefun-best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Kikuk00/makefun-best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A 2D canvas space exploration game for the make.fun "Make the best space
exploration game" bounty. Original art, names and sounds — no libraries, no
network, no build step.

## The game

You pilot a survey ship across a procedurally-seeded star map. Fly with
Newtonian thrust and drift, manage fuel, and hold SCAN near planets and
anomaly sites to reveal what each one hides — resources, artifacts,
derelicts, hazards. Rarer finds lie further from Home Base. Dock at
Waystations or Home Base to refuel and repair, dodge asteroid fields, ride
out solar flares, and return home before the 8-minute mission clock runs
out to bank your survey bonus.

- **Ship:** thrust with WASD / arrow keys (S brakes), steer with A/D,
  click-and-hold to thrust toward the cursor. Visible engine flame, drift,
  planet bounce, asteroid impacts.
- **Scanning:** hold E or Space near a planet or site; the scan ring fills
  and the discovery lands in the survey log with credits and a banner.
  Scanning costs fuel, so every scan is a decision.
- **Map:** 8 named planets (Vermilion Drift, Aurelia Ring, The Last Lantern
  and more), 5 anomaly sites (derelicts, a nebula, a signal artifact),
  2 fuel Waystations, 3 asteroid fields, and Home Base — Port Meridian.
- **Hazards:** asteroid collisions damage the hull, solar flares drain fuel.
- **HUD:** fuel and hull gauges, credits, finds counter, mission clock,
  minimap star chart, and the survey log panel.
- **Flow:** title screen → 8-minute survey → mission-complete tally with
  score, best finds and restart (R). P pauses.

## Demo / screenshot modes

The game reads its URL query, which only affects how it starts — never normal play:

- `?shot=title` — the title screen over the star map.
- `?shot=flight` — mid-flight, thrusting toward Aurelia Ring with a scan 62% done.
- `?shot=discovery` — a legendary find just landed, survey log full.
- `?shot=complete` — the mission-complete tally after a strong run home.

## Layout

```
game/
  index.html        page shell, canvas, controls hint
  style.css         page frame
  world.js          seeded star map: planets, sites, stations, asteroids
  ship.js           ship physics, thrust, fuel, hull, docking
  scan.js           scan progress and discovery logic
  log.js            survey log, credits, mission score and summary
  input.js          keyboard + mouse
  audio.js          synthesised WebAudio effects (no audio files)
  render.js         starfield, planets, ship, HUD, minimap, screens
  shots.js          deterministic screenshot setups (?shot=)
  main.js           game loop, states, mission clock, solar flares
main.ts             hand-in program (copies game/ + screenshots/, writes dossier.json)
vendor/makefun-game.ts  the kit's dossier library, unchanged
```

## Play it

Serve `game/` with any static server and open `index.html` in desktop Chrome,
for example:

```
cd game && python3 -m http.server 8080
```

## License

MIT — see LICENSE.
