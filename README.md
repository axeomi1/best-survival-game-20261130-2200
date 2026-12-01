# Ember Vale — a firekeeper's survival game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/axeomi1/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/axeomi1/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete, original survival game that plays offline in a desktop browser from its own
static files. You are Ash, the last firekeeper of a misty pine vale. Gather wood, stone,
glowberries and fiber by day; craft a campfire, torches, a spear, a shelter, bandages and
a pelt cloak; and outlast the gloomhounds that hunt when the sun goes down. Firelight is
the only safe ground — step out of it to fight, and a slain hound's meat roasts on the
fire into a meal that carries you through the next day.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server).
No network, no build step, no install.

| Action | How |
|---|---|
| Walk | WASD or arrow keys |
| Gather / fight | Click (or hold) — chop pines, mine boulders, pick berries, cut the spear's arc |
| Eat | Q — a berry first, else a roast |
| Cook | F — roast hound meat at a campfire |
| Bandage | B — or click the bandage slot; mends 30 health |
| Craft | 1–6, or click the crafting panel: campfire, torch, spear, shelter, bandage, pelt cloak |
| Pause | P or Esc · Sound | M |

## The loop

- **Day (75 s):** the vale is yours. Pines give wood, boulders stone, bushes glowberries,
  tall grass fiber. Hunger drains the whole time; berries hold it off.
- **Dusk:** the light thins. A torch is carried light — one burns down each night.
- **Night (45 s):** gloomhounds come out of the treeline, one more each night. They will
  not step into a campfire's glow or a shelter's yard, and they hesitate at torchlight —
  but a firekeeper who stays inside the light starves. A spear ends a hound in two
  thrusts, and its meat and pelt are the vale's best food and warmest cloak.
- **Dawn:** the sun burns the hounds away. Rest by a shelter at night to mend. Rain
  comes one day in five and makes the fires burn low.
- **The end:** health at zero ends the run. Days survived is the score; the best is kept
  on this machine.

## Files

- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and
  writes `/output/dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.
- `game/index.html` — the page; `game/src/` holds the game, one job a file:
  `config.js` (every tuned number), `random.js` (the seeded generator), `world.js`
  (the simulation: gathering, crafting, hunger, hounds, weather), `render.js` (canvas
  painting, day-night light, HUD), `input.js` (keyboard and mouse), `audio.js`
  (synthesized sound, no audio files), `shots.js` (the staged screenshot scenes),
  `main.js` (boot and the one loop).
- `screenshots/` — four real renders of the game's own code: day, night, crafting, dawn.
- `LICENSE` — MIT.
