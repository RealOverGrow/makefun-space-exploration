[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/RealOverGrow/makefun-space-exploration/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/RealOverGrow/makefun-space-exploration/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Starlight Survey

A complete original space exploration game for the [make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200). Pilot the survey ship **USS Starlight** through the Kestrel star system: chart all six planets, track down three hidden anomalies, mine asteroids for ore, and make it home with your hull — and your fuel — intact.

No build step, no network: open `game/index.html` in a desktop browser and press Enter. All art is drawn on canvas, all sound is synthesized with WebAudio.

## How to play

Survey the system. You win by **surveying all 6 planets** and **finding all 3 anomalies**. You lose if your hull reaches 0 — or if you run out of fuel with too few credits to call a rescue tug.

- **Fly** with `W` / `↑` to thrust, `A` / `D` (or `←` / `→`) to steer, `S` / `↓` to brake. The sun's gravity is real: swing wide or it will catch you.
- **Click** the starfield to set a waypoint; press `T` and the autopilot flies you there.
- **Hold `E`** inside a planet's dashed ring to survey it (2.5 s, +50 credits).
- **Tap `E`** near an asteroid to mine ore, near a `?` signal to investigate an anomaly (+30 credits), or at a station to resupply — sell ore (8 credits each), refuel (15 credits), repair hull (10 credits per 25 hull).
- **Fuel** burns only while thrusting. At 0 you drift: press `R` to call a rescue tug (25 credits) or the survey ends.
- **Asteroids** hurt at speed — slow down in the belt. The belt sits between Rustfall and Glaciem and is full of mineable rock.
- `P` pause · `H` help · `M` sound on/off · `Enter` start / restart.

## The Kestrel system

| Body | Notes |
| --- | --- |
| Ember | Scorched iron world, glowing canyons |
| Verdant | Blue oceans, green continents — the jewel of the system |
| Rustfall | Rust-red desert, rich in exposed ore |
| Glaciem | Ice world veiled in methane frost |
| Zephyr | Banded gas giant, storms wider than moons |
| Umbra | Twilight world at the edge of the sun's reach |
| Haven Station | Orbits Verdant — fuel, repairs, ore buyer |
| Outpost K-9 | Orbits Umbra — the far resupply point |
| Derelict Freighter · The Monolith · Comet Vessa | The three anomalies. One of them hums. |

The system is seeded: `?seed=N` in the URL fixes the belt, the starfield and the anomaly drift, so a run can be replayed exactly. `?shot=start|play|survey|end` stages a deterministic scene for screenshots.

## Features

- Newtonian-ish flight: thrust, rotation, braking, solar gravity, drifting asteroids
- Survey scanner with hold-to-scan progress ring, per-planet discovery log entries
- Economy: survey rewards, anomaly bounties, ore mining and sale, refuel / repair / rescue costs
- Hazards: asteroid impacts scaled by speed, the sun, running dry
- HUD with fuel / hull bars, credits and ore, survey checklist, discovery log, minimap
- Title, pause, help, win (Survey Complete) and game-over screens; best score saved locally
- Synthesized WebAudio: thrust hum, scan ping, chimes, impact thud, win arpeggio
- Keyboard + mouse, offline static files, deterministic screenshot scenes

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

or just open `game/index.html` directly. `main.ts` (Node 22) is the make.fun entrypoint: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.

## License

MIT — see [LICENSE](LICENSE).
