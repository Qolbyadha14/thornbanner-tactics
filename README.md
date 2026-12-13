# Thornbanner — Tactics of the Hollow Vale

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/qolbyadha14/thornbanner-tactics/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/qolbyadha14/thornbanner-tactics/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Entry for [make.fun](https://make.fun/c/best-turn-based-tactics-game-20261213-1600) —
"Make the best turn-based tactics game".

Five banner-bearers against Captain Morvain's seven raiders, across a
river with one old bridge. This is initiative tactics, not phase
tactics: every unit acts once per round, fastest first, and the
turn-order ribbon on the right is the plan — Wisp the skirmisher moves
before anyone, Hulda the Brute moves last and hits like a falling gate.

Terrain changes the plan. Thornwood slows you and swallows arrows
(+1 def, 20% evade), hills extend a bow's range by a tile, the village
and the gate fort mend whoever holds them, and the river forces the
fight onto the bridge — unless Pip takes the hill and shoots across.
Every strike shows its forecast first: damage, hit, crit, and the
counter coming back, with the reason named when a shot misses
("the thornwood swallows the blow"). Serah's banner aura steadies
adjacent allies, Mira's embers splash onto foes beside her target,
Brother Ansel mends, and Rowan the rider rides again after his lance
lands (Canto). Rout the company to win; if Serah falls, the banner
falls. The enemy AI scores every tile it can reach — expected damage,
kills, the counter it invites, and the safety of the ground.

## Play

Serve `game/` with any static server (`node serve.ts`) and open
`index.html` in desktop Chrome. No network requests, no build step, no
dependencies — every sound is synthesised WebAudio and every unit is
drawn in canvas paths. Battles are seeded and reproducible
(`?seed=anything`).

- **Mouse:** click a blue tile to move, click a red foe to strike
  (hover first for the forecast), click a wounded ally to Mend
- **Keys:** arrows/WASD + Enter, **Tab** inspect, **E** wait,
  **Esc** undo move, **R** restart, **M** mute

## Layout

- `game/src/config.js` — the map, terrain rules, both rosters
- `game/src/world.js` — pure battle logic: initiative, movement,
  forecasts, counters, enemy AI (testable without a browser)
- `game/src/render.js` — all canvas art: vale, units, overlays, panels
- `game/src/main.js` — input, activation flow, animation
- `game/src/audio.js` — synthesised steel, bow, ember and horn
- `game/src/shots.js` — deterministic staged screenshot states
- `game/src/random.js` — seeded RNG (no `Math.random` in game logic)
- `main.ts` — hands in `game/`, `screenshots/` and `dossier.json`
- `vendor/makefun-game.ts` — the kit library, unchanged

MIT licensed. All names, art and sounds are original to this game.
