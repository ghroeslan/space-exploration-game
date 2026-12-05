# Lumen Drift — Cartographer of the Hollow Verge

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/ghroeslan/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/ghroeslan/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original top-down space exploration game built for the [make.fun space exploration bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

Pilot the survey ship **Wayfarer** across the Hollow Verge: a hand-charted star map of ringed planets, crystal ruins, relays, comets, fuel caches, and lantern-lit stations. Scan sites to recover six star samples, watch fuel and hull, dodge drifting asteroids, ride stellar currents, collect data shards, upgrade at stations, and bring the completed chart home to Hearthlight Anchorage. Every discovery is written into the ship's log.

## Play

Open `game/index.html` in a desktop browser, or serve the `game/` folder with any static file server. The game runs fully offline with no network requests.

- **WASD / arrow keys** — thrust
- **Mouse click** — set an autopilot course
- **E** — scan a planet or site / dock at a station
- **Shift** — boost
- **Space** — brake
- **Tab** — cycle objective target
- **1 / 2 / 3** at a station — tank, engine, and scanner upgrades
- **P / Esc** — pause
- **M** — mute

## Entry layout

- `game/` — the playable static game (`index.html` plus `src/` modules)
- `screenshots/` — four real browser renders of the game
- `main.ts` — copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged
- `shots.json` — the screenshot scenes used for the renders

## License

MIT — see `LICENSE`.

## Support

If you enjoy the game, you can support the author via [Saweria](https://saweria.co/ruslani). Thank you!
